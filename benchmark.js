function benchmarkSolver(testCases) {
    console.log("=== BENCHMARK DES SOLVEURS ===");

    const solvers = [
        { name: "Gram-Schmidt classique", fn: solver, method: classic_gram_schmidt },
        { name: "Gram-Schmidt modifié", fn: solver, method: modified_gram_schmidt },
        { name: "Householder", fn: solverHouseHolder, method: null },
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
            try {
                x = s.fn(tc.A.clone(), tc.b.clone(), s.method);
            } catch(e) {
                console.log(`${s.name} - ERROR: ${e.message}`);
                return;
            }
            let end = performance.now();

            // 1️⃣ Erreur ||Ax - b||
            let Ax = tc.A.multiply_vector(x);
            let r = Ax.subtract(tc.b);
            let error = r.norm();

            // 2️⃣ Norme de la solution
            let normX = x.norm();

            // 3️⃣ Orthogonalité de Q si applicable
            let orthoError = "N/A";
            if (s.method) {
                let { Q } = s.method(tc.A.clone());
                let QtQ = Q.transpose().multiply(Q);
                let I = Matrix.identity(Q.cols);
                let diff = QtQ.subtract(I);
                orthoError = diff.norm();
            }

            // 4️⃣ Temps
            let time = end - start;

            // 🔹 Affichage
            console.log(`Méthode : ${s.name}`);
            console.log(`  ||Ax - b|| = ${error.toFixed(6)}`);
            console.log(`  ||x|| = ${normX.toFixed(6)}`);
            console.log(`  Orthogonalité ||QᵀQ - I|| = ${orthoError === "N/A" ? "N/A" : orthoError.toFixed(6)}`);
            console.log(`  Temps (ms) = ${time.toFixed(3)}`);
            console.log("--------------------------------------");
        });
    });
}

// ⚡ Exemple d'utilisation
benchmarkSolver(testCases);