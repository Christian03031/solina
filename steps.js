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

let delay = 0;

function formatLatex(expr, tol = 1e-12) {

    let parts = [];

    if (Math.abs(expr.constant) > tol) {
        parts.push(expr.constant.toFixed(3));
    }

    for (let key in expr.coeffs) {

        let val = expr.coeffs[key];
        if (Math.abs(val) < tol) continue;

        let absVal = Math.abs(val);

        let coeffStr = (Math.abs(absVal - 1) < tol)
            ? ""
            : absVal.toFixed(3);

        if (val > 0) {
            parts.push(`+ ${coeffStr}${key}`);
        } else {
            parts.push(`- ${coeffStr}${key}`);
        }
    }

    let result = parts.join(" ").replace(/^\+ /, "");

    return result || "0";
}

function vectorToLatex(v, extra = "", precision = 2) {
    const values = Array.from(v.data)
        .map(x => Number(x).toFixed(precision));

    return `${extra} \\begin{bmatrix} ${values.join(" \\\\ ")} \\end{bmatrix}`;
}


function matrixToLatex(M, extra = "", precision = 2) {
    let rows = [];

    for (let i = 0; i < M.rows; i++) {
        let row = [];
        for (let j = 0; j < M.cols; j++) {
            row.push(M.get(i, j).toFixed(precision));
        }
        rows.push(row.join(" & "));
    }

    return `${extra} \\begin{bmatrix} ${rows.join(" \\\\ ")} \\end{bmatrix}`;
}


function showStep(latex) {
    const stepDiv = document.createElement('div');
    stepDiv.className = 'step';
    currentContainer.appendChild(stepDiv);
    katex.render(latex, stepDiv, { throwOnError: false });

    setTimeout(() => {
        stepDiv.classList.add('show');
    }, delay);

    delay += 80;
}

function showText(html) {
    const div = document.createElement("div");
    div.innerHTML = html;
    currentContainer.appendChild(div);
}

let currentContainer = null;

function setContainer(container) {
    currentContainer = container;
}

function createToggle(title) {

    delay = 0;
    const wrapper = document.createElement("div");
    wrapper.className = "toggle";

    const header = document.createElement("div");
    header.className = "toggle-header";
    header.innerHTML = `▶ ${title}`;

    const content = document.createElement("div");
    content.className = "toggle-content hidden";

    header.onclick = () => {
        const isOpen = content.classList.contains("open");
        if (isOpen) {
            content.classList.remove("open");
            header.classList.remove("open");
            content.classList.add("close");
            header.innerHTML = `▶ ${title}`;
        } else {
            content.classList.remove("close");
            content.classList.add("open");
            header.classList.add("open");
            header.innerHTML = `▼ ${title}`;
        }
    };

    wrapper.appendChild(header);
    wrapper.appendChild(content);

    currentContainer.appendChild(wrapper);

    return content;
}

function debounce(fn, delay = 200) {
    let timeout;
    return (...args) => {
        clearTimeout(timeout);
        timeout = setTimeout(() => fn(...args), delay);
    };
}

function showSolverStepsCGS(A, eps = 1e-10) {

    const main = document.getElementById("steps-container");
    // main.innerHTML = "";

    setContainer(main);

    const m = A.rows;
    const n = A.cols;

    let Q = new Matrix(m, n);
    let R = new Matrix(n, n);

    // 🔥 TOGGLE PRINCIPAL
    let mainToggle = createToggle("QR Decomposition");
    setContainer(mainToggle);

    // 🔹 INTRO
    showText(`<h3>Gram-Schmidt Orthogonalization</h3>`);
    showText(`<p>We decompose A into Q and R such that A = QR</p>`);

    showText(`<p><b>Main formulas:</b></p>`);

    showStep(`v_j = a_j - \\sum_{i=1}^{j-1} (q_i^T a_j) q_i`);
    showStep(`q_j = \\frac{v_j}{\\|v_j\\|}`);
    showStep(`R_{ij} = q_i^T a_j`);
    showStep(`R_{jj} = \\|v_j\\|`);

    showStep(`A = ${matrixToLatex(A)}`);

    for (let j = 0; j < n; j++) {

        // 🔥 TOGGLE PAR COLONNE
        let colToggle = createToggle(`Column ${j + 1}`);
        setContainer(colToggle);

        let v = A.getColumn(j).clone();

        showText(`<p>Start with the column vector</p>`);
        showStep(`v_${j + 1} = a_${j + 1} = ${vectorToLatex(v)}`);

        for (let i = 0; i < j; i++) {

            // 🔥 SOUS-TOGGLE PROJECTION
            let projToggle = createToggle(`Projection on <em>q<sub>${i + 1}</sub></em>`);
            setContainer(projToggle);

            let qi = Q.getColumn(i);

            let rij = qi.dot(A.getColumn(j));
            R.set(i, j, rij);

            showStep(`R_{${i + 1}${j + 1}} = q_${i + 1}^T a_${j + 1} = ${vectorToLatex(qi)}^T \\cdot ${vectorToLatex(A.getColumn(j))} = ${rij}`);

            let proj = qi.scale(rij);

            showStep(`R_{${i + 1}${j + 1}} q_${i + 1} = ${rij} \\cdot ${vectorToLatex(qi)} = ${vectorToLatex(proj)}`);

            let ov = v.clone();

            v = v.subtract(proj);

            showStep(`
                v_${j + 1} = v_${j + 1} - R_{${i + 1}${j + 1}} q_${i + 1} = ${vectorToLatex(ov)} - ${vectorToLatex(proj)} = ${vectorToLatex(v)}
            `);

            // 🔙 revenir au niveau colonne
            setContainer(colToggle);
        }

        let norm = v.norm();

        showStep(`R_{${j + 1}${j + 1}} = \\|v_${j + 1}\\| = ${norm}`);

        if (norm < eps) {
            R.set(j, j, 0);
            Q.setColumn(j, new Vector(new Array(m).fill(0)));

            showText(`<p style="color:red;">Dependent column detected</p>`);
            continue;
        }

        R.set(j, j, norm);

        let qj = v.scale(1 / norm);
        Q.setColumn(j, qj);

        showStep(`
            q_${j + 1} = \\frac{v_${j + 1}}{\\|v_${j + 1}\\|}
            = ${vectorToLatex(qj)}
        `);

        // 🔙 revenir au niveau principal
        setContainer(mainToggle);
    }

    // 🔹 RESULTAT
    let resultToggle = createToggle("Final Result");
    setContainer(resultToggle);

    showText(`
        <p><b>Q</b> is orthonormal and <b>R</b> is upper triangular.</p>
    `);

    showStep(`Q = ${matrixToLatex(Q)}, R = ${matrixToLatex(R)}`);

    return { Q, R };
}

function showSolverStepsMGS(A, eps = 1e-10) {

    const main = document.getElementById("steps-container");
    // main.innerHTML = "";

    setContainer(main);

    const m = A.rows;
    const n = A.cols;

    let Q = new Matrix(m, n);
    let R = new Matrix(n, n);

    // 🔥 TOGGLE PRINCIPAL
    let mainToggle = createToggle("Modified Gram-Schmidt (Stable)");
    setContainer(mainToggle);

    // 🔹 INTRO
    showText(`<h3>Modified Gram-Schmidt</h3>`);
    showText(`<p>This version improves numerical stability by updating the vector step by step.</p>`);

    showText(`<p><b>Main difference:</b></p>`);

    showStep(`R_{ij} = q_i^T v_j`);
    showText(`<p>We project onto the updated vector \( v_j \), not the original \( a_j \)</p>`);

    showStep(`v_j = a_j`);
    showStep(`v_j = v_j - R_{ij} q_i`);
    showStep(`q_j = \\frac{v_j}{\\|v_j\\|}`);

    showStep(`A = ${matrixToLatex(A)}`);

    for (let j = 0; j < n; j++) {

        // 🔥 TOGGLE COLONNE
        let colToggle = createToggle(`Column ${j + 1}`);
        setContainer(colToggle);

        let v = A.getColumn(j).clone();

        showText(`<p>Initialize vector</p>`);
        showStep(`v_${j + 1} = a_${j + 1} = ${vectorToLatex(v)}`);

        for (let i = 0; i < j; i++) {

            // 🔥 TOGGLE PROJECTION
            let projToggle = createToggle(`Projection on q_${i + 1}`);
            setContainer(projToggle);

            let qi = Q.getColumn(i);

            // 🔥 DIFFÉRENCE ICI
            let rij = qi.dot(v);
            R.set(i, j, rij);

            showText(`<p>Compute projection coefficient using current vector v</p>`);

            showStep(`
                R_{${i + 1}${j + 1}} = q_${i + 1}^T v_${j + 1} = ${rij}
            `);

            let proj = qi.scale(rij);

            showStep(`
                R_{${i + 1}${j + 1}} q_${i + 1} = ${vectorToLatex(proj)}
            `);

            // 🔥 UPDATE DIRECT
            v = v.subtract(proj);

            showText(`<p>Update vector immediately (key difference)</p>`);

            showStep(`
                v_${j + 1} = v_${j + 1} - R_{${i + 1}${j + 1}} q_${i + 1}
                = ${vectorToLatex(v)}
            `);

            // 🔙 retour colonne
            setContainer(colToggle);
        }

        let norm = v.norm();

        showText(`<p>Compute diagonal coefficient</p>`);

        showStep(`
            R_{${j + 1}${j + 1}} = \\|v_${j + 1}\\| = ${norm}
        `);

        if (norm < eps) {
            R.set(j, j, 0);
            Q.setColumn(j, new Vector(new Array(m).fill(0)));

            showText(`<p style="color:red;">Dependent column detected</p>`);
            continue;
        }

        R.set(j, j, norm);

        let qj = v.scale(1 / norm);
        Q.setColumn(j, qj);

        showText(`<p>Normalize vector</p>`);

        showStep(`
            q_${j + 1} = \\frac{v_${j + 1}}{\\|v_${j + 1}\\|}
            = ${vectorToLatex(qj)}
        `);

        // 🔙 retour principal
        setContainer(mainToggle);
    }

    // 🔥 RESULTAT
    let resultToggle = createToggle("Final Result");
    setContainer(resultToggle);

    showText(`
        <p>
        <b>Q</b> is orthonormal.<br>
        <b>R</b> is upper triangular.<br><br>
        This method is more stable than classical Gram-Schmidt.
        </p>
    `);

    showStep(`Q = ${matrixToLatex(Q)}`);
    showStep(`R = ${matrixToLatex(R)}`);

    return { Q, R };
}

function showHouseholderSteps(matrix) {

    let taus = [];

    const main = document.getElementById("steps-container");
    // main.innerHTML = "";

    setContainer(main);

    const n = Math.min(matrix.rows - 1, matrix.cols);

    // 🔥 TOGGLE PRINCIPAL
    let mainToggle = createToggle("Householder QR Decomposition");
    setContainer(mainToggle);

    // 🔹 INTRO
    showText(`<h3>Householder Method</h3>`);
    showText(`<p>This method computes QR decomposition using reflections.</p>`);

    showText(`<p><b>Core idea:</b></p>`);

    showStep(`H = I - \\tau v v^T`);
    showStep(`A = QR`);

    for (let i = 0; i < n; i++) {

        // 🔥 TOGGLE ÉTAPE i
        let stepToggle = createToggle(`Step ${i + 1}: Column ${i + 1}`);
        setContainer(stepToggle);

        showText(`<p>We isolate column ${i + 1}</p>`);

        let x = matrix.getSubColumn(i);

        showText(`<p>Current vector x:</p>`);
        showStep(`x = ${vectorToLatex(x)}`);

        // 🔹 alpha
        const alpha = (x.data[i] >= 0) ? -x.norm() : x.norm();

        showText(`<p>Compute reflection target:</p>`);
        showStep(`\\alpha = ${alpha}`);

        // 🔹 e1
        const e = Vector.unitar(x.size, 0);

        showText(`<p>Unit vector e₁:</p>`);
        showStep(`e_1 = ${vectorToLatex(e)}`);

        // 🔹 v construction
        let v = x.subtract(e.scale(alpha));

        showText(`<p>Construct Householder vector:</p>`);
        showStep(`v = x - \\alpha e_1`);
        showStep(`v = ${vectorToLatex(v)}`);

        // 🔹 normalization step (important insight)
        showText(`<p>Normalize first component to avoid instability</p>`);

        let beta = v.data[0] !== 0 ? v.data[0] : 1;

        for (let k = 1; k < v.size; k++) {
            v.data[k] /= beta;
        }

        v.data[0] = 1;

        showStep(`v_{normalized} = ${vectorToLatex(v)}`);

        // 🔹 tau
        let vtv = v.norm() ** 2;
        let tau = 2 / vtv;

        taus.push(tau);

        showText(`<p>Compute Householder scalar:</p>`);
        showStep(`\\tau = \\frac{2}{v^T v} = ${tau}`);

        // 🔹 apply transformation
        showText(`<p>Apply reflection to matrix:</p>`);
        showStep(`A = (I - \\tau v v^T) A`);

        matrix.applyHouseHolder(v, tau, i);

        // 🔹 storing vector structure
        showText(`<p>Store transformation vector in matrix:</p>`);
        showStep(`v is stored in column ${i + 1}`);

        for (let j = i + 1; j < matrix.rows; j++) {
            matrix.set(j, i, v.data[j - i]);
        }

        // 🔙 retour niveau principal
        setContainer(mainToggle);
    }

    // 🔥 RESULTAT FINAL
    let resultToggle = createToggle("Final Result");
    setContainer(resultToggle);

    showText(`<p>Householder produces a stable QR decomposition.</p>`);

    showStep(`A = QR`);

    return [matrix, taus];
}


function showSolverSteps(A, b, fun) {

    const main = document.getElementById("steps-container");
    setContainer(main);

    // 🔥 TOGGLE PRINCIPAL
    let mainToggle = createToggle("Solve Ax = b using QR");
    setContainer(mainToggle);

    showText(`<h3>Solving Linear System using QR Decomposition</h3>`);
    showText(`<p>We solve the system Ax = b by decomposing A into Q and R.</p>`);

    showStep(`A = ${matrixToLatex(A)}, \\quad b = ${vectorToLatex(b)}`);

    // 🔹 STEP 1 : QR
    let qrToggle = createToggle("Step 1: QR Decomposition");
    setContainer(qrToggle);

    showText(`<p>We decompose A into Q and R such that A = QR</p>`);

    let { Q, R } = fun(A);

    // 🔙 retour main
    setContainer(mainToggle);

    // 🔹 STEP 2 : transformation du système
    let transformToggle = createToggle("Step 2: Transform system");
    setContainer(transformToggle);

    showText(`<p>We transform the system:</p>`);
    showStep(`Ax = b`);
    showStep(`QRx = b`);

    showText(`<p>Multiply both sides by Q^T:</p>`);

    showStep(`Q^T Q R x = Q^T b`);

    showText(`<p>Since Q is orthonormal: Q^T Q = I</p>`);

    showStep(`R x = Q^T b`);

    // 🔹 calcul de y
    const Q_t = Q.transpose();
    const y = Q_t.multiply_vector(b);

    showStep(`y = Q^T b = ${vectorToLatex(y)}`);

    // 🔙 retour main
    setContainer(mainToggle);

    // 🔹 STEP 3 : résolution triangulaire
    let solveToggle = createToggle("Step 3: Solve triangular system");
    setContainer(solveToggle);

    showText(`<p>We now solve the upper triangular system:</p>`);

    showStep(`R x = y`);

    let vy = new Vector(y.data);

    let x = solveFromQR(R, vy, A.rows, A.cols);

    showText(`<p>Solution obtained by back substitution.</p>`);

    // ⚠️ si solution paramétrique
    if (Array.isArray(x.data) && typeof x.data[0] === "object") {
        showText(`<p><b>General solution (with free variables):</b></p>`);
        x.data.forEach((xi, i) => {
            showStep(`x_${i + 1} = ${formatLatex(xi)}`);
        });
    } else {
        showStep(`x = ${vectorToLatex(x)}`);
    }

    // 🔙 retour main
    setContainer(mainToggle);

    // 🔹 STEP 4 : résidu
    let residualToggle = createToggle("Step 4: Residual computation");
    setContainer(residualToggle);

    showText(`<p>We compute the residual to check the solution:</p>`);

    let bb = new Matrix(b.size, 1, b.data);
    let Ax = Q.multiply(y);

    showStep(`Ax ≈ Qy = ${matrixToLatex(Ax)}`);

    const r = bb.subtract(Ax);

    showStep(`r = b - Ax = ${matrixToLatex(r)}`);

    showText(`<p>If r is close to zero, the solution is accurate.</p>`);

    // 🔙 retour main
    setContainer(mainToggle);
    return showSolveFromQRSteps(R, vy, A.rows, A.cols)
}

function showSolveFromQRSteps(R, y, m, n, eps = 1e-16) {

    const main = document.getElementById("steps-container");
    setContainer(main);

    // 🔥 TOGGLE PRINCIPAL
    let mainToggle = createToggle("Solve Rx = y");
    setContainer(mainToggle);

    showText(`<h3>Solving triangular system</h3>`);
    showText(`<p>We solve the system R x = y obtained from QR decomposition.</p>`);

    showStep(`R = ${matrixToLatex(R)}, y = ${vectorToLatex(y)}`);

    const tol = R.tolerance();
    const rank = R.rank();

    showText(`<p><b>Detected rank:</b> ${rank}</p>`);

    // 🔹 STEP 1 : compatibilité
    let compatToggle = createToggle("Step 1: Check compatibility");
    setContainer(compatToggle);

    showText(`<p>We check if the system is compatible:</p>`);
    showStep(`\\forall i > rank, \\; y_i = 0`);

    let compatible = true;

    for (let i = rank; i < m; i++) {
        let yi = y.get(i);

        showStep(`y_${i + 1} = ${yi}`);

        if (Math.abs(yi) > tol) {
            compatible = false;
        }
    }

    if (compatible) {
        showText(`<p style="color:green;">System is compatible</p>`);
    } else {
        showText(`<p style="color:red;">System is incompatible</p>`);
    }

    // 🔙 retour main
    setContainer(mainToggle);

    // 🔹 CAS 1 : incompatible
    if (!compatible) {

        let lsToggle = createToggle("Case: Least Squares Solution");
        setContainer(lsToggle);

        showText(`<p>The system has no exact solution.</p>`);
        showText(`<p>We compute a least squares solution:</p>`);

        showStep(`\\min_x \\|Ax - b\\|`);

        showText(`<p>We solve only the upper part:</p>`);

        let R1 = R.extract(n);
        let y1 = y.extract(n);

        showStep(`R_1 = ${matrixToLatex(R1)}, y_1 = ${vectorToLatex(y1)}`);

        let x = showBackSubstitutionSteps(R1, y1, rank, n);

        showStep(`x = ${vectorToLatex(x)}`);

        return x;
    }

    // 🔹 CAS 2 : plein rang
    if (rank === n) {

        let fullToggle = createToggle("Case: Full rank (unique solution)");
        setContainer(fullToggle);

        showText(`<p>The matrix has full rank → unique solution.</p>`);
        showStep(`R x = y`);

        let x = showBackSubstitutionSteps(R, y, rank, n);

        showStep(`x = ${vectorToLatex(x)}`);

        return x;
    }

    // 🔹 CAS 3 : rang déficient
    let freeToggle = createToggle("Case: Rank deficient (infinite solutions)");
    setContainer(freeToggle);

    showText(`<p>The system has infinitely many solutions.</p>`);

    showStep(`rank(R) < n`);

    showText(`<p>We introduce free variables.</p>`);

    let x = showSolveWithFreeVariablesSteps(R, y, rank, n);

    return x;
}

function showBackSubstitutionSteps(R, y, rank, n) {

    const main = document.getElementById("steps-container");
    setContainer(main);

    // 🔥 TOGGLE PRINCIPAL
    let mainToggle = createToggle("Back Substitution");
    setContainer(mainToggle);

    showText(`<h3>Solving triangular system R x = y</h3>`);

    showStep(`R = ${matrixToLatex(R)}`);
    showStep(`y = ${vectorToLatex(y)}`);

    showText(`<p>R is upper triangular → we solve from bottom to top.</p>`);

    let x = new Array(n).fill(0);

    // 🔹 FORMULE
    showText(`<p><b>Main formula:</b></p>`);
    showStep(`
        x_i = \\frac{1}{R_{ii}} \\left(y_i - \\sum_{j=i+1}^{n} R_{ij} x_j \\right)
    `);

    // 🔹 boucle principale
    for (let i = rank - 1; i >= 0; i--) {

        let rowToggle = createToggle(`Solve for x_${i + 1}`);
        setContainer(rowToggle);

        let sum = y.get(i);

        showStep(`Start with y_${i + 1} = ${sum}`);

        for (let j = i + 1; j < rank; j++) {

            let rij = R.get(i, j);

            showStep(`
                Subtract contribution:
                R_{${i + 1}${j + 1}} x_${j + 1}
                = ${rij} \\cdot ${x[j]}
            `);

            sum -= rij * x[j];

            showStep(`Updated value = ${sum}`);
        }

        const rii = R.get(i, i);

        showStep(`R_{${i + 1}${i + 1}} = ${rii}`);

        if (Math.abs(rii) < 1e-12) {

            showText(`<p style="color:red;">Pivot is zero → numerical issue</p>`);
            showText(`<p>We set x_${i + 1} = 0</p>`);

            x[i] = 0;

        } else {

            x[i] = sum / rii;

            showStep(`
                x_${i + 1} = \\frac{${sum}}{${rii}} = ${x[i]}
            `);
        }

        // 🔙 retour main
        setContainer(mainToggle);
    }

    // 🔹 variables libres
    let freeToggle = createToggle("Free variables");
    setContainer(freeToggle);

    showText(`<p>If rank < n, remaining variables are free.</p>`);
    showText(`<p>We set them to 0 → minimal norm solution.</p>`);

    for (let i = rank; i < n; i++) {
        x[i] = 0;

        showStep(`x_${i + 1} = 0`);
    }

    // 🔙 retour main
    setContainer(mainToggle);

    // 🔹 résultat final
    let resultToggle = createToggle("Final solution");
    setContainer(resultToggle);

    let vx = new Vector(x);

    showStep(`x = ${vectorToLatex(vx)}`);

    showText(`<p>This is the minimal norm solution.</p>`);

    return vx;
}

function showSolveWithFreeVariablesSteps(R, y, rank, n) {

    const main = document.getElementById("steps-container");
    setContainer(main);

    // 🔥 TOGGLE PRINCIPAL
    let mainToggle = createToggle("Solve with Free Variables");
    setContainer(mainToggle);

    showText(`<h3>Solving rank-deficient system</h3>`);

    showStep(`R = ${matrixToLatex(R)}`);
    showStep(`y = ${vectorToLatex(y)}`);

    showText(`<p>The system has infinitely many solutions.</p>`);
    showStep(`rank(R) = ${rank} < ${n}`);

    const tol = R.tolerance();

    // 🔹 INITIALISATION
    let initToggle = createToggle("Initialize solution structure");
    setContainer(initToggle);

    let x = new Array(n).fill(0).map(() => ({
        constant: 0,
        coeffs: {}
    }));

    showText(`<p>Each variable is written as:</p>`);
    showStep(`x_i = constant + \\sum c_k t_k`);

    // 🔙 retour main
    setContainer(mainToggle);

    // 🔹 VARIABLES LIBRES
    let freeToggle = createToggle("Free variables");
    setContainer(freeToggle);

    showText(`<p>Variables with index ≥ rank are free.</p>`);

    for (let j = rank; j < n; j++) {

        x[j].constant = 0;
        x[j].coeffs[`t_${j + 1}`] = 1;

        showStep(`x_${j + 1} = t_${j + 1}`);
    }

    // 🔙 retour main
    setContainer(mainToggle);

    // 🔹 BACK SUBSTITUTION
    for (let i = rank - 1; i >= 0; i--) {

        let rowToggle = createToggle(`Solve for x_${i + 1}`);
        setContainer(rowToggle);

        let constant = y.get(i);
        let coeffs = {};

        showStep(`Start with y_${i + 1} = ${constant}`);

        for (let j = i + 1; j < n; j++) {

            let rij = R.get(i, j);
            if (Math.abs(rij) < tol) rij = 0;

            const xj = x[j];

            showStep(`
                Subtract R_{${i + 1}${j + 1}} x_${j + 1} = ${rij} * (${formatLatex(xj)})
            `);

            // constante
            constant -= rij * xj.constant;

            // coefficients
            for (let key in xj.coeffs) {
                if (!coeffs[key]) coeffs[key] = 0;
                coeffs[key] -= rij * xj.coeffs[key];
            }
        }

        const diag = R.get(i, i);

        showStep(`R_{${i + 1}${i + 1}} = ${diag}`);

        if (Math.abs(diag) < tol) {

            showText(`<p style="color:red;">Pivot ≈ 0 → variable becomes free</p>`);

            x[i] = {
                constant: 0,
                coeffs: { [`t_${i + 1}`]: 1 }
            };

            continue;
        }

        // division
        constant /= diag;

        for (let key in coeffs) {
            coeffs[key] /= diag;
        }

        x[i] = { constant, coeffs };

        showStep(`
            x_${i + 1} = ${formatLatex(x[i])}
        `);

        // 🔙 retour main
        setContainer(mainToggle);
    }

    // 🔹 RESULTAT FINAL
    let resultToggle = createToggle("General solution");
    setContainer(resultToggle);

    showText(`<p><b>Final parametric solution:</b></p>`);

    x.forEach((xi, i) => {
        showStep(`x_${i + 1} = ${formatLatex(xi)}`);
    });

    showText(`<p>This describes an affine subspace of solutions.</p>`);

    return x;
}

export {showSolverSteps, showSolverStepsCGS, showSolverStepsMGS, showHouseholderSteps, vectorToLatex, matrixToLatex}