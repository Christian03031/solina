// Adding row to simplify grid ui
function addRow() {
    const matrix = document.getElementById("matrix-grid");
    const rows = matrix.querySelectorAll(".grid-row");
    const cols = rows[0].querySelectorAll("input").length;

    const newRow = document.createElement("div");
    newRow.className = "grid-row";

    const newI = rows.length;

    for (let j = 0; j < cols; j++) {
        const input = document.createElement("input");
        input.type = "text";
        input.dataset.type = "matrix";
        input.dataset.i = newI;
        input.dataset.j = j;
        input.placeholder = "0";

        newRow.appendChild(input);
    }

    matrix.appendChild(newRow);
}

function deleteRow() {
    const matrix = document.getElementById("matrix-grid");
    const rows = matrix.querySelectorAll(".grid-row");

    if (rows.length <= 1) return; // éviter matrice vide

    // supprimer la dernière ligne
    matrix.removeChild(rows[rows.length - 1]);

    // réindexer les i
    const newRows = matrix.querySelectorAll(".grid-row");
    newRows.forEach((row, i) => {
        const inputs = row.querySelectorAll("input");
        inputs.forEach(input => {
            input.dataset.i = i;
        });
    });
}


function addColumn() {
    const rows = document.querySelectorAll("#matrix-grid .grid-row");

    rows.forEach((row, i) => {
        const cols = row.querySelectorAll("input").length;

        const input = document.createElement("input");
        input.type = "text";
        input.dataset.type = "matrix";
        input.dataset.i = i;
        input.dataset.j = cols;
        input.placeholder = "0";

        row.appendChild(input);
    });
}

function deleteColumn() {
    const rows = document.querySelectorAll("#matrix-grid .grid-row");

    if (rows.length === 0) return;

    const firstRowInputs = rows[0].querySelectorAll("input");
    if (firstRowInputs.length <= 1) return; // éviter matrice vide

    rows.forEach((row, i) => {
        const inputs = row.querySelectorAll("input");
        row.removeChild(inputs[inputs.length - 1]);
    });

    // réindexer les j
    const updatedRows = document.querySelectorAll("#matrix-grid .grid-row");

    updatedRows.forEach((row, i) => {
        const inputs = row.querySelectorAll("input");
        inputs.forEach((input, j) => {
            input.dataset.i = i;
            input.dataset.j = j;
        });
    });
}

function addVectorRow() {
    const vector = document.getElementById("vector-grid");
    const rows = vector.querySelectorAll(".grid-row");

    const newI = rows.length;

    const row = document.createElement("div");
    row.className = "grid-row";

    const input = document.createElement("input");
    input.type = "text";
    input.dataset.type = "vector";
    input.dataset.i = newI;
    input.placeholder = "0";

    row.appendChild(input);
    vector.appendChild(row);
}

function deleteVectorRow() {
    const matrix = document.getElementById("vector-grid");
    const rows = matrix.querySelectorAll(".grid-row");

    if (rows.length <= 1) return; // éviter matrice vide

    // supprimer la dernière ligne
    matrix.removeChild(rows[rows.length - 1]);

    // réindexer les i
    const newRows = matrix.querySelectorAll(".grid-row");
    newRows.forEach((row, i) => {
        const inputs = row.querySelectorAll("input");
        inputs.forEach(input => {
            input.dataset.i = i;
        });
    });
}

export {addColumn, addRow, addVectorRow, deleteRow, deleteColumn, deleteVectorRow}