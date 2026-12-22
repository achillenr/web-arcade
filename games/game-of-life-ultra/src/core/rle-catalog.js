/**
 * RLE Parser & Pattern Library
 * Includes classic life patterns and parser/encoder for the standard RLE format.
 */

export const PATTERN_CATALOG = [
  // --- Vaisseaux (Spaceships) ---
  {
    id: 'glider',
    name: 'Glider (Planeur)',
    category: 'spaceships',
    author: 'Richard K. Guy (1970)',
    description: 'Le plus petit et plus célèbre vaisseau. Se déplace en diagonale.',
    matrix: [
      [0, 1, 0],
      [0, 0, 1],
      [1, 1, 1]
    ]
  },
  {
    id: 'lwss',
    name: 'LWSS (Lightweight Spaceship)',
    category: 'spaceships',
    author: 'John Conway (1970)',
    description: 'Vaisseau orthogonal léger voyageant à vitesse c/2.',
    matrix: [
      [0, 1, 0, 0, 1],
      [1, 0, 0, 0, 0],
      [1, 0, 0, 0, 1],
      [1, 1, 1, 1, 0]
    ]
  },
  {
    id: 'mwss',
    name: 'MWSS (Middleweight Spaceship)',
    category: 'spaceships',
    author: 'John Conway (1970)',
    description: 'Vaisseau orthogonal de taille moyenne.',
    matrix: [
      [0, 0, 1, 0, 0, 0],
      [1, 0, 0, 0, 1, 0],
      [0, 0, 0, 0, 0, 1],
      [1, 0, 0, 0, 0, 1],
      [0, 1, 1, 1, 1, 1]
    ]
  },
  {
    id: 'hwss',
    name: 'HWSS (Heavyweight Spaceship)',
    category: 'spaceships',
    author: 'John Conway (1970)',
    description: 'Grand vaisseau orthogonal puissant.',
    matrix: [
      [0, 0, 0, 1, 1, 0, 0],
      [0, 1, 0, 0, 0, 0, 1],
      [1, 0, 0, 0, 0, 0, 0],
      [1, 0, 0, 0, 0, 0, 1],
      [1, 1, 1, 1, 1, 1, 0]
    ]
  },

  // --- Canons (Guns) ---
  {
    id: 'gosper_gun',
    name: 'Canon de Gosper (Gosper Glider Gun)',
    category: 'guns',
    author: 'Bill Gosper (1970)',
    description: 'Premier canon découvert créant des planeurs à l\'infini toutes les 30 générations.',
    matrix: [
      [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0],
      [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,1,0,0,0,0,0,0,0,0,0,0,0],
      [0,0,0,0,0,0,0,0,0,0,0,0,1,1,0,0,0,0,0,0,1,1,0,0,0,0,0,0,0,0,0,0,0,0,1,1],
      [0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,1,0,0,0,0,1,1,0,0,0,0,0,0,0,0,0,0,0,0,1,1],
      [1,1,0,0,0,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
      [1,1,0,0,0,0,0,0,0,0,1,0,0,0,1,0,1,1,0,0,0,0,1,0,1,0,0,0,0,0,0,0,0,0,0,0],
      [0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0],
      [0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
      [0,0,0,0,0,0,0,0,0,0,0,0,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
    ]
  },
  {
    id: 'simkin_gun',
    name: 'Canon de Simkin',
    category: 'guns',
    author: 'Michael Simkin (2015)',
    description: 'Canon à planeurs plus compact que celui de Gosper.',
    matrix: [
      [1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
      [1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
      [0,0,0,0,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
      [0,0,0,0,1,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
      [0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
      [0,0,0,0,0,0,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
      [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,0,0,0,0,0,0,0,0,0,0,0],
      [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,1,0,0,0,0,0,0,0,0,0,0],
      [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,1,0,0,0,0,0,0,0,1,1],
      [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,1,0,0,0,0,0,0,0,1,1],
      [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,1,0,0,0,0,0,0,0,0,0,0],
      [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,0,0,0,0,0,0,0,0,0,0,0]
    ]
  },

  // --- Oscillateurs (Oscillators) ---
  {
    id: 'pulsar',
    name: 'Pulsar',
    category: 'oscillators',
    author: 'John Conway (1970)',
    description: 'Grand oscillateur majestueux de période 3.',
    matrix: [
      [0,0,1,1,1,0,0,0,1,1,1,0,0],
      [0,0,0,0,0,0,0,0,0,0,0,0,0],
      [1,0,0,0,0,1,0,1,0,0,0,0,1],
      [1,0,0,0,0,1,0,1,0,0,0,0,1],
      [1,0,0,0,0,1,0,1,0,0,0,0,1],
      [0,0,1,1,1,0,0,0,1,1,1,0,0],
      [0,0,0,0,0,0,0,0,0,0,0,0,0],
      [0,0,1,1,1,0,0,0,1,1,1,0,0],
      [1,0,0,0,0,1,0,1,0,0,0,0,1],
      [1,0,0,0,0,1,0,1,0,0,0,0,1],
      [1,0,0,0,0,1,0,1,0,0,0,0,1],
      [0,0,0,0,0,0,0,0,0,0,0,0,0],
      [0,0,1,1,1,0,0,0,1,1,1,0,0]
    ]
  },
  {
    id: 'pentadecathlon',
    name: 'Pentadécathlon',
    category: 'oscillators',
    author: 'John Conway (1970)',
    description: 'Oscillateur de période 15 qui peut réfléchir les planeurs.',
    matrix: [
      [1,1,1,1,1,1,1,1,1,1]
    ]
  },
  {
    id: 'kok_galaxy',
    name: 'Galaxie de Kok (Kok\'s Galaxy)',
    category: 'oscillators',
    author: 'Jan Kok (1971)',
    description: 'Splendide oscillateur rotatif de période 8.',
    matrix: [
      [1,1,1,1,1,1,0,1,1],
      [1,1,1,1,1,1,0,1,1],
      [0,0,0,0,0,0,0,1,1],
      [1,1,0,0,0,0,0,1,1],
      [1,1,0,0,0,0,0,1,1],
      [1,1,0,0,0,0,0,1,1],
      [1,1,0,0,0,0,0,0,0],
      [1,1,0,1,1,1,1,1,1],
      [1,1,0,1,1,1,1,1,1]
    ]
  },

  // --- Méthuselahs (Long-lived chaotic seeds) ---
  {
    id: 'acorn',
    name: 'Le Gland (Acorn)',
    category: 'methuselahs',
    author: 'Charles Corderman (1971)',
    description: '7 cellules seulement qui explosent pour vivre pendant 5206 générations et générer 13 planeurs.',
    matrix: [
      [0, 1, 0, 0, 0, 0, 0],
      [0, 0, 0, 1, 0, 0, 0],
      [1, 1, 0, 0, 1, 1, 1]
    ]
  },
  {
    id: 'r_pentomino',
    name: 'R-Pentamino',
    category: 'methuselahs',
    author: 'John Conway (1970)',
    description: '5 cellules qui évoluent pendant 1103 étapes dans un feu d\'artifice chaotique.',
    matrix: [
      [0, 1, 1],
      [1, 1, 0],
      [0, 1, 0]
    ]
  },
  {
    id: 'diehard',
    name: 'Diehard',
    category: 'methuselahs',
    author: 'Dean Hickerson',
    description: 'Ce motif de 7 cellules disparaît entièrement après exactement 130 générations.',
    matrix: [
      [0, 0, 0, 0, 0, 0, 1, 0],
      [1, 1, 0, 0, 0, 0, 0, 0],
      [0, 1, 0, 0, 0, 1, 1, 1]
    ]
  }
];

/**
 * Parser for RLE (Run Length Encoded) string
 */
export function parseRLE(rleString) {
  const lines = rleString.split('\n');
  let cleanData = '';
  let rule = 'B3/S23';
  let width = 0;
  let height = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      // Comment line, ignore
      continue;
    }
    if (trimmed.startsWith('x') || trimmed.startsWith('X')) {
      // Header line: x = 3, y = 3, rule = B3/S23
      const parts = trimmed.split(',');
      for (const p of parts) {
        const [k, v] = p.split('=').map(s => s.trim());
        if (k.toLowerCase() === 'x') width = parseInt(v, 10);
        if (k.toLowerCase() === 'y') height = parseInt(v, 10);
        if (k.toLowerCase() === 'rule') rule = v;
      }
      continue;
    }
    // Data line
    cleanData += trimmed;
  }

  // Parse runs
  const rows = [];
  let currentRow = [];
  let runCount = '';

  for (let i = 0; i < cleanData.length; i++) {
    const ch = cleanData[i];
    if (ch >= '0' && ch <= '9') {
      runCount += ch;
    } else if (ch === 'b' || ch === '.') {
      // Dead cell
      const count = runCount ? parseInt(runCount, 10) : 1;
      for (let c = 0; c < count; c++) currentRow.push(0);
      runCount = '';
    } else if (ch === 'o' || ch === 'A') {
      // Alive cell
      const count = runCount ? parseInt(runCount, 10) : 1;
      for (let c = 0; c < count; c++) currentRow.push(1);
      runCount = '';
    } else if (ch === '$') {
      // End of line
      const count = runCount ? parseInt(runCount, 10) : 1;
      rows.push(currentRow);
      for (let c = 1; c < count; c++) rows.push([]); // empty lines
      currentRow = [];
      runCount = '';
    } else if (ch === '!') {
      // End of pattern
      break;
    }
  }
  if (currentRow.length > 0) {
    rows.push(currentRow);
  }

  // Normalize row lengths
  let maxW = width || 0;
  for (const r of rows) {
    if (r.length > maxW) maxW = r.length;
  }
  const matrix = rows.map(r => {
    while (r.length < maxW) r.push(0);
    return r;
  });

  return {
    matrix,
    width: maxW,
    height: matrix.length,
    rule
  };
}

/**
 * Encode a 2D matrix into standard RLE string
 */
export function encodeRLE(matrix, rule = 'B3/S23') {
  const h = matrix.length;
  const w = matrix[0]?.length || 0;
  let out = `#N Exported Pattern\n#O Game of Life Ultra\nx = ${w}, y = ${h}, rule = ${rule}\n`;

  let currentTag = null;
  let count = 0;
  let lineBuffer = '';

  const flush = () => {
    if (count > 0 && currentTag) {
      lineBuffer += (count > 1 ? count : '') + currentTag;
      count = 0;
    }
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tag = matrix[y][x] === 1 ? 'o' : 'b';
      if (tag === currentTag) {
        count++;
      } else {
        flush();
        currentTag = tag;
        count = 1;
      }
    }
    flush();
    currentTag = '$';
    count = 1;
  }
  flush();
  lineBuffer += '!';

  // Format with 70 chars max per line
  for (let i = 0; i < lineBuffer.length; i += 70) {
    out += lineBuffer.slice(i, i + 70) + '\n';
  }

  return out;
}
