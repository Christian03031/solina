import { generateAllCharts } from "./chart_gen.js";

class Vector {
    constructor(data) {
        this.data = new Float64Array(data);
        this.size = this.data.length;
    }

    static unitar(s, i = 0) {
        let arr = new Array(s).fill(0);
        arr[i] = 1;
        return new Vector(arr);
    }

    push(v) {
        let r = new Float64Array(this.size + 1);
        r.set(this.data);
        r[this.size++] = v;
        this.data = r;
    }

    shift(v) {
        let r = new Float64Array(this.size + 1);
        r[0] = v;
        r.set(this.data, 1);
        this.data = r;
        this.size++;
    }

    get(i) {
        return this.data[i];
    }

    dot(v) {
        if (this.size !== v.size) {
            throw new Error(`Dimension mismatch ${this.size} ${v.size}`);
        }

        let sum = 0;
        for (let i = 0; i < this.size; i++) {
            sum += this.data[i] * v.data[i];
        }

        return sum;

    }

    extract(n) {
        return new Vector(this.data.slice(0, n));
    }

    norm() {
        let sum = 0;
        for (let i = 0; i < this.size; i++) {
            sum += this.data[i] * this.data[i];
        }
        return Math.sqrt(sum);
    }

    scale(s) {
        const result = new Float64Array(this.size);
        for (let i = 0; i < this.size; i++) {
            result[i] = this.data[i] * s;
        }
        return new Vector(result);
    }

    subtract(v) {
        if (this.size !== v.size) {
            throw new Error("Dimension mismatch");
        }
        const result = new Float64Array(this.size);
        for (let i = 0; i < this.size; i++) {
            result[i] = this.data[i] - v.data[i];
        }
        return new Vector(result);
    }


    add(v) {
        if (this.size !== v.size) {
            throw new Error("Dimension mismatch");
        }
        const result = new Float64Array(this.size);
        for (let i = 0; i < this.size; i++) {
            result[i] = this.data[i] + v.data[i];
        }
        return new Vector(result);
    }

    clone() {
        return new Vector(this.data);
    }

    // Utiliser cette methode pour realiser les moindres carrees
    truncate(n) {
        return new Vector(this.data.slice(0, n));
    }



    // Projection de this sur le vecteur v
    project(v) {
        if (this.size !== v.size) {
            throw new Error("Vectors must have the same dimension");
        }

        const snorm = v.dot(v);
        if (Math.abs(snorm) < 1e-12) {
            throw new Error("Can't project on null (or near-null) vector");
        }

        const alpha = this.dot(v) / snorm;
        const result = new Float64Array(this.size);

        for (let i = 0; i < v.size; i++) {
            result[i] = alpha * v.data[i];
        }

        return new Vector(result);
    }

    print() {
        console.log(this.data.map((elem) => elem.toFixed(2)).join('\t'))
    }

    toString() {
        return this.data.map((elem) => elem.toFixed(2)).join('\t');

    }
};

class Matrix {
    constructor(rows, cols, data = null) {
        this.rows = rows;
        this.cols = cols;

        this._rank = null;
        this._triangle = null;

        if (data) {
            if (data.length !== rows * cols) {

                throw new Error("Data size does not match dimensions");
            }
            this.data = new Float64Array(data);
        } else {
            this.data = new Float64Array(rows * cols);
        }
    }

    static fromColumns(arr) {
        const cols = arr.length;
        const rows = arr[0].size;

        const flat = new Float64Array(rows * cols);


        for (let i = 0; i < rows; i++) {
            for (let j = 0; j < cols; j++) {
                flat[i * cols + j] = arr[j].get(i);
                // console.log(arr[j].get(i));
            }
        }

        return new Matrix(rows, cols, flat);
    }

    static identity(n) {
        return new Matrix(
            n, n,
            Float64Array.from({ length: n * n }, (_, idx) => (Math.floor(idx / n) === idx % n ? 1 : 0))
        );
    }

    // Norm method
    normFrobenius() {
        let sum = 0;

        for (let i = 0; i < this.data.length; i++) {
            sum += this.data[i] * this.data[i];
        }

        return Math.sqrt(sum);
    }


    get(i, j) {
        if (i < 0 || i >= this.rows || j < 0 || j >= this.cols) {
            console.log(`i:${i} j:${j} ${this.rows} ${this.cols}`)
            throw new Error("Index out of bounds");
        }
        return this.data[i * this.cols + j];
    }

    getSubColumn(i) {
        let x = new Float64Array(this.rows - i);

        for (let k = i; k < this.rows; k++) {
            x[k - i] = this.get(k, i);
        }

        return new Vector(x);
    }

    set(i, j, value) {
        if (i < 0 || i >= this.rows || j < 0 || j >= this.cols) {
            throw new Error("Index out of bounds");
        }
        this.data[i * this.cols + j] = value;
        this._rank = null;
    }

    getColumn(j) {
        if (j < 0 || j >= this.cols) throw new Error("Column index out of bounds");
        const col = new Float64Array(this.rows);
        for (let i = 0; i < this.rows; i++) {
            col[i] = this.get(i, j);
        }
        return new Vector(col);
    }

    getRow(i) {
        if (i < 0 || i >= this.rows) throw new Error("Row index out of bounds");
        const row = new Float64Array(this.cols);
        for (let j = 0; j < this.cols; j++) {
            row[j] = this.get(i, j);
        }
        return new Vector(row);
    }

    setColumn(j, vector) {
        if (vector.size !== this.rows) throw new Error("Vector size mismatch");
        for (let i = 0; i < this.rows; i++) {
            this.set(i, j, vector.get(i));
        }
        this._rank = null;
    }

    clone() {
        return new Matrix(this.rows, this.cols, this.data);
    }

    rank(eps = 1e-16, gapThreshold = 1e-8) {

        const m = this.rows;
        const n = this.cols;
        const k = Math.min(m, n);

        let diag = [];

        for (let i = 0; i < k; i++) {
            diag.push(Math.abs(this.get(i, i)));
        }

        // 🔴 1. tolérance classique
        let maxDiag = Math.max(...diag);
        let tol = eps * Math.max(m, n) * maxDiag;

        // 🔴 2. rang basé sur tolérance
        let rankTol = diag.filter(v => v > tol).length;

        // 🔴 3. rang basé sur gap
        let rankGap = k;

        for (let i = 0; i < k - 1; i++) {
            let ratio = diag[i + 1] / diag[i];
            if (ratio < gapThreshold) {
                rankGap = i + 1;
                break;
            }
        }

        // 🔥 4. choix conservatif
        return Math.min(rankTol, rankGap);
    }

    scale(a) {
        for (let i = 0; i < this.rows; i++) {
            for (let j = 0; j < this.cols; j++) {
                this.data[i * this.cols + j] *= a;
            }
        }
    }

    print(precision = 2) {
        for (let i = 0; i < this.rows; i++) {
            const row = [];
            for (let j = 0; j < this.cols; j++) {
                row.push(this.get(i, j).toFixed(precision));
            }
            console.log(row.join('\t'));
        }

        // console.log('')
    }

    subtract(mm) {
        if (mm.rows !== this.rows || mm.cols !== this.cols) {
            throw new Error("Math error: mismatch matrix sizes")
        }

        for (let i = 0; i < this.rows; i++) {
            for (let j = 0; j < this.cols; j++) {
                this.set(i, j, this.get(i, j) - mm.get(i, j));
            }
        }

        return this
    }

    multiply(m) {
        if (!(m instanceof Matrix) && !(m instanceof Vector)) {
            throw new Error("The second object is not a matrix");
        }

        if (m instanceof Matrix && this.cols !== m.rows) {
            // console.log(this.cols, m.rows)
            throw new Error("Math error: mismatch row and column size");
        }

        if (m instanceof Vector && this.cols !== m.size) {
            throw new Error("Math error: mismatch row and column size");
        }

        const result = new Matrix(this.rows, m.cols);

        for (let i = 0; i < this.rows; i++) {
            const r = this.getRow(i); // calculer une fois
            for (let j = 0; j < m.cols; j++) {
                result.set(i, j, r.dot(m.getColumn(j)));
            }
        }

        return result;
    }

    tolerance(eps = 1e-16) {

        const m = this.rows;
        const n = this.cols;
        const k = Math.min(m, n);

        let maxDiag = 0;

        for (let i = 0; i < k; i++) {
            maxDiag = Math.max(maxDiag, Math.abs(this.get(i, i)));
        }

        return Math.max(eps * Math.max(m, n) * maxDiag, 1e-15);
    }

    multiply_vector(v) {

        if (v instanceof Vector && this.cols !== v.size) {
            throw new Error("Math error: mismatch row and column size");
        }

        const result = new Matrix(this.rows, 1);

        for (let i = 0; i < this.rows; i++) {
            const r = this.getRow(i);
            result.set(i, 0, r.dot(v));

        }

        return result;

    }

    extract(n) {
        let m = new Matrix(n, n);

        for (let i = 0; i < n; i++) {
            for (let j = i; j < n; j++) {
                m.set(i, j, this.get(i, j));
            }
        }

        return m;
    }

    transpose() {
        const arr = [];
        for (let i = 0; i < this.rows; i++) {
            arr.push(this.getRow(i));
        }
        return Matrix.fromColumns(arr);
    }


    // Cas de matrice triangulaire
    substitution_solve(b) {
        if (b.size !== this.rows) {
            throw new Error("Math error: Mismatch matrix sizes");
        }

        let n = this.rows;
        let x = new Float64Array(n);

        for (let i = n - 1; i >= 0; i--) {

            let sum = b.get(i);

            for (let j = i + 1; j < n; j++) {
                sum -= this.get(i, j) * x[j];
            }

            x[i] = sum / this.get(i, i);
        }

        return new Vector(x);
    }

    applyHouseHolder(v, tau, i) {
        for (let j = i; j < this.cols; j++) {
            let dot = 0;

            // v^T * A
            for (let k = i; k < this.rows; k++) {
                dot += v.data[k - i] * this.get(k, j)
            }

            // A = A - tau * v * dot
            for (let k = i; k < this.rows; k++) {
                let val = this.get(k, j) - tau * v.data[k - i] * dot;
                this.set(k, j, val);
            }

        }
    }

}

function classic_gram_schmidt(A, eps = 1e-16) {

    const m = A.rows;
    const n = A.cols;

    let Q = new Matrix(m, n);
    let R = new Matrix(n, n);

    for (let j = 0; j < n; j++) {

        let v = A.getColumn(j).clone();

        for (let i = 0; i < j; i++) {
            let qi = Q.getColumn(i);
            let rij = qi.dot(A.getColumn(j)); // projection sur original

            R.set(i, j, rij);
            v = v.subtract(qi.scale(rij));
        }

        let norm = v.norm();

        if (norm < eps) {
            R.set(j, j, 0);
            Q.setColumn(j, new Vector(new Array(m).fill(0)));
            continue;
        }

        R.set(j, j, norm);
        Q.setColumn(j, v.scale(1 / norm));
    }

    return { Q, R };
}


function modified_gram_schmidt(A, eps = 1e-16) {

    const m = A.rows;
    const n = A.cols;

    let Q = new Matrix(m, n);
    let R = new Matrix(n, n);

    for (let j = 0; j < n; j++) {

        let v = A.getColumn(j).clone();

        for (let i = 0; i < j; i++) {
            let qi = Q.getColumn(i);
            let rij = qi.dot(v);

            R.set(i, j, rij);

            v = v.subtract(qi.scale(rij));
        }

        let norm = v.norm();

        // 🔴 gestion rang déficient
        if (norm < eps) {
            R.set(j, j, 0);

            // colonne nulle dans Q
            Q.setColumn(j, new Vector(new Array(m).fill(0)));
            continue;
        }

        R.set(j, j, norm);

        let qj = v.scale(1 / norm);
        Q.setColumn(j, qj);
    }

    return { Q, R };
}

function householder_method(matrix) {

    let taus = [];

    for (let i = 0; i < Math.min(matrix.rows - 1, matrix.cols); i++) {
        let x = matrix.getSubColumn(i);

        const alpha = (x.data[i] >= 0) ? - x.norm() : x.norm();
        const e = Vector.unitar(x.size, 0);

        // Current vector
        const v = x.subtract(e.scale(alpha));

        // Normalization 
        let beta = v.data[0] !== 0 ? v.data[0] : 1;

        for (let k = 1; k < v.size; k++) {
            v.data[k] /= beta;
        }

        // Making the first component of the vector to be value 1
        v.data[0] = 1;


        let vtv = v.norm() ** 2;
        let tau = 2 / vtv;

        // Saving results
        taus.push(tau);

        // Apply the reflexion calculus
        matrix.applyHouseHolder(v, tau, i)

        // Adding the vector components for the householder transform
        for (let j = i + 1; j < matrix.rows; j++) {
            matrix.set(j, i, v.data[j - i]);
        }
    }

    return [matrix, taus];

}

// Givens method
function givens_method(matrix) {

    let A = matrix.clone();
    let rotations = [];

    const m = A.rows;
    const n = A.cols;

    for (let j = 0; j < n; j++) {
        for (let i = m - 1; i > j; i--) {

            let a = A.get(i - 1, j);
            let b = A.get(i, j);

            if (Math.abs(b) < 1e-10) continue;

            let r = Math.hypot(a, b);
            let c = a / r;
            let s = -b / r;

            // 🔥 appliquer rotation sur les lignes i-1 et i
            for (let k = j; k < n; k++) {
                let t1 = A.get(i - 1, k);
                let t2 = A.get(i, k);

                A.set(i - 1, k, c * t1 - s * t2);
                A.set(i, k, s * t1 + c * t2);
            }

            // 🔥 appliquer sur Q^T (stockage implicite)
            rotations.push({ i: i - 1, j: i, c, s });
        }
    }

    return {
        R: A,
        rotations: rotations
    };
}


// Implementation of the Rank-Reveal QR factorization
function rrqr_householder(matrix) {

    let A = matrix.clone();
    let taus = [];

    const m = A.rows;
    const n = A.cols;


    let P = Array.from({ length: n }, (_, i) => i);

    for (let i = 0; i < Math.min(m - 1, n); i++) {

        // Choosing the best column
        let maxCol = i;
        let maxNorm = 0;

        for (let j = i; j < n; j++) {
            let norm = 0;

            for (let k = i; k < m; k++) {
                let val = A.get(k, j);
                norm += val * val;
            }

            norm = Math.sqrt(norm);

            if (norm > maxNorm) {
                maxNorm = norm;
                maxCol = j;
            }
        }

        // Swapping column
        if (maxCol !== i) {
            for (let k = 0; k < m; k++) {
                let tmp = A.get(k, i);
                A.set(k, i, A.get(k, maxCol));
                A.set(k, maxCol, tmp);
            }

            [P[i], P[maxCol]] = [P[maxCol], P[i]];
        }

        // Performing HouseHolder mirroring
        let x = A.getSubColumn(i);

        const alpha = (x.data[i] >= 0) ? -x.norm() : x.norm();
        const e = Vector.unitar(x.size, 0);

        const v = x.subtract(e.scale(alpha));

        let beta = v.data[0] !== 0 ? v.data[0] : 1;

        for (let k = 1; k < v.size; k++) {
            v.data[k] /= beta;
        }

        v.data[0] = 1;

        let vtv = v.norm() ** 2;
        let tau = 2 / vtv;

        taus.push(tau);

        // Stocking in A
        A.applyHouseHolder(v, tau, i);

        // stocker v comme tu fais déjà
        for (let j = i + 1; j < m; j++) {
            A.set(j, i, v.data[j - i]);
        }
    }

    return {
        R: A,
        tau: taus,
        P: P
    };
}

function rrqr_givens(matrix) {

    let A = matrix.clone();
    let rotations = [];

    const m = A.rows;
    const n = A.cols;

    let P = Array.from({ length: n }, (_, i) => i);

    for (let j = 0; j < Math.min(m, n); j++) {

        // 🔴 1. Pivot de colonne (comme ton Householder)
        let maxCol = j;
        let maxNorm = 0;

        for (let col = j; col < n; col++) {
            let norm = 0;

            for (let i = j; i < m; i++) {
                let val = A.get(i, col);
                norm += val * val;
            }

            norm = Math.sqrt(norm);

            if (norm > maxNorm) {
                maxNorm = norm;
                maxCol = col;
            }
        }

        // 🔥 swap colonnes
        if (maxCol !== j) {
            for (let i = 0; i < m; i++) {
                let tmp = A.get(i, j);
                A.set(i, j, A.get(i, maxCol));
                A.set(i, maxCol, tmp);
            }

            [P[j], P[maxCol]] = [P[maxCol], P[j]];
        }

        // 🔴 2. Givens pour annuler sous-diagonale
        for (let i = m - 1; i > j; i--) {

            let a = A.get(i - 1, j);
            let b = A.get(i, j);

            if (Math.abs(b) < 1e-16) continue;

            let r = Math.hypot(a, b);
            let c = a / r;
            let s = -b / r;

            // 🔥 appliquer rotation sur toute la ligne
            for (let k = j; k < n; k++) {
                let t1 = A.get(i - 1, k);
                let t2 = A.get(i, k);

                A.set(i - 1, k, c * t1 - s * t2);
                A.set(i, k, s * t1 + c * t2);
            }

            // 🔥 stocker rotation
            rotations.push({ i: i - 1, j: i, c, s });
        }
    }

    return {
        R: A,
        rotations: rotations,
        P: P
    };
}


// Givens method
function solverGivens(matrix, b) {

    let { R, rotations } = givens_method(matrix);

    // 🔥 appliquer Q^T
    let y = applyGivensQT(rotations, b);

    // 🔥 résoudre
    return solveFromQR(R, y, matrix.rows, matrix.cols);
}

function solverRRQRHouseHolder(matrix, b) {

    let { R, tau, P } = rrqr_householder(matrix);
    
    // 🔥 1. appliquer Q^T
    let y = applyQT(R, tau, b.clone());
    

    // 🔥 2. résoudre
    let xPermuted = solveFromQR(R, y, matrix.rows, matrix.cols);

    // 🔥 3. remettre dans bon ordre (P)
    let x = new Vector(xPermuted.size);


    for (let i = 0; i < P.length; i++) {
        x.data[P[i]] = xPermuted.get(i);
    }

    return [R, P, x];
}

function solverRRQRGivens(matrix, b) {

    let { R, rotations, P } = rrqr_givens(matrix);

    // 🔥 Q^T b
    let y = applyGivensQT(rotations, b);

    // 🔥 solve avec ton solveFromQR corrigé
    let xPermuted = solveFromQR(R, y, matrix.rows, matrix.cols);

    // 🔥 appliquer permutation inverse
    let x = new Vector(new Array(matrix.cols).fill(0));

    for (let i = 0; i < P.length; i++) {
        x.data[P[i]] = xPermuted.get(i);
    }

    return [R, P, x];
}

function applyQT(matrix, tau, b) {
    const m = matrix.rows;

    for (let i = 0; i < tau.length; i++) {

        // 🔹 1. calcul du dot produit avec ANCIEN b
        let dot = b.get(i);

        for (let k = i + 1; k < m; k++) {
            dot += matrix.get(k, i) * b.get(k);
        }

        dot *= tau[i];

        // 🔹 2. mise à jour (en utilisant dot déjà calculé)
        b.data[i] -= dot;

        for (let k = i + 1; k < m; k++) {
            b.data[k] -= matrix.get(k, i) * dot;
        }
    }

    return b;
}

function applyGivensQT(rotations, b) {

    let y = b.clone();

    for (let rot of rotations) {
        let i = rot.i;
        let j = rot.j;
        let c = rot.c;
        let s = rot.s;

        let yi = y.get(i);
        let yj = y.get(j);

        y.data[i] = c * yi - s * yj;
        y.data[j] = s * yi + c * yj;
    }

    return y;
}

function applyQ(R, tau, b) {
    const m = R.rows;

    for (let i = tau.length - 1; i >= 0; i--) {

        let dot = b.get(i);

        for (let k = i + 1; k < m; k++) {
            dot += R.get(k, i) * b.get(k);
        }

        dot *= tau[i];

        b.data[i] -= dot;

        for (let k = i + 1; k < m; k++) {
            b.data[k] -= R.get(k, i) * dot;
        }
    }

    return b;
}

function orthogonalityTestHouseholder(R, tau) {
    let m = R.rows;

    let x = new Vector(
        Float64Array.from({ length: m }, () => Math.random())
    );

    let Qx = applyQ(R, tau, x.clone());
    let QtQx = applyQT(R, tau, Qx.clone());

    return QtQx.subtract(x).norm();
}


function solver(A, b, fun) {

    let { Q, R } = fun(A);
    const Q_t = Q.transpose();
    const y = Q_t.multiply_vector(b);

    let vy = new Vector(y.data)

    let bb = new Matrix(b.size, 1, b.data)
    let dd = Q.multiply(y)

    const r = bb.subtract(dd);


    return solveFromQR(R, vy, A.rows, A.cols);

}

function backSubstitution(R, y, rank, n) {
    let x = new Array(n).fill(0);

    // 🔹 résoudre uniquement sur les lignes indépendantes
    for (let i = rank - 1; i >= 0; i--) {
        let sum = y.get(i);

        for (let j = i + 1; j < rank; j++) {
            sum -= R.get(i, j) * x[j];
        }

        const rii = R.get(i, i);

        // sécurité numérique
        if (Math.abs(rii) < 1e-12) {
            x[i] = 0;
        } else {
            x[i] = sum / rii;
        }
    }

    // 🔹 variables libres = 0 (solution minimale)
    for (let i = rank; i < n; i++) {
        x[i] = 0;
    }

    return new Vector(x);
}


function solverHouseHolder(matrix, b) {
    // 1️⃣ Factorisation Householder
    let [R, tau] = householder_method(matrix.clone());

    // 2️⃣ Appliquer Q^T sur b
    let y = applyQT(R, tau, b.clone());

    // 5️⃣ Résolution par substitution arrière
    return solveFromQR(R, y, matrix.rows, matrix.cols,log);
}


function solveFromQR(R, y, m, n, eps = 1e-16, log=false) {

    const tol = R.tolerance();
    const rank = R.rank();

    // 🔴 1. Vérifier compatibilité (très important)
    let compatible = true;

    for (let i = rank; i < m; i++) {
        if (Math.abs(y.get(i)) > tol) {
            compatible = false;
            break;
        }
    }

    // 🔥 2. CAS INCOMPATIBLE → moindres carrés
    if (!compatible) {
        if (log) console.log("Système incompatible → solution moindres carrés");

        // prendre les n premières lignes
        let R1 = R.extract(n);
        let y1 = y.extract(n);

        return backSubstitution(R1, y1, rank, n);
    }

    // 🔥 3. CAS PLEIN RANG (rang = n)
    if (rank === n) {
        return backSubstitution(R, y, rank, n);
    }

    // 🔥 4. CAS RANG DÉFICIENT (rang < n)
    if (log) console.log("Système sous-déterminé ou rang déficient → solutions infinies");

    return solveWithFreeVariables(R, y, rank, n);
}

function solveRRQRFromR(R, bHat, rank, n, eps = 1e-16) {

    let x = new Array(n).fill(0);

    // 🔴 back substitution sur le rang seulement
    for (let i = rank - 1; i >= 0; i--) {

        let sum = bHat.get(i);

        for (let j = i + 1; j < rank; j++) {
            sum -= R.get(i, j) * x[j];
        }

        const rii = R.get(i, i);

        if (Math.abs(rii) < eps) {
            x[i] = 0; // sécurité numérique
        } else {
            x[i] = sum / rii;
        }
    }

    // 🔴 variables libres (si sous-déterminé)
    for (let i = rank; i < n; i++) {
        x[i] = 0;
    }

    return new Vector(x);
}

function applyPermutation(P, x) {
    let res = new Array(x.length);

    for (let i = 0; i < P.length; i++) {
        res[P[i]] = x[i];
    }

    return new Vector(res);
}

function solveWithFreeVariables(R, y, rank, n) {

    const tol = R.tolerance();


    let x = new Array(n).fill(0).map(() => ({
        constant: 0,
        coeffs: {}
    }));
    
    // 🔹 variables libres
    for (let j = rank; j < n; j++) {
        x[j].constant = 0;
        x[j].coeffs[`x_${j + 1}`] = 1;
    }
    
    // 🔹 back substitution
    for (let i = rank - 1; i >= 0; i--) {
        
        let constant = y.get(i);
        let coeffs = {};
        
        // 🔥 IMPORTANT : on traite correctement dépendantes + libres
        for (let j = i + 1; j < n; j++) {
            
            let rij = R.get(i, j);
            if (Math.abs(rij) < tol) rij = 0;

            const xj = x[j];

            // constante
            constant -= rij * xj.constant;

            // coefficients libres
            for (let key in xj.coeffs) {
                if (!coeffs[key]) coeffs[key] = 0;
                coeffs[key] -= rij * xj.coeffs[key];
            }
        }

        const diag = R.get(i, i);

        if (Math.abs(diag) < tol) {
            console.log("⚠️ pivot nul inattendu à i =", i);
            x[i] = {
                constant: 0,
                coeffs: { [i + 1]: 1 }
            };
            continue;
        }

        // division finale
        constant /= diag;

        for (let key in coeffs) {
            coeffs[key] /= diag;
        }

        x[i] = { constant, coeffs };
    }

    // 🔹 affichage
    function format(expr) {
        let parts = [];

        if (Math.abs(expr.constant) > tol) {
            parts.push(expr.constant.toFixed(6));
        }

        for (let key in expr.coeffs) {
            let val = expr.coeffs[key];
            if (Math.abs(val) > tol) {
                let sign = val >= 0 ? "+" : "-";
                parts.push(`${sign} ${Math.abs(val).toFixed(6)}*${key}`);
            }
        }

        return parts.join(" ").replace(/^\+ /, "") || "0";
    }

    // console.log("La réponse :");
    // for (let i = 0; i < n; i++) {
    //     console.log(`x_${i + 1} = ${format(x[i])}`);
    // }

    let fx = new Vector(x.map((e) => e.constant));

    return fx; // ⚠️ PAS Vector
}

// Définition des matrices et vecteurs de test
// Chaque élément du tableau est { A: Matrix, b: Vector, description: string }


// Astuces pour savoir quoi faire apres

// | Cas                 | Description                                        | Solution                                                |
// | ------------------- | -------------------------------------------------- | ------------------------------------------------------- |
// | **m = n**, rang = n | Carrée, pleine → déjà couvert                      | Solution unique                                         |
// | **m = n**, rang < n | Carrée, dépendante                                 | Solutions infinies (vecteurs libres)                    |
// | **m > n**, rang = n | Plus d’équations que d’inconnues (surdéterminée)   | Moindres carrés (solution unique de norme minimale)     |
// | **m > n**, rang < n | Surdéterminée, colonnes dépendantes                | Solutions infinies si compatible, sinon pas de solution |
// | **m < n**, rang = m | Sous-déterminée (plus d’inconnues que d’équations) | Solutions infinies, QR réduit                           |
// | **m < n**, rang < m | Sous-déterminée + dépendante                       | Solutions infinies si compatible, sinon pas de solution |


const testCases = [
    // 1️⃣ Cas carrée, rang plein
    {
        description: "Carrée, rang plein (solution unique)",
        A: new Matrix(2, 2, [
            1, 1,
            0, 1
        ]),
        b: new Vector([2, 1])
    },

    // 2️⃣ Cas surdéterminée, rang plein (moindres carrés)
    {
        description: "Surdéterminée, rang plein (m > n, moindres carrés)",
        A: new Matrix(3, 2, [
            1, 0,
            0, 1,
            1, 1
        ]),
        b: new Vector([2, 3, 5])
    },

    // 3️⃣ Cas sous-déterminée, rang plein (solutions infinies)
    {
        description: "Sous-déterminée, rang plein (m < n, solutions infinies)",
        A: new Matrix(2, 3, [
            1, 0, 1,
            0, 1, 1
        ]),
        b: new Vector([2, 2])
    },

    // 4️⃣ Cas rang réduit (colonnes dépendantes)
    {
        description: "Rang réduit (infinie ou pas de solution)",
        A: new Matrix(2, 2, [
            1, 2,
            2, 4
        ]),
        b: new Vector([3, 6])
    },

    // 5️⃣ Cas matrice colonne
    {
        description: "Matrice colonne (solution unique)",
        A: new Matrix(2, 1, [
            3,
            4
        ]),
        b: new Vector([5, 6])
    },

    // 6️⃣ Cas matrice ligne
    {
        description: "Matrice ligne (solutions infinies)",
        A: new Matrix(1, 3, [
            1, 2, 3
        ]),
        b: new Vector([6])
    },

    // 7️⃣ Cas surdéterminée, rang < n
    {
        description: "Surdéterminée, rang < n (m > n, colonnes dépendantes)",
        A: new Matrix(3, 2, [
            1, 2,
            2, 4,
            3, 6
        ]),
        b: new Vector([3, 6, 9])
    },

        // 8️⃣ Exemple carré 4x4 pour test pratique
        {
            description: "Carrée 4x4, rang plein (test pratique)",
            A: new Matrix(4, 4, [
                4, 1, 2, 2,
                2, 3, 1, 1,
                2, 1, 3, 1,
                1, 1, 1, 2
            ]),
            b: new Vector([1, 2, 3, 4])
        },
        {
            description: "Hilbert 3x3 (solution unique, mal conditionné)",
            A: new Matrix(3, 3, [
                1, 1 / 2, 1 / 3,
                1 / 2, 1 / 3, 1 / 4,
                1 / 3, 1 / 4, 1 / 5
            ]),
            b: new Vector([
                11 / 6,
                13 / 12,
                47 / 60
            ])
        },

        {
            description: "Colonnes quasi dépendantes (RRQR gagne)",
            A: new Matrix(4, 3, [
                1, 1, 1,
                1, 1, 1,
                1, 1, 1 + 1e-8,
                1, 1, 1 + 2e-8,
            ]),
            b: new Vector([
                3,
                3,
                3 + 1e-8,
                3 + 2e-8
            ])
        },

        {
            description: "Test critique GS vs RRQR",
            A: new Matrix(5, 4, [1, 0, 0, 1e-8,
                0, 1, 0, 1e-8,
                0, 0, 1, 1e-8,
                1, 1, 0, 2e-8,
                0, 1, 1, 2e-8]),
            b: new Vector([1, 1, 1, 1, 1e-8])
        },
        {
            description: "Grande matrix",
            A: new Matrix(15, 15, [
                10, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
                1, 9, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
                0, 1, 8, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
                0, 0, 1, 7, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
                0, 0, 0, 1, 6, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0,

                0, 0, 0, 0, 1, 5, 1, 0, 0, 0, 0, 0, 0, 0, 0,
                0, 0, 0, 0, 0, 1, 4, 1, 0, 0, 0, 0, 0, 0, 0,
                0, 0, 0, 0, 0, 0, 1, 3, 1, 0, 0, 0, 0, 0, 0,
                0, 0, 0, 0, 0, 0, 0, 1, 2, 1, 0, 0, 0, 0, 0,
                0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 1, 0, 0, 0, 0,

                0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 3, 1, 0, 0, 0,
                0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 4, 1, 0, 0,
                0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 5, 1, 0,
                0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 6, 1,
                0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 7
            ]),
            b: new Vector([
                7.5,
                12.5,
                11.0,
                10.5,
                7.0,

                8.5,
                10.0,
                12.5,
                12.0,
                11.5,

                13.0,
                14.0,
                15.5,
                16.0,
                17.0
            ])
        },

        {
            description: "Grande matrix biz",
            A: new Matrix(15, 15, [
                1.000, 1.000, 1.001, 1.000, 0.999, 1.000, 1.000, 1.002, 1.000, 1.000, 1.000, 1.001, 1.000, 1.000, 0.999,
                1.000, 1.000, 1.001, 1.000, 0.999, 1.000, 1.000, 1.002, 1.000, 1.000, 1.000, 1.001, 1.000, 1.000, 0.999,
                1.000, 1.000, 1.002, 1.000, 0.999, 1.000, 1.000, 1.003, 1.000, 1.000, 1.000, 1.001, 1.000, 1.000, 0.999,
                1.000, 1.000, 1.001, 1.000, 0.999, 1.000, 1.000, 1.002, 1.000, 1.000, 1.000, 1.001, 1.000, 1.000, 0.999,
                1.000, 1.000, 1.000, 1.000, 0.999, 1.000, 1.000, 1.002, 1.000, 1.000, 1.000, 1.001, 1.000, 1.000, 0.999,

                0.999, 1.000, 1.001, 1.000, 1.000, 1.000, 1.000, 1.002, 1.000, 1.000, 1.000, 1.001, 1.000, 1.000, 0.999,
                1.000, 0.999, 1.001, 1.000, 1.000, 1.000, 1.000, 1.002, 1.000, 1.000, 1.000, 1.001, 1.000, 1.000, 0.999,
                1.000, 1.000, 1.001, 0.999, 1.000, 1.000, 1.000, 1.002, 1.000, 1.000, 1.000, 1.001, 1.000, 1.000, 0.999,
                1.000, 1.000, 1.001, 1.000, 0.999, 1.000, 1.000, 1.002, 1.000, 1.000, 1.000, 1.001, 1.000, 1.000, 0.999,
                1.000, 1.000, 1.001, 1.000, 0.999, 1.000, 1.000, 1.002, 1.000, 1.000, 1.000, 1.001, 1.000, 1.000, 0.999,

                1.000, 1.000, 1.001, 1.000, 0.999, 1.000, 1.000, 1.002, 1.000, 1.000, 1.000, 1.001, 1.000, 1.000, 0.999,
                1.000, 1.000, 1.001, 1.000, 0.999, 1.000, 1.000, 1.002, 1.000, 1.000, 1.000, 1.001, 1.000, 1.000, 0.999,
                1.000, 1.000, 1.001, 1.000, 0.999, 1.000, 1.000, 1.002, 1.000, 1.000, 1.000, 1.001, 1.000, 1.000, 0.999,
                1.000, 1.000, 1.001, 1.000, 0.999, 1.000, 1.000, 1.002, 1.000, 1.000, 1.000, 1.001, 1.000, 1.000, 0.999,
                1.000, 1.000, 1.001, 1.000, 0.999, 1.000, 1.000, 1.002, 1.000, 1.000, 1.000, 1.001, 1.000, 1.000, 0.999
            ]),
            b: new Vector([
                3.5, 3.5, 4.0, 3.5, 2.5,
                4.0, 3.5, 4.5, 3.5, 3.5,
                3.0, 4.0, 3.5, 3.5, 2.5
            ])
        },
];


function computeMetrics(A, x, b, options = {}) {

    const {
        Q = null,
        R = null,
        tau = null,
        P = null,                // 🔥 AJOUT RRQR
        isHouseholder = false,
        isRRQR = false,          // 🔥 AJOUT RRQR FLAG
        eps = 1e-16
    } = options;

    let metrics = {};

    // =========================================================
    // 1️⃣ Sécurité
    // =========================================================
    function isNumericVector(v) {
        return v && v.data && v.data.every(val => typeof val === "number");
    }

    if (!isNumericVector(x) || x.size !== A.cols) {
        return {
            error: "N/A",
            relError: "N/A",
            normX: "N/A",
            orthoError: "N/A",
            cond: "N/A",
            sensitivity: "N/A"
        };
    }

    // =========================================================
    // 2️⃣ Résidu ||Ax - b||
    // =========================================================
    let Ax = A.multiply_vector(x);
    let bb = new Matrix(b.size, 1, b.data);
    let r = Ax.subtract(bb);

    let error = r.normFrobenius();
    metrics.error = error;

    // =========================================================
    // 3️⃣ erreur relative
    // =========================================================
    let normB = b.norm();
    metrics.relError = normB > eps ? error / normB : error;

    // =========================================================
    // 4️⃣ norme solution
    // =========================================================
    metrics.normX = x.norm();

    // =========================================================
    // 5️⃣ ORTHOGONALITÉ
    // =========================================================

    if (isHouseholder && R && tau) {

        let m = R.rows;

        let testVec = new Vector(
            Float64Array.from({ length: m }, () => Math.random())
        );

        let Qx = applyQ(R, tau, testVec.clone());
        let QtQx = applyQT(R, tau, Qx.clone());

        metrics.orthoError = QtQx.subtract(testVec).norm();

    } else if (Q) {

        let QtQ = Q.transpose().multiply(Q);
        let I = Matrix.identity(Q.cols);
        metrics.orthoError = QtQ.subtract(I).normFrobenius();

    } else if (isRRQR && R) {

        // 🔥 RRQR : pas de Q → approximation indirecte
        let diag = [];

        for (let i = 0; i < Math.min(R.rows, R.cols); i++) {
            let normCol = 0;
            for (let j = i; j < R.rows; j++) {
                let v = R.get(j, i);
                normCol += v * v;
            }
            diag.push(Math.sqrt(normCol));
        }

        let max = Math.max(...diag);
        let min = Math.min(...diag.filter(v => v > eps));

        metrics.orthoError = min ? (max / min) : Infinity;

    } else {
        metrics.orthoError = "N/A";
    }

    // =========================================================
    // 6️⃣ conditionnement
    // =========================================================
    if (R) {
        console.log("WE ARE GETTING INTO THIS ONE")
        let diag = [];
        for (let i = 0; i < Math.min(R.rows, R.cols); i++) {
            diag.push(Math.abs(R.get(i, i)));
        }
        
        let max = Math.max(...diag);
        let min = Math.min(...diag.filter(v => v > eps));
        
        metrics.cond = min ? max / min : Infinity;
    } else {
        // console.log("WE ARE GETTING INTO THAT ONE")
        metrics.cond = "N/A";
    }

    // =========================================================
    // 7️⃣ SENSIBILITÉ
    // =========================================================
    let noiseLevel = 1e-6;

    let bPerturbed = new Vector(
        b.data.map(v => v + noiseLevel * (Math.random() - 0.5))
    );

    try {
        let x2 = null;

        // Householder
        if (isHouseholder && R && tau) {
            let y2 = applyQT(R, tau, bPerturbed.clone());
            x2 = solveFromQR(R, y2, A.rows, A.cols);
        }

        // RRQR
        else if (isRRQR && P) {

            // ⚠️ bPerturbed DOIT être Qᵀ b (attention à ton pipeline)
            let bHat = bPerturbed;

            let rank = R.rank ? R.rank() : Math.min(R.rows, R.cols);
            let n = A.cols;

            let xPerm = solveRRQRFromR(R, bHat, rank, n);

            x2 = applyPermutation(P, xPerm);
        }

        if (x2 && isNumericVector(x2)) {
            metrics.sensitivity = x.subtract(x2).norm();
        } else {
            metrics.sensitivity = "N/A";
        }

    } catch {
        metrics.sensitivity = "N/A";
    }

    return metrics;
}

function benchmarkSolver(testCases) {
    console.log("=== BENCHMARK DES SOLVEURS ===");

    const solvers = [
        { name: "Gram-Schmidt classique", fn: solver, method: classic_gram_schmidt },
        { name: "Gram-Schmidt modifié", fn: solver, method: modified_gram_schmidt },
        { name: "Householder", fn: solverHouseHolder, method: null, householder: true, rrqr: false },
        { name: "RevealRank HouseHolder", fn: solverRRQRHouseHolder, method: null, rrqr: true, householder: false },
        { name: "RevealRank Givens", fn: solverRRQRGivens, method: null, rrqr: true, householder: false },
    ];

    testCases.forEach((tc, idx) => {
        console.log(`\nTest Case ${idx + 1}: ${tc.description}`);
        console.log("Matrix A:");
        tc.A.print();
        console.log("Vector b:");
        tc.b.print();
        console.log("--------------------------------------");

        solvers.forEach(s => {
            let start = performance.now();
            let x;
            let R = null;
            let tau = null;
            let Q = null;
            let P = null;

            // try {
            if (s.householder === true && s.rrqr === false) {
                let result = householder_method(tc.A.clone());
                R = result[0];
                tau = result[1];

                console.log(`Rank: ${R.rank()}`);

                let y = applyQT(R, tau, tc.b.clone());
                x = solveFromQR(R, y, tc.A.rows, tc.A.cols);

            }

            else if (s.householder === false && s.rrqr === true) {
                [R, P, x] = s.fn(tc.A.clone(), tc.b.clone());
            }


            else {
                let result = s.method(tc.A.clone());
                Q = result.Q;
                R = result.R;

                console.log(`Rank: ${R.rank()}`);
                x = s.fn(tc.A.clone(), tc.b.clone(), s.method);
            }

            // } catch (e) {
            //     console.log(`${s.name} - ERROR: ${e.message}`);
            //     return;
            // }

            let end = performance.now();
            let time = end - start;

            // ===============================
            // 🔥 METRICS (nouveau bloc propre)
            // ===============================

            let metrics = computeMetrics(tc.A, x, tc.b, {
                Q,
                R,
                tau,
                P,
                isHouseholder: s.householder,
                isRRQR: s.rrqr
            });

            // // ===============================
            // // 🔹 Affichage
            // // ===============================

            console.log(`Méthode : ${s.name}`);
            console.log(`Solution:`);
            x.print()

            console.log(`  ||Ax - b|| = ${metrics.error === "N/A" ? "N/A" : metrics.error.toFixed(6)}`);
            console.log(`  Erreur relative = ${metrics.relError === "N/A" ? "N/A" : metrics.relError.toExponential(2)}`);
            console.log(`  ||x|| = ${metrics.normX === "N/A" ? "N/A" : metrics.normX.toFixed(6)}`);
            console.log(`  Orthogonalité = ${metrics.orthoError === "N/A" ? "N/A" : metrics.orthoError.toExponential(2)}`);
            console.log(`  Conditionnement ≈ ${metrics.cond === "N/A" ? "N/A" : metrics.cond.toExponential(2)}`);
            console.log(`  Sensibilité = ${metrics.sensitivity === "N/A" ? "N/A" : metrics.sensitivity.toExponential(2)}`);
            console.log(`  Temps (ms) = ${time.toFixed(3)}`);

            console.log("--------------------------------------");
        });
    });
}

// ⚡ Exemple d'utilisation
// benchmarkSolver(testCases);

// generateAllCharts(results);

export {
    Vector,
    Matrix,
    solver,
    solverHouseHolder,
    classic_gram_schmidt,
    modified_gram_schmidt,
    householder_method,
    applyQ,
    applyQT,
    solveFromQR,
    solverRRQRGivens,
    solverGivens,
    solverRRQRHouseHolder,
    solveRRQRFromR
};