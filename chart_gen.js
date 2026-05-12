import { createCanvas } from 'canvas';
import Chart from 'chart.js/auto';
import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Créer le dossier pour les graphiques
const CHARTS_DIR = path.join(__dirname, 'benchmark_charts');
await fs.ensureDir(CHARTS_DIR);

/**
 * Génère un graphique à barres comparatif
 */
async function generateBarChart(results, title, filename) {
    const width = 1200;
    const height = 800;
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');

    // Préparer les données
    const methods = results.map(r => r.name);
    const times = results.map(r => r.time);
    const residuals = results.map(r => Math.log10(r.residual));
    const stabilities = results.map(r => Math.log10(r.stability));

    // Définir les couleurs
    const colors = [
        'rgba(255, 99, 132, 0.7)',
        'rgba(54, 162, 235, 0.7)',
        'rgba(255, 206, 86, 0.7)',
        'rgba(75, 192, 192, 0.7)',
        'rgba(153, 102, 255, 0.7)',
        'rgba(255, 159, 64, 0.7)'
    ];

    new Chart(ctx, {
        type: 'bar',
        data: {
            labels: methods,
            font: { size: 20 },
            datasets: [
                {
                    label: 'Время выполнения(ms)',
                    data: times,
                    backgroundColor: colors[0],
                    borderColor: colors[0].replace('0.7', '1'),
                    borderWidth: 1,
                    yAxisID: 'y',
                    font: { size: 25 }
                },
                {
                    label: 'Невязка (log10)',
                    data: residuals,
                    backgroundColor: colors[1],
                    borderColor: colors[1].replace('0.7', '1'),
                    borderWidth: 1,
                    yAxisID: 'y1',
                    font: { size: 25 }
                },
                {
                    label: 'Стабильность (log10)',
                    data: stabilities,
                    type: 'line',
                    backgroundColor: 'transparent',
                    borderColor: colors[4],
                    borderWidth: 3,
                    pointBackgroundColor: colors[4],
                    pointBorderColor: 'white',
                    pointRadius: 6,
                    pointHoverRadius: 8,
                    fill: false,
                    yAxisID: 'y2',
                    font: { size: 25 }
                }
            ]
        },
        options: {
            responsive: false,
            maintainAspectRatio: true,
            plugins: {
                // title: {
                //     display: true,
                //     text: title,
                //     font: { size: 25, weight: 'bold' },
                //     padding: 20
                // },
                subtitle: {
                    display: true,
                    text: 'Сравнение методов решения СЛАУ',
                    font: { size: 25 }
                },
                tooltip: {
                    callbacks: {
                        label: function (context) {
                            let label = context.dataset.label || '';
                            let value = context.raw;
                            if (context.dataset.label.includes('Log10')) {
                                return `${label}: ${value.toFixed(2)} (réel: ${Math.pow(10, value).toExponential(2)})`;
                            }
                            return `${label}: ${value.toFixed(2)}`;
                        }
                    }
                },
                legend: {
                    position: 'top',
                    labels: { font: { size: 16 } }
                }
            },
            scales: {
                y: {
                    title: { display: true, text: 'Время', font: { weight: 'bold', size: 20 } },
                    type: 'logarithmic',
                    position: 'left',
                    ticks: {
                        font: { size: 20 }
                    },
                    grid: { drawOnChartArea: true }
                },
                y1: {
                    title: { display: true, text: 'Невзяка', font: { weight: 'bold', size: 20 } },
                    position: 'right',
                    grid: { drawOnChartArea: false },
                    min: Math.min(...residuals) - 1,
                    max: Math.max(...residuals) + 1,
                    ticks: {
                        font: { size: 20 }
                    }
                },
                y2: {
                    title: { display: true, text: 'Стабильность', font: { weight: 'bold', size: 20 } },
                    position: 'right',
                    grid: { drawOnChartArea: false },
                    min: Math.min(...stabilities) - 1,
                    max: Math.max(...stabilities) + 1,
                    ticks: {
                        font: { size: 20 }
                    },
                    offset: true

                },
                x: {
                    title: { display: true, text: 'Методы', font: { weight: 'bold', size: 25 } },
                    ticks: {
                        autoSkip: false,
                        rotation: -45,
                        font: { size: 20 }
                    }
                }
            }
        }
    });

    // Sauvegarder le graphique
    const buffer = canvas.toBuffer('image/png');
    const filepath = path.join(CHARTS_DIR, filename);
    await fs.writeFile(filepath, buffer);
    console.log(`✅ Graphique sauvegardé: ${filepath}`);
    return filepath;
}

/**
 * Génère un heatmap des performances
 */
async function generateHeatmap(allResults, filename) {
    const width = 1000;
    const height = 800;
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');

    const methods = allResults.Square.map(r => r.name);
    const testTypes = Object.keys(allResults);

    // Préparer la matrice des temps
    const timeMatrix = testTypes.map(test =>
        allResults[test].map(r => Math.log10(r.time + 1))
    );

    // Trouver les min/max pour la couleur
    const allTimes = timeMatrix.flat();
    const minTime = Math.min(...allTimes);
    const maxTime = Math.max(...allTimes);

    // Dessiner le heatmap manuellement (car Chart.js ne supporte pas nativement)
    const cellWidth = width / (methods.length + 2);
    const cellHeight = height / (testTypes.length + 2);
    const startX = cellWidth * 1.5;
    const startY = cellHeight * 1.5;

    // Dessiner l'arrière-plan
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, width, height);

    // Dessiner les titres
    ctx.font = 'bold 16px Arial';
    ctx.fillStyle = 'black';
    ctx.fillText('Heatmap des performances (Log10 temps)', width / 2 - 150, 40);

    ctx.font = 'bold 12px Arial';
    // En-têtes des colonnes (méthodes)
    for (let i = 0; i < methods.length; i++) {
        ctx.save();
        ctx.translate(startX + i * cellWidth + cellWidth / 2, startY - 10);
        ctx.rotate(-Math.PI / 4);
        ctx.fillStyle = '#333';
        ctx.fillText(methods[i].substring(0, 20), 0, 0);
        ctx.restore();
    }

    // En-têtes des lignes (types de tests)
    for (let j = 0; j < testTypes.length; j++) {
        ctx.fillStyle = '#333';
        ctx.fillText(testTypes[j], startX - 80, startY + j * cellHeight + cellHeight / 2);
    }

    // Dessiner les cellules
    for (let j = 0; j < testTypes.length; j++) {
        for (let i = 0; i < methods.length; i++) {
            const value = timeMatrix[j][i];
            // Normaliser la couleur (rouge = lent, vert = rapide)
            const normalized = (value - minTime) / (maxTime - minTime);
            const red = Math.round(255 * normalized);
            const green = Math.round(255 * (1 - normalized));
            const blue = 100;

            ctx.fillStyle = `rgb(${red}, ${green}, ${blue})`;
            ctx.fillRect(
                startX + i * cellWidth,
                startY + j * cellHeight,
                cellWidth - 2,
                cellHeight - 2
            );

            // Ajouter la valeur
            ctx.fillStyle = normalized > 0.5 ? 'white' : 'black';
            ctx.font = '10px Arial';
            ctx.fillText(
                value.toFixed(1),
                startX + i * cellWidth + cellWidth / 2 - 15,
                startY + j * cellHeight + cellHeight / 2 + 3
            );
        }
    }

    const buffer = canvas.toBuffer('image/png');
    const filepath = path.join(CHARTS_DIR, filename);
    await fs.writeFile(filepath, buffer);
    console.log(`✅ Heatmap sauvegardé: ${filepath}`);
    return filepath;
}

/**
 * Génère un graphique radar pour la comparaison globale
 */
async function generateRadarChart(allResults, filename) {
    const width = 1000;
    const height = 1000;
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');

    const methods = allResults.Square.map(r => r.name);

    // Calculer les scores normalisés pour chaque méthode
    const scores = methods.map((_, idx) => {
        let totalScore = 0;
        let count = 0;

        for (const test of Object.values(allResults)) {
            if (test[idx] && test[idx].success) {
                // Normaliser chaque métrique (meilleur = 100)
                const timeScore = Math.max(0, 100 * (1 - Math.log10(test[idx].time + 1) / 5));
                const residualScore = Math.max(0, 100 * (1 - Math.abs(Math.log10(test[idx].residual)) / 10));
                const stabilityScore = Math.max(0, 100 * (1 - Math.log10(test[idx].stability) / 6));

                totalScore += (timeScore + residualScore + stabilityScore) / 3;
                count++;
            }
        }

        return totalScore / count;
    });

    new Chart(ctx, {
        type: 'radar',
        data: {
            labels: methods,
            datasets: [{
                label: 'Score de performance global (%)',
                data: scores,
                backgroundColor: 'rgba(54, 162, 235, 0.2)',
                borderColor: 'rgba(54, 162, 235, 1)',
                borderWidth: 2,
                pointBackgroundColor: 'rgba(54, 162, 235, 1)',
                pointBorderColor: '#fff',
                pointHoverBackgroundColor: '#fff',
                pointHoverBorderColor: 'rgba(54, 162, 235, 1)'
            }]
        },
        options: {
            responsive: false,
            maintainAspectRatio: true,
            plugins: {
                title: {
                    display: true,
                    text: 'Comparaison globale des méthodes',
                    font: { size: 18, weight: 'bold' }
                },
                tooltip: {
                    callbacks: {
                        label: function (context) {
                            return `${context.label}: ${context.raw.toFixed(1)}/100`;
                        }
                    }
                }
            },
            scales: {
                r: {
                    beginAtZero: true,
                    max: 100,
                    ticks: { stepSize: 20 },
                    title: { display: true, text: 'Score (%)' }
                }
            }
        }
    });

    const buffer = canvas.toBuffer('image/png');
    const filepath = path.join(CHARTS_DIR, filename);
    await fs.writeFile(filepath, buffer);
    console.log(`✅ Graphique radar sauvegardé: ${filepath}`);
    return filepath;
}

/**
 * Génère un rapport HTML complet
 */
async function generateHTMLReport(allResults, chartFiles) {
    const html = `<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Benchmark RRQR - Rapport complet</title>
    <style>
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            margin: 0;
            padding: 20px;
        }
        .container {
            max-width: 1400px;
            margin: 0 auto;
            background: white;
            border-radius: 15px;
            box-shadow: 0 20px 60px rgba(0,0,0,0.3);
            overflow: hidden;
        }
        .header {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 30px;
            text-align: center;
        }
        .header h1 {
            margin: 0;
            font-size: 2.5em;
        }
        .header p {
            margin: 10px 0 0;
            opacity: 0.9;
        }
        .charts-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(600px, 1fr));
            gap: 30px;
            padding: 30px;
        }
        .chart-card {
            background: #f8f9fa;
            border-radius: 10px;
            overflow: hidden;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            transition: transform 0.3s;
        }
        .chart-card:hover {
            transform: translateY(-5px);
        }
        .chart-card img {
            width: 100%;
            height: auto;
            display: block;
        }
        .chart-title {
            background: white;
            padding: 15px;
            font-weight: bold;
            text-align: center;
            border-bottom: 3px solid #667eea;
        }
        .summary {
            background: #f0f4ff;
            padding: 20px;
            margin: 20px;
            border-radius: 10px;
            border-left: 5px solid #667eea;
        }
        .summary h3 {
            margin-top: 0;
            color: #667eea;
        }
        .footer {
            background: #333;
            color: white;
            text-align: center;
            padding: 20px;
            font-size: 0.9em;
        }
        @media (max-width: 768px) {
            .charts-grid {
                grid-template-columns: 1fr;
            }
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>📊 Benchmark des méthodes de résolution</h1>
            <p>Comparaison RRQR vs méthodes classiques</p>
            <p><small>Généré le ${new Date().toLocaleString()}</small></p>
        </div>
        
        <div class="summary">
            <h3>🎯 Résumé des performances</h3>
            <p>Ce benchmark évalue 6 méthodes différentes sur 6 types de systèmes linéaires :</p>
            <ul>
                <li><strong>RRQR (HouseHolder)</strong> et <strong>RRQR (Givens)</strong> - Vos méthodes personnalisées</li>
                <li><strong>Gauss (numeric.js)</strong> - Élimination de Gauss avec pivotement</li>
                <li><strong>LU (math.js)</strong> - Décomposition LU</li>
                <li><strong>Éq. normales</strong> - Équations normales (matrice AᵀA)</li>
                <li><strong>Moindres carrés</strong> - Pseudo-inverse</li>
            </ul>
            <p>Les métriques mesurées sont : temps d'exécution, résidu, stabilité numérique et erreur relative.</p>
        </div>
        
        <div class="charts-grid">
            ${chartFiles.map(file => `
                <div class="chart-card">
                    <div class="chart-title">${file.title}</div>
                    <img src="${file.path}" alt="${file.title}">
                </div>
            `).join('')}
        </div>
        
        <div class="footer">
            <p>Benchmark généré automatiquement par RRQR Benchmark Suite</p>
            <p>Les graphiques sont sauvegardés dans le dossier <code>benchmark_charts/</code></p>
        </div>
    </div>
</body>
</html>`;

    const filepath = path.join(CHARTS_DIR, 'report.html');
    await fs.writeFile(filepath, html);
    console.log(`✅ Rapport HTML généré: ${filepath}`);
    return filepath;
}

// Fonction principale pour générer tous les graphiques
export async function generateAllCharts(allResults) {
    console.log('\n📈 Génération des graphiques...\n');

    const chartFiles = [];

    // 1. Générer un graphique pour chaque type de système
    for (const [systemName, results] of Object.entries(allResults)) {
        const filename = `bar_chart_${systemName}.png`;
        const title = `Performance - ${systemName}`;
        await generateBarChart(results, title, filename);
        chartFiles.push({ title: systemName, path: filename });
    }

    // 2. Générer le heatmap global
    await generateHeatmap(allResults, 'heatmap_global.png');
    chartFiles.push({ title: 'Heatmap global des temps', path: 'heatmap_global.png' });

    // 3. Générer le graphique radar
    await generateRadarChart(allResults, 'radar_chart.png');
    chartFiles.push({ title: 'Score global des méthodes', path: 'radar_chart.png' });

    // 4. Générer le rapport HTML
    const reportPath = await generateHTMLReport(allResults, chartFiles);

    console.log('\n✨ Tous les graphiques ont été générés avec succès !');
    console.log(`📁 Dossier: ${CHARTS_DIR}`);
    console.log(`🌐 Ouvrez ${reportPath} dans votre navigateur\n`);

    return chartFiles;
}