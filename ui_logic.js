import {
    Vector,
    Matrix,
    solver,
    applyQT,
    solveFromQR,
    householder_method,
    classic_gram_schmidt,
    modified_gram_schmidt
} from "./index.js";

import {
    addColumn,
    deleteColumn,
    deleteRow,
    addRow,
    addVectorRow,
    deleteVectorRow,
} from "./utils.js"

import {
    showSolverSteps,
    showHouseholderSteps,
    showSolverStepsCGS,
    showSolverStepsMGS,
    vectorToLatex,
    matrixToLatex,
    
} from "./steps.js"

let disabled_input = false;
let disabled_method = false;


function createCustomSelect(container, id, options, disabled, onChange = () => { }) {

    const wrapper = document.createElement("div");
    wrapper.className = `custom-select-${id}`;

    const trigger = document.createElement("div");
    trigger.className = `select-trigger-${id}`;

    const label = document.createElement("span");
    label.innerText = options[0];

    const arrow = document.createElement("span");
    arrow.className = `select-arrow-${id}`;
    arrow.innerHTML = "▼";

    trigger.appendChild(label);
    trigger.appendChild(arrow);

    const dropdown = document.createElement("div");
    dropdown.className = `select-options-${id}`;

    let selected = options[0];

    options.forEach(opt => {

        const el = document.createElement("div");
        el.className = `option-${id}`;
        el.innerText = opt;

        if (opt === selected) el.classList.add("selected");

        el.onclick = (e) => {
            if (disabled) return;
            e.stopPropagation();

            selected = opt;
            label.innerText = opt;

            dropdown.querySelectorAll(`.option-${id}`)
                .forEach(o => o.classList.remove("selected"));

            el.classList.add("selected");

            dropdown.classList.remove("open");
            trigger.classList.remove("open");


            onChange(opt);
        };

        dropdown.appendChild(el);
    });

    dropdown.trigger = trigger;

    trigger.onclick = (e) => {
        if (disabled) return;
        e.stopPropagation();
        dropdown.classList.toggle("open");
        trigger.classList.toggle("open");

    };

    wrapper.appendChild(trigger);
    wrapper.appendChild(dropdown);
    container.appendChild(wrapper);

    onChange(selected);

    return {
        getValue: () => options.findIndex((e) => e === selected),
        setDisabled: (state) => {
            disabled = state;

            if (disabled) {
                wrapper.classList.add("disabled");
                dropdown.classList.remove("open");
                trigger.classList.remove("open");
            } else {
                wrapper.classList.remove("disabled");
            }
        }
    };
}

const container = document.getElementById("input-container");
const modeSelect = document.getElementById("select-container");
const method_c = document.getElementById("method-container");
const btnInput = document.getElementById("convertBtn");


btnInput.addEventListener("click", processInput);

function renderMath(container, latex) {
    const wrapper = document.createElement("div");
    katex.render(latex, wrapper, {
        throwOnError: false
    });
    container.appendChild(wrapper);
}


let selected = createCustomSelect(modeSelect, 1,
    ["plaintext", "grid", "equations"],
    disabled_input,
    (value) => {
        if (value === "plaintext") {
            container.innerHTML = `
        <h2>Matrix A: </h2>
        <textarea id="text-matrix" placeholder="1 2 3\n4 5 6"></textarea>
        `;

            container.innerHTML += `
        <h2>Vector b: </h2>
        <textarea id="text-vector" placeholder="1\n2\n3"></textarea>
        `;
        }

        if (value === "grid") {
            container.innerHTML = `
            <div id = "size">
                Rows: <input type="number" id="rows" placeholder="rows" value="2" style="width: 5%;" disabled>
                Columns: <input type="number" id="cols" placeholder="cols" value="2" style="width: 5%;" disabled>
            </div>`;

            generateGrid();
        }

        if (value === "equations") {
            container.innerHTML = `
            <textarea placeholder="2x + 3y = 5\nx - y = 2"></textarea>
        `;
        }
    }
)

function parseText(text) {
    const rowsArr = text.trim().split("\n").map(row =>
        row.trim().split(/\s+/).map(Number)
    );

    const rows = rowsArr.length;
    const cols = rowsArr[0].length;

    let A = [];

    for (let i = 0; i < rows; i++) {
        for (let j = 0; j < cols; j++) {
            A.push(rowsArr[i][j] || 0);
        }
    }

    return [A, rows, cols];
}

function parseGrid() {
    const matrixInputs = document.querySelectorAll('#matrix-grid input');
    const vectorInputs = document.querySelectorAll('#vector-grid input');

    let rows = 0;
    let cols = 0;

    // Trouver dimensions
    matrixInputs.forEach(input => {
        const i = parseInt(input.dataset.i);
        const j = parseInt(input.dataset.j);
        if (i + 1 > rows) rows = i + 1;
        if (j + 1 > cols) cols = j + 1;
    });

    // 🔹 Matrice flat (row-major)
    let A = new Array(rows * cols).fill(0);

    matrixInputs.forEach(input => {
        const i = parseInt(input.dataset.i);
        const j = parseInt(input.dataset.j);
        const value = parseFloat(input.value) || 0;

        A[i * cols + j] = value;
    });

    // 🔹 Vecteur
    let b = [];
    vectorInputs.forEach(input => {
        b.push(parseFloat(input.value) || 0);
    });

    return [A, b, rows, cols];
}

function parseEquations(text) {
    let variables = new Set();
    let equations = text.trim().split("\n");

    let A_rows = [];
    let b = [];

    equations.forEach(eq => {
        let [left, right] = eq.split("=");
        let row = {};

        left.replace(/([+-]?\s*\d*)\s*([a-z])/g, (match, coef, variable) => {
            coef = coef.replace(/\s/g, "");
            coef = coef === "" || coef === "+" ? 1 : coef === "-" ? -1 : Number(coef);
            row[variable] = coef;
            variables.add(variable);
        });

        b.push(Number(right));
        A_rows.push(row);
    });

    let vars = Array.from(variables);
    const rows = A_rows.length;
    const cols = vars.length;

    let A = [];

    for (let i = 0; i < rows; i++) {
        for (let j = 0; j < cols; j++) {
            A.push(A_rows[i][vars[j]] || 0);
        }
    }

    return [A, b, rows, cols, vars];
}

const result_box = document.getElementById("result");
const stepBox = document.getElementById("steps-container");

function processInput() {
    const mode = selected.getValue();
    let result;

    if (mode == 0) {
        let text_matrix = document.getElementById("text-matrix").value;
        let text_vector = document.getElementById("text-vector").value;
        let A = parseText(text_matrix);
        let b = parseText(text_vector);

        result = [A[0], b[0], A[1], A[2]];
    }

    if (mode == 1) {
        result = parseGrid();
    }

    if (mode == 2) {
        let text = container.querySelector("textarea").value;
        result = parseEquations(text);
    }

    if (result[2] !== result[1].length) {
        alert("Error size mismatching, retry to put appropriate size of the b vector");
    }

    else {

        document.getElementById("output").innerHTML = "";
        document.getElementById("method-container").innerHTML = "";
        document.getElementById("method-btn").innerHTML = "";

        result_box.innerHTML = "";
        stepBox.innerHTML = "";


        const A = new Matrix(result[2], result[3], result[0]);
        const b = new Vector(result[1]);

        const latex = `
            A = ${matrixToLatex(A)} 
            , b = 
            ${vectorToLatex(b)}
            `;

        renderMath(document.getElementById("output"), latex);



        const titleMethod = document.createElement("h2");
        titleMethod.id = "title-method";
        titleMethod.innerText = "Solving method:";

        if(!document.getElementById("title-method")) document.getElementById("output").after(titleMethod);
        // document.getElementById("selection").prepend(titleMethod);

        let method_selected = createCustomSelect(method_c, 2,
            ["Classical Gram-Smidth (CGS)",
                "Modified Gram-Smidth (MGS)",
                "HouseHolder Method (HH)",
                "Rank Reveal Method using HouseHolder (RRQRHH)",
                "Rank Reveal Method using Givens (RRQRG)"],
            disabled_method
        )

        method_selected.setDisabled(false);
        document.getElementById("method-btn").innerHTML += `<button id="std">Solve</button>`


        const btnSolve = document.getElementById("std");

        let clicked = false;

        btnSolve.addEventListener("click", () => {

            clicked = !clicked;
            if (clicked) {
                let x;
                let value = method_selected.getValue()

                method_selected.setDisabled(true);
                // btnInput.disabled = true;
                document.getElementById("std").innerText = "Change method";

                if (value === 2) {
                    let answer = householder_method(A.clone());
                    let [R, tau] = answer;
                    let y = applyQT(R, tau, b.clone());
                    x = solveFromQR(R, y, "Householder", A.rows, A.cols);
                }

                else {
                    x = solver(A.clone(), b.clone(), value === 0 ? classic_gram_schmidt : modified_gram_schmidt);
                }

                result_box.innerHTML += `<h3> Final result </h3>`;

                renderMath(result_box, `x = ${vectorToLatex(x)}`);

                result_box.innerHTML += `<div><button id="show-steps"> Show steps </button></div>`


                document.getElementById("show-steps").addEventListener('click', () => {
                    const titleStep = document.createElement("h3");
                    const firstStep = document.getElementById("steps-container");
                    titleStep.innerText = "Explanation";
                    document.getElementById("steps-container").innerHTML = "";
                    document.getElementById("steps-container").appendChild(titleStep);

                    switch (value) {
                        case 0:
                            showSolverSteps(A, b, showSolverStepsCGS)
                            break;
                        case 1:
                            showSolverSteps(A, b, showSolverStepsMGS)
                            break;
                        case 2:
                            showHouseholderSteps(A);
                            break;
                    }
                });
            } else {
                document.getElementById("std").innerText = "Solve";
                method_selected.setDisabled(false);

                // btnInput.disabled = false;
                result_box.innerHTML = "";
                stepBox.innerHTML = "";
            }


        })
    }



}

function generateGrid() {

    const r = parseInt(document.getElementById("rows").value);
    const c = parseInt(document.getElementById("cols").value);

    let html = '<div id = "num-container"><div id = "matrix-grid" class="grid">';

    for (let i = 0; i < r; i++) {
        html += '<div class="grid-row">';

        for (let j = 0; j < c; j++) {
            html += `
            <input 
            type="text"
            data-type="matrix"
            data-i="${i}" 
            data-j="${j}"
            placeholder="0"
            />
            `;
        }

        html += '</div>';
    }

    html += '</div>';
    html += '<div id = "vector-grid" class="grid">'

    for (let i = 0; i < r; i++) {
        html += `
        <div class="grid-row">
        <input 
        type="text"
        data-type="vector"
        data-i="${i}"
        data-j="${0}" 
        placeholder="0"
        />
        </div>
        `
    }

    document.getElementById("rows").addEventListener("input", generateGrid);
    document.getElementById("cols").addEventListener("input", generateGrid);


    html += '</div></div>';

    container.innerHTML += html;
}

document.addEventListener("keydown", (e) => {
    const active = document.activeElement;

    if (!active.dataset.type) return;

    let i = parseInt(active.dataset.i);

    // =========================
    // 🔹 CAS MATRICE
    // =========================
    if (active.dataset.type === "matrix") {

        let j = parseInt(active.dataset.j);

        if (e.key === "ArrowRight") {
            let next = document.querySelector(
                `input[data-type="matrix"][data-i="${i}"][data-j="${j + 1}"]`
            );

            if (next) {
                next.focus();
            } else {
                addColumn();
                setTimeout(() => {
                    document.querySelector(
                        `input[data-type="matrix"][data-i="${i}"][data-j="${j + 1}"]`
                    )?.focus();
                    document.getElementById("cols").value = (Number(document.getElementById("cols").value) + 1).toString();


                }, 0);
            }
        }

        if (e.key === "ArrowLeft") {
            let next = document.querySelector(
                `input[data-type="matrix"][data-i="${i}"][data-j="${j - 1}"]`
            );
            if (next) {
                console.log(active.value)
                if (j - 1 >= 1 && active.value === "") {
                    deleteColumn();
                    document.getElementById("cols").value = (Number(document.getElementById("cols").value) - 1).toString();
                }

                next.focus();
            }
        }

        if (e.key === "ArrowDown") {
            let next = document.querySelector(
                `input[data-type="matrix"][data-i="${i + 1}"][data-j="${j}"]`
            );

            if (next) {

                next.focus();
            } else {
                addRow();
                addVectorRow();


                setTimeout(() => {
                    document.querySelector(
                        `input[data-type="matrix"][data-i="${i + 1}"][data-j="${j}"]`
                    )?.focus();
                    document.getElementById("rows").value = (Number(document.getElementById("rows").value) + 1).toString();
                }, 0);
            }
        }

        if (e.key === "ArrowUp") {
            let next = document.querySelector(
                `input[data-type="matrix"][data-i="${i - 1}"][data-j="${j}"]`
            );
            if (next) {
                if (i - 1 >= 1) {
                    deleteRow();
                    deleteVectorRow()
                    document.getElementById("rows").value = (Number(document.getElementById("rows").value) - 1).toString();
                }

                next.focus();
            }
        }

        if (e.key === "Enter") {
            e.preventDefault();

            const next = document.querySelector(
                `input[data-type="vector"][data-i="${0}"]`
            );

            if (next) next.focus();
        }
    }

    // =========================
    // 🔹 CAS VECTEUR
    // =========================
    if (active.dataset.type === "vector") {

        if (e.key === "ArrowDown") {
            let next = document.querySelector(
                `input[data-type="vector"][data-i="${i + 1}"]`
            );

            if (next) {
                next.focus();
            } else {
                addVectorRow();
                addRow();
                setTimeout(() => {
                    document.querySelector(
                        `input[data-type="vector"][data-i="${i + 1}"]`
                    )?.focus();
                    document.getElementById("rows").value = (Number(document.getElementById("rows").value) + 1).toString();
                }, 0);
            }
        }

        if (e.key === "ArrowUp") {
            let next = document.querySelector(
                `input[data-type="vector"][data-i="${i - 1}"]`
            );


            if (next) {
                if (i - 1 >= 1) {
                    deleteRow();
                    deleteVectorRow()
                    document.getElementById("rows").value = (Number(document.getElementById("rows").value) - 1).toString();
                }


                next.focus();
            }
        }

        if (e.key === "Enter") {
            e.preventDefault();

            const next = document.querySelector(
                `input[data-type="matrix"][data-i="${0}"][data-j="${0}"]`
            );

            if (next) next.focus();
        }
    }

});

