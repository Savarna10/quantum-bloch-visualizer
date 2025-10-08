from flask import Flask, render_template, request, jsonify, send_file
from io import BytesIO
import json
import datetime
import uuid
from flask_socketio import SocketIO, join_room, leave_room, emit
import os
from typing import Optional, List, Dict, Tuple, Union
from dotenv import load_dotenv
import numpy as np
from qiskit.quantum_info import DensityMatrix, partial_trace, Statevector
from qiskit import QuantumCircuit
try:
    # Qiskit >= 0.45 / 1.x path
    from qiskit.quantum_info import Pauli  # type: ignore
except Exception:  # pragma: no cover
    # Older fallback (kept for compatibility)
    from qiskit.quantum_info.operators.pauli import Pauli  # type: ignore

# Pauli matrices for Bloch vector calculations
X = np.array([[0, 1], [1, 0]], dtype=complex)
Y = np.array([[0, -1j], [1j, 0]], dtype=complex)
Z = np.array([[1, 0], [0, -1]], dtype=complex)

# -------------------------
# JSON Serialization Helpers (defined early so routes can use them)
# -------------------------
def _to_serializable(obj):
    """Recursively convert numpy types and complex numbers to JSON-safe types."""
    if isinstance(obj, dict):
        return {k: _to_serializable(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [ _to_serializable(v) for v in obj ]
    # Numpy arrays -> lists
    if isinstance(obj, np.ndarray):
        return _to_serializable(obj.tolist())
    # Numpy scalar -> python scalar
    if isinstance(obj, np.generic):
        return obj.item()
    # Complex numbers -> {real, imag}
    if isinstance(obj, complex):
        return { 'real': float(obj.real), 'imag': float(obj.imag) }
    # Qiskit DensityMatrix -> underlying array
    if isinstance(obj, DensityMatrix):
        return _to_serializable(obj.data)
    return obj

def compute_bloch_vector(rho):
    """Compute Bloch vector components from a density matrix.
    
    Args:
        rho: A 2x2 density matrix (numpy array or Qiskit DensityMatrix)
        
    Returns:
        dict: Dictionary with x, y, z components and purity
    """
    if isinstance(rho, DensityMatrix):
        rho = rho.data
        
    # Calculate Bloch vector components
    rx = np.real(np.trace(rho @ X))
    ry = np.real(np.trace(rho @ Y))
    rz = np.real(np.trace(rho @ Z))
    
    # Calculate purity
    purity = np.real(np.trace(rho @ rho))
    
    # Calculate von Neumann entropy
    eigenvalues = np.linalg.eigvalsh(rho)
    entropy = -np.sum([p * np.log2(p) if p > 1e-10 else 0 for p in eigenvalues])
    
    return {
        'x': float(rx),
        'y': float(ry),
        'z': float(rz),
        'purity': float(purity),
        'entropy': float(entropy)
    }

def compute_subsystem_states(state, qubit_indices):
    """Compute reduced density matrices for a multi-qubit subsystem.
    
    Args:
        state: A statevector or density matrix (numpy array or Qiskit object)
        qubit_indices: List of qubit indices to keep (0-based)
        
    Returns:
        dict: Dictionary containing:
            - reduced_dm: The reduced density matrix
            - pauli_correlations: For 2-qubit: 4x4 matrix of ⟨σi ⊗ σj⟩ values
            - correlation_tensor: For 3+ qubits: n-dimensional tensor of Pauli correlations
            - entanglement_metrics: Dictionary of entanglement measures
            - single_qubit_states: Bloch vectors for each qubit in the subsystem
    """
    # Convert to density matrix if it's a statevector
    if len(state.shape) == 1:  # Statevector
        state = np.outer(state, state.conj())
    
    # Create a list of all qubit indices
    num_qubits = int(np.log2(state.shape[0]))
    all_qubits = list(range(num_qubits))
    
    # Get the qubits to trace out (all except the ones we want to keep)
    trace_out = [q for q in all_qubits if q not in qubit_indices]
    
    # Compute the reduced density matrix
    reduced_dm = partial_trace(state, trace_out)
    num_sub_qubits = len(qubit_indices)
    
    # Initialize result dictionary
    result = {
        'reduced_dm': reduced_dm.data.tolist() if hasattr(reduced_dm, 'data') else reduced_dm.tolist(),
        'num_qubits': num_sub_qubits,
        'qubit_indices': qubit_indices
    }
    
    # Compute Pauli correlations based on subsystem size
    if num_sub_qubits == 1:
        # Single-qubit case - just return the Bloch vector
        result['bloch_vector'] = compute_bloch_vector(reduced_dm)
        
    elif num_sub_qubits == 2:
        # Two-qubit case - use existing implementation
        pauli_ops = [np.eye(2), X, Y, Z]
        pauli_correlations = np.zeros((4, 4), dtype=complex)
        
        # Ensure numpy array for operations
        _rho = reduced_dm.data if hasattr(reduced_dm, 'data') else np.asarray(reduced_dm)
        for i in range(4):
            for j in range(4):
                op = np.kron(pauli_ops[i], pauli_ops[j])
                pauli_correlations[i, j] = np.trace(_rho @ op)
        
        result['pauli_correlations'] = pauli_correlations.tolist()
        # Pass numpy array to avoid memoryview issues downstream
        rho_arr = _rho
        result['entanglement_metrics'] = compute_entanglement_metrics(rho_arr)
        
        # Compute single-qubit reduced states
        result['single_qubit_states'] = [
            compute_bloch_vector(partial_trace(reduced_dm, [1])),  # First qubit
            compute_bloch_vector(partial_trace(reduced_dm, [0]))   # Second qubit
        ]
        
    else:
        # Multi-qubit case (3+ qubits)
        # Compute Pauli correlation tensor
        correlation_data = compute_pauli_correlation_tensor(reduced_dm, num_sub_qubits)
        result['correlation_tensor'] = correlation_data['tensor']
        
        # Add flattened view for visualization
        if correlation_data['flattened_view'] is not None:
            result['flattened_correlations'] = correlation_data['flattened_view']
        
        # Compute multi-qubit entanglement metrics
        result['entanglement_metrics'] = compute_multi_qubit_entanglement_metrics(reduced_dm, num_sub_qubits)
        
        # Compute single-qubit reduced states for each qubit in the subsystem
        result['single_qubit_states'] = []
        for i in range(num_sub_qubits):
            # Trace out all qubits except the i-th one
            trace_out = [j for j in range(num_sub_qubits) if j != i]
            single_qubit_dm = partial_trace(reduced_dm, trace_out)
            result['single_qubit_states'].append(compute_bloch_vector(single_qubit_dm))
    
    return result

def compute_entanglement_metrics(density_matrix):
    """Compute various entanglement metrics for a 2-qubit density matrix.
    
    Args:
        density_matrix: A 4x4 density matrix (numpy array or Qiskit DensityMatrix)
        
    Returns:
        dict: Dictionary containing concurrence, negativity, and mutual information
    """
    if isinstance(density_matrix, DensityMatrix):
        rho = density_matrix.data
    else:
        rho = np.asarray(density_matrix)
    
    # Ensure the density matrix is 4x4
    if rho.shape != (4, 4):
        raise ValueError("Density matrix must be 4x4 for 2-qubit entanglement metrics")
    
    # Compute Concurrence (Wootters 1998)
    # 1. Compute spin-flipped density matrix
    YY = np.kron(Y, Y)
    rho_tilde = YY @ rho.conj() @ YY
    
    # 2. Compute eigenvalues of rho * rho_tilde
    rho_rho_tilde = rho @ rho_tilde
    eigvals = np.linalg.eigvals(rho_rho_tilde)
    eigvals = np.sqrt(np.maximum(eigvals, 0))  # Ensure non-negative
    eigvals = np.sort(eigvals)[::-1]  # Sort in descending order
    
    # 3. Concurrence formula
    concurrence = max(0, eigvals[0] - np.sum(eigvals[1:]))
    
    # Compute Negativity
    # 1. Compute partial transpose over second qubit; dims must be [2,2] for a 2-qubit system
    rho_pt = partial_transpose(rho, [2, 2], [1])  # Transpose second qubit
    
    # 2. Sum absolute values of negative eigenvalues
    eigvals_pt = np.linalg.eigvalsh(rho_pt)
    negativity = 0.5 * (np.sum(np.abs(eigvals_pt)) - 1)
    
    # Compute Mutual Information
    # 1. Compute reduced density matrices
    rho_A = partial_trace(rho, [1])
    rho_B = partial_trace(rho, [0])
    
    # 2. Compute von Neumann entropies
    def von_neumann_entropy(rho):
        eigvals = np.linalg.eigvalsh(rho)
        return -np.sum([p * np.log2(p) if p > 1e-10 else 0 for p in eigvals])
    
    S_AB = von_neumann_entropy(rho)
    S_A = von_neumann_entropy(rho_A)
    S_B = von_neumann_entropy(rho_B)
    
    mutual_info = S_A + S_B - S_AB
    
    return {
        'concurrence': float(concurrence),
        'negativity': float(negativity),
        'mutual_info': float(mutual_info)
    }

def partial_transpose(rho, dims, qubits):
    """Compute the partial transpose of a density matrix.
    
    Args:
        rho: The density matrix (numpy array)
        dims: List of subsystem dimensions
        qubits: List of qubit indices to transpose (0-based)
        
    Returns:
        numpy.ndarray: The partially transposed density matrix
    """
    # Convert to numpy array if it's a Qiskit object
    if hasattr(rho, 'data'):
        rho = rho.data
    # Coerce to numpy array in case of memoryview
    rho = np.asarray(rho)
    
    # Reshape the density matrix into a tensor with one index per subsystem
    tensor = rho.reshape(dims * 2)
    
    # Transpose the specified qubits
    n = len(dims)
    transpose_indices = list(range(2 * n))
    for q in qubits:
        transpose_indices[q], transpose_indices[q + n] = q + n, q
    
    # Perform the partial transpose and reshape back to a matrix
    rho_pt = np.transpose(tensor, transpose_indices).reshape(rho.shape)
    
    return rho_pt

def compute_pauli_correlation_tensor(reduced_dm, num_qubits):
    """Compute the Pauli correlation tensor for a multi-qubit state.
    
    Args:
        reduced_dm: The reduced density matrix of the subsystem
        num_qubits: Number of qubits in the subsystem
        
    Returns:
        dict: Dictionary containing the correlation tensor and flattened views
    """
    pauli_ops = [np.eye(2), X, Y, Z]  # I, X, Y, Z
    
    # Initialize the correlation tensor
    tensor_shape = tuple([4] * num_qubits)  # Each qubit can have I,X,Y,Z
    correlation_tensor = np.zeros(tensor_shape, dtype=complex)
    
    # Pre-compute all Pauli strings
    pauli_strings = np.indices(tensor_shape).reshape(num_qubits, -1).T
    
    for pauli_indices in pauli_strings:
        # Construct the Pauli string operator
        op = pauli_ops[pauli_indices[0]]
        for i in range(1, num_qubits):
            op = np.kron(op, pauli_ops[pauli_indices[i]])
        
        # Compute expectation value
        correlation_tensor[tuple(pauli_indices)] = np.trace(reduced_dm @ op)
    
    # For 3+ qubits, create a flattened view for easier display
    flattened_view = None
    if num_qubits >= 3:
        # Reshape to (4^(n-2), 4, 4) for the last two qubits
        flattened_size = 4 ** (num_qubits - 2)
        flattened_view = correlation_tensor.reshape((flattened_size, 4, 4))
    
    return {
        'tensor': correlation_tensor.tolist(),
        'flattened_view': flattened_view.tolist() if flattened_view is not None else None
    }

def compute_multi_qubit_entanglement_metrics(reduced_dm, num_qubits):
    """Compute entanglement metrics for multi-qubit subsystems.
    
    Args:
        reduced_dm: The reduced density matrix of the subsystem
        num_qubits: Number of qubits in the subsystem
        
    Returns:
        dict: Dictionary containing various entanglement metrics
    """
    metrics = {}
    # Ensure numpy array operations
    rho = reduced_dm.data if hasattr(reduced_dm, 'data') else np.asarray(reduced_dm)
    
    # Von Neumann entropy (purity)
    evals = np.linalg.eigvalsh(rho)
    evals = evals[evals > 1e-10]  # Avoid log(0)
    entropy = -np.sum(evals * np.log2(evals)) if len(evals) > 0 else 0
    purity = np.trace(rho @ rho).real
    
    metrics['entropy'] = float(entropy)
    metrics['purity'] = float(purity)
    
    # For 3+ qubits, compute tangle/3-tangle
    if num_qubits >= 3:
        # 3-tangle calculation (simplified)
        if num_qubits == 3:
            metrics['tangle'] = {
                'value': 0.0,  # Placeholder for actual calculation
                'description': '3-tangle calculation requires more sophisticated methods'
            }
    
    return metrics

def compute_reduced_states(statevector, num_qubits):
    """Compute reduced density matrices for each qubit.
    
    Args:
        statevector: The statevector as a list or numpy array
        num_qubits: Number of qubits in the system
        
    Returns:
        List[dict]: List of Bloch vector information for each qubit
    """
    if not isinstance(statevector, np.ndarray):
        statevector = np.array(statevector, dtype=complex)
        
    # Normalize the statevector
    statevector = statevector / np.linalg.norm(statevector)
    
    # Create density matrix
    rho = np.outer(statevector, statevector.conj())
    
    results = []
    
    for qubit in range(num_qubits):
        # Trace out all other qubits (Qiskit partial_trace expects the list of subsystems to trace out)
        # We keep `qubit` and trace out everyone else.
        trace_out = [i for i in range(num_qubits) if i != qubit]
        rho_reduced = partial_trace(rho, trace_out)

        # Get Bloch vector and metrics
        bloch_info = compute_bloch_vector(rho_reduced)
        results.append(bloch_info)
    
    return results

# Load local environment variables from .env if present
load_dotenv()

# Optional OpenAI client
try:
    from openai import OpenAI  # openai>=1.x
except Exception:  # pragma: no cover
    OpenAI = None

# Optional Google Gemini client
try:
    from google import genai as google_genai  # google-genai
except Exception:  # pragma: no cover
    google_genai = None


app = Flask(__name__, static_folder="static", template_folder="templates")
app.config['SECRET_KEY'] = 'dev-secret'
socketio = SocketIO(app, cors_allowed_origins="*", async_mode="threading")

# In-memory collaboration sessions
sessions = {}

def get_session(session_id):
    return sessions.setdefault(session_id, {
        'state': { 'qubits': 3, 'gates': [] },
        'users': {},
        'history': [],
        'historyIndex': -1,
    })

@app.post('/session/new')
def create_session():
    session_id = uuid.uuid4().hex[:8]
    s = get_session(session_id)
    return jsonify({'ok': True, 'sessionId': session_id, 'state': s['state']})

@app.route("/")
def index():
    return render_template("index.html")

@app.get("/__debug/paths")
def debug_paths():
    import os
    tpl_folder = os.path.abspath(app.template_folder or "")
    static_folder = os.path.abspath(app.static_folder or "")
    cwd = os.path.abspath(os.getcwd())
    index_tpl = os.path.join(tpl_folder, "index.html")
    exists = os.path.exists(index_tpl)
    # Return minimal info to locate mismatches
    return jsonify({
        "cwd": cwd,
        "template_folder": tpl_folder,
        "static_folder": static_folder,
        "index_html_path": index_tpl,
        "index_html_exists": exists,
    })

@app.route("/simulate", methods=["POST"])
def simulate():
    data = request.get_json()
    gates = data.get('gates', [])
    num_qubits = data.get('numQubits', 3)
    noise_enabled = data.get('noise', False)
    
    # Build a circuit from incoming gates so results depend on the user's circuit
    circ = QuantumCircuit(num_qubits)
    for g in gates:
        try:
            gtype = (g.get('type') or '').upper()
            targets = g.get('targets') or []
            controls = g.get('controls') or []
            if gtype == 'H' and targets:
                circ.h(targets[0])
            elif gtype == 'X' and targets:
                circ.x(targets[0])
            elif gtype == 'Y' and targets:
                circ.y(targets[0])
            elif gtype == 'Z' and targets:
                circ.z(targets[0])
            elif gtype == 'S' and targets:
                circ.s(targets[0])
            elif gtype == 'T' and targets:
                circ.t(targets[0])
            elif gtype in ('CX','CNOT') and controls and targets:
                circ.cx(controls[0], targets[0])
        except Exception:
            # Skip malformed gate entries to keep UI responsive
            continue

    # Statevector of the circuit (ideal)
    try:
        statevector = Statevector.from_instruction(circ).data
    except Exception:
        # Fallback to |0..0> if simulation fails
        N = 2 ** num_qubits
        statevector = np.zeros(N, dtype=complex); statevector[0] = 1.0 + 0.0j

    # Calculate reduced states for each qubit
    reduced_states = compute_reduced_states(statevector, num_qubits)

    # Calculate subsystems (1 and 2 qubits; include 3 if small n)
    subsystems = {}
    for i in range(num_qubits):
        subsystems[f"{i}"] = compute_subsystem_states(statevector, [i])
    for i in range(num_qubits):
        for j in range(i+1, num_qubits):
            subsystems[f"{i}-{j}"] = compute_subsystem_states(statevector, [i, j])
    if num_qubits <= 4 and num_qubits >= 3:
        for i in range(num_qubits):
            for j in range(i+1, num_qubits):
                for k in range(j+1, num_qubits):
                    subsystems[f"{i}-{j}-{k}"] = compute_subsystem_states(statevector, [i, j, k])

    results = {
        "qubits": [ {"id": i, "bloch": s} for i, s in enumerate(reduced_states) ],
        "metrics": {
            "purity": np.mean([s['purity'] for s in reduced_states]),
            "entropy": np.mean([s['entropy'] for s in reduced_states])
        },
        "subsystems": subsystems,
        "explain": "Results are computed from your current circuit using an ideal statevector simulation.",
        "noise": { "enabled": bool(noise_enabled) }
    }
    
    return jsonify(_to_serializable(results))

@app.route("/compare", methods=["POST"])
def compare():
    data = request.get_json(force=True, silent=True) or {}
    a = data.get("circuitA") or {}
    b = data.get("circuitB") or {}

    # Dummy comparison
    diff = {
        "gateCount": {
            "A": len(a.get("gates", [])) if isinstance(a, dict) else 0,
            "B": len(b.get("gates", [])) if isinstance(b, dict) else 0,
        },
        "qubitCount": {
            "A": a.get("qubits", 2) if isinstance(a, dict) else 2,
            "B": b.get("qubits", 2) if isinstance(b, dict) else 2,
        },
        "note": "Dummy comparison placeholder."
    }
    return jsonify({"ok": True, "diff": diff})

@app.route("/download", methods=["POST"])
def download():
    data = request.get_json(force=True, silent=True) or {}
    circuit = data.get("circuit")
    results = data.get("results")

    # Generate a simple text report (could extend to PDF later)
    report_lines = []
    report_lines.append("Quantum Circuit Report")
    report_lines.append("Generated: " + datetime.datetime.utcnow().isoformat() + "Z")
    report_lines.append("")
    report_lines.append("Circuit:")
    report_lines.append(json.dumps(circuit, indent=2))
    report_lines.append("")
    report_lines.append("Results:")
    report_lines.append(json.dumps(results, indent=2))
    report_content = "\n".join(report_lines)

    memfile = BytesIO()
    memfile.write(report_content.encode("utf-8"))
    memfile.seek(0)
    return send_file(
        memfile,
        mimetype="text/plain",
        as_attachment=True,
        download_name="circuit_report.txt",
    )

# -------------------------
# Socket.IO Collaboration Events
# -------------------------

@socketio.on('connect')
def on_connect():
    emit('connected', {'sid': request.sid})

@socketio.on('join_session')
def on_join_session(data):
    session_id = data.get('sessionId')
    user = {
        'userId': data.get('userId'),
        'name': data.get('name') or 'Guest',
        'color': data.get('color') or '#06b6d4',
        'role': data.get('role') or 'guest',
        'canEdit': bool(data.get('canEdit', True)),
    }
    s = get_session(session_id)
    s['users'][request.sid] = user
    join_room(session_id)
    emit('session_state', {'state': s['state'], 'users': list(s['users'].values())}, to=request.sid)
    emit('user_joined', {'user': user}, room=session_id, include_self=False)

@socketio.on('leave_session')
def on_leave_session(data):
    session_id = data.get('sessionId')
    s = get_session(session_id)
    user = s['users'].pop(request.sid, None)
    leave_room(session_id)
    if user:
        emit('user_left', {'userId': user['userId']}, room=session_id)

@socketio.on('disconnect')
def on_disconnect():
    for session_id, s in list(sessions.items()):
        user = s['users'].pop(request.sid, None)
        if user:
            emit('user_left', {'userId': user['userId']}, room=session_id)

@socketio.on('request_state')
def on_request_state(data):
    session_id = data.get('sessionId')
    s = get_session(session_id)
    emit('session_state', {'state': s['state'], 'users': list(s['users'].values())})

@socketio.on('circuit_update')
def on_circuit_update(data):
    session_id = data.get('sessionId')
    new_state = data.get('state')
    s = get_session(session_id)
    sender = s['users'].get(request.sid)
    if sender and not sender.get('canEdit', True):
        return
    if isinstance(new_state, dict):
        s['state'] = new_state
        s['history'] = s['history'][:s['historyIndex']+1]
        s['history'].append(json.loads(json.dumps(new_state)))
        s['historyIndex'] += 1
        emit('circuit_updated', {'state': s['state'], 'by': sender and sender.get('userId')}, room=session_id, include_self=False)

@socketio.on('cursor_update')
def on_cursor_update(data):
    session_id = data.get('sessionId')
    emit('cursor_updated', {'userId': data.get('userId'), 'pos': data.get('pos')}, room=session_id, include_self=False)

@socketio.on('chat_message')
def on_chat_message(data):
    session_id = data.get('sessionId')
    msg = {
        'userId': data.get('userId'),
        'name': data.get('name'),
        'color': data.get('color'),
        'text': data.get('text'),
        'ts': datetime.datetime.utcnow().isoformat() + 'Z'
    }
    emit('chat_message', msg, room=session_id)

@socketio.on('undo')
def on_undo(data):
    session_id = data.get('sessionId')
    s = get_session(session_id)
    sender = s['users'].get(request.sid)
    if sender and not sender.get('canEdit', True):
        return
    if s['historyIndex'] > 0:
        s['historyIndex'] -= 1
        s['state'] = json.loads(json.dumps(s['history'][s['historyIndex']]))
        emit('circuit_updated', {'state': s['state'], 'by': sender and sender.get('userId')}, room=session_id)

@socketio.on('redo')
def on_redo(data):
    session_id = data.get('sessionId')
    s = get_session(session_id)
    sender = s['users'].get(request.sid)
    if sender and not sender.get('canEdit', True):
        return
    if s['historyIndex'] < len(s['history']) - 1:
        s['historyIndex'] += 1
        s['state'] = json.loads(json.dumps(s['history'][s['historyIndex']]))
        emit('circuit_updated', {'state': s['state'], 'by': sender and sender.get('userId')}, room=session_id)

@socketio.on('set_permission')
def on_set_permission(data):
    session_id = data.get('sessionId')
    target_user_id = data.get('targetUserId')
    can_edit = bool(data.get('canEdit', True))
    s = get_session(session_id)
    sender = s['users'].get(request.sid)
    if not sender or sender.get('role') != 'host':
        return
    for sid, u in s['users'].items():
        if u.get('userId') == target_user_id:
            u['canEdit'] = can_edit
            emit('permission_updated', {'userId': target_user_id, 'canEdit': can_edit}, room=session_id)
            break

# -------------------------
# AI Assistant Endpoints (optional, requires OPENAI_API_KEY)
# -------------------------

def _get_openai_client() -> Optional["OpenAI"]:
    api_key = os.environ.get('OPENAI_API_KEY')
    if not api_key or OpenAI is None:
        return None
    try:
        return OpenAI(api_key=api_key)
    except Exception:
        return None

def _get_gemini_client():
    api_key = os.environ.get('GOOGLE_API_KEY') or os.environ.get('GEMINI_API_KEY')
    if not api_key or google_genai is None:
        return None
    try:
        return google_genai.Client(api_key=api_key)
    except Exception:
        return None

def _model_name():
    # Choose a default model; can be overridden via env
    return os.environ.get('OPENAI_MODEL', 'gpt-4o-mini')

def _gemini_model():
    return os.environ.get('GEMINI_MODEL', 'gemini-2.0-flash')

@app.post('/ai/translate')
def ai_translate():
    data = request.get_json(force=True, silent=True) or {}
    prompt = data.get('prompt') or ''
    circuit = data.get('circuit') or {}
    # Try OpenAI first
    client = _get_openai_client()
    if client:
        sys_msg = (
            "You are an AI that converts natural language instructions into QASM-like code for a simple quantum circuit visualizer.\n"
            "Return only the QASM code lines. Gates supported: H, X, Y, Z, S, T, CNOT.\n"
            "Format: one instruction per line, e.g., 'H 0' or 'CNOT 0 1'."
        )
        user_msg = f"Instruction: {prompt}\nCurrentCircuitJSON: {json.dumps(circuit)}"
        try:
            resp = client.chat.completions.create(
                model=_model_name(),
                messages=[
                    {"role": "system", "content": sys_msg},
                    {"role": "user", "content": user_msg},
                ],
                temperature=0.2,
            )
            qasm = resp.choices[0].message.content.strip()
            return jsonify({"ok": True, "qasm": qasm})
        except Exception as e:
            return jsonify({"ok": False, "error": str(e)}), 500
    # Fallback: Gemini
    gclient = _get_gemini_client()
    if gclient:
        try:
            prompt_text = (
                "Convert the following natural language instruction into QASM-like code for a simple visualizer.\n"
                "Only output code lines. Supported gates: H, X, Y, Z, S, T, CNOT.\n"
                "One per line, e.g., 'H 0' or 'CNOT 0 1'.\n\n"
                f"Instruction: {prompt}\nCurrentCircuitJSON: {json.dumps(circuit)}"
            )
            resp = gclient.models.generate_content(model=_gemini_model(), contents=prompt_text)
            text = (getattr(resp, 'text', None) or '').strip()
            return jsonify({"ok": True, "qasm": text})
        except Exception as e:
            return jsonify({"ok": False, "error": str(e)}), 500
    return jsonify({"ok": False, "error": "No AI provider configured. Set OPENAI_API_KEY or GOOGLE_API_KEY."}), 400

@app.post('/ai/explain')
def ai_explain():
    data = request.get_json(force=True, silent=True) or {}
    circuit = data.get('circuit') or {}
    client = _get_openai_client()
    if client:
        sys_msg = (
            "You are an expert quantum computing tutor. Explain the provided circuit clearly.\n"
            "Cover: what each gate does in context, superposition/entanglement, and an overall summary."
        )
        user_msg = f"CircuitJSON: {json.dumps(circuit)}"
        try:
            resp = client.chat.completions.create(
                model=_model_name(),
                messages=[
                    {"role": "system", "content": sys_msg},
                    {"role": "user", "content": user_msg},
                ],
                temperature=0.2,
            )
            text = resp.choices[0].message.content.strip()
            return jsonify({"ok": True, "text": text})
        except Exception as e:
            return jsonify({"ok": False, "error": str(e)}), 500
    gclient = _get_gemini_client()
    if gclient:
        try:
            prompt_text = (
                "Explain the following quantum circuit clearly, including per-gate roles and any superposition or entanglement.\n\n"
                f"CircuitJSON: {json.dumps(circuit)}"
            )
            resp = gclient.models.generate_content(model=_gemini_model(), contents=prompt_text)
            text = (getattr(resp, 'text', None) or '').strip()
            return jsonify({"ok": True, "text": text})
        except Exception as e:
            return jsonify({"ok": False, "error": str(e)}), 500
    return jsonify({"ok": False, "error": "No AI provider configured. Set OPENAI_API_KEY or GOOGLE_API_KEY."}), 400

@app.post('/ai/optimize')
def ai_optimize():
    data = request.get_json(force=True, silent=True) or {}
    circuit = data.get('circuit') or {}
    client = _get_openai_client()
    if client:
        sys_msg = (
            "You are a quantum circuit optimizer. Suggest improvements to reduce depth or gate count.\n"
            "If possible, propose an equivalent QASM using only H, X, Y, Z, S, T, CNOT."
        )
        user_msg = f"CircuitJSON: {json.dumps(circuit)}"
        try:
            resp = client.chat.completions.create(
                model=_model_name(),
                messages=[
                    {"role": "system", "content": sys_msg},
                    {"role": "user", "content": user_msg},
                ],
                temperature=0.2,
            )
            content = resp.choices[0].message.content.strip()
            return jsonify({"ok": True, "text": content})
        except Exception as e:
            return jsonify({"ok": False, "error": str(e)}), 500
    gclient = _get_gemini_client()
    if gclient:
        try:
            prompt_text = (
                "Optimize the following circuit. Suggest ways to reduce depth or gates and, if possible, provide equivalent QASM (H, X, Y, Z, S, T, CNOT only).\n\n"
                f"CircuitJSON: {json.dumps(circuit)}"
            )
            resp = gclient.models.generate_content(model=_gemini_model(), contents=prompt_text)
            text = (getattr(resp, 'text', None) or '').strip()
            return jsonify({"ok": True, "text": text})
        except Exception as e:
            return jsonify({"ok": False, "error": str(e)}), 500
    return jsonify({"ok": False, "error": "No AI provider configured. Set OPENAI_API_KEY or GOOGLE_API_KEY."}), 400

if __name__ == "__main__":
    socketio.run(app, debug=True)
