/**
 * Script de build pour générer un bundle autonome (sans import ES module)
 * permettant d'ouvrir index.html directement en double-clic (protocole file://)
 * sans aucune restriction CORS de navigateur.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const engineCode = fs.readFileSync(path.join(__dirname, 'src/engine.js'), 'utf-8')
  .replace(/export\s+const\s+GameStatus/g, 'const GameStatus')
  .replace(/export\s+class\s+MinesweeperEngine/g, 'class MinesweeperEngine');

const confettiCode = fs.readFileSync(path.join(__dirname, 'src/confetti.js'), 'utf-8')
  .replace(/export\s+class\s+ConfettiManager/g, 'class ConfettiManager');

const solverCode = fs.readFileSync(path.join(__dirname, 'src/solver.js'), 'utf-8')
  .replace(/export\s+const\s+SolverPhase/g, 'const SolverPhase')
  .replace(/export\s+class\s+MinesweeperSolver/g, 'class MinesweeperSolver');

const solverViewCode = fs.readFileSync(path.join(__dirname, 'src/solver-view.js'), 'utf-8')
  .replace(/import\s+{[^}]+}\s+from\s+['"][^'"]+['"];?/g, '')
  .replace(/export\s+class\s+SolverView/g, 'class SolverView');

const appCode = fs.readFileSync(path.join(__dirname, 'src/app.js'), 'utf-8')
  .replace(/import\s+{[^}]+}\s+from\s+['"][^'"]+['"];?/g, '');

const bundle = `(() => {
// --- ENGINE ---
${engineCode}

// --- CONFETTI ---
${confettiCode}

// --- SOLVER ---
${solverCode}

// --- SOLVER VIEW ---
${solverViewCode}

// --- APP CONTROLLER ---
${appCode}
})();
`;

fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist/app.bundle.js'), bundle, 'utf-8');
console.log('✅ dist/app.bundle.js généré avec succès avec le Solveur Visuel !');
