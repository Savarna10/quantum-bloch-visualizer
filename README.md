Quantum Circuit Visualizer & Learning Tool
=========================================

Quickstart
----------

1) Create and activate a virtual environment (optional but recommended).

2) Install dependencies:

```
pip install -r requirements.txt
```

3) Run the app:

```
python app.py
```

Open `http://localhost:5000` in your browser.

Features (placeholders)
-----------------------

- Drag-and-drop gate placement on a circuit grid (H, X, Y, Z, S, T, CNOT).
- Paste/upload simple QASM-like code; click "Apply Code" to build a circuit.
- Run simulation: sends the circuit to the backend `/simulate` and renders dummy results.
- Step execution: highlights gate columns in a simple animation.
- Entanglement graph: draws curved links with thickness/color for strength.
- Bloch sphere placeholders per qubit (textual summary for now).
- Purity/Entropy gauges.
- Save circuit to JSON; load from `.json` file.
- Compare two circuits via `/compare` and show dummy diff.
- Download a text report via `/download` containing the circuit and results.

Project Structure
-----------------

```
app.py
templates/
  index.html
static/
  styles.css
  main.js
requirements.txt
README.md
```

Notes
-----

- All outputs are placeholders to allow future replacement with a real simulator.
- The QASM-like format accepts lines such as `H 0`, `X 1`, `CNOT 0 1`.
- Click any placed gate in the grid to remove it.


