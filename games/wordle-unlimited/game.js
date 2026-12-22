// game.js - Logique complète du jeu Wordle Illimité

class WordleGame {
    constructor() {
        this.WORD_LENGTH = 5;
        this.MAX_ATTEMPTS = 6;

        // Préférences & État
        this.lang = localStorage.getItem('wordle_lang') || 'fr';
        this.keyboardLayout = localStorage.getItem('wordle_layout') || (this.lang === 'fr' ? 'AZERTY' : 'QWERTY');
        this.hardMode = localStorage.getItem('wordle_hard_mode') === 'true';
        this.isAnimating = false;

        // État de la partie
        this.secretWord = '';
        this.currentRow = 0;
        this.currentCol = 0;
        this.grid = Array(this.MAX_ATTEMPTS).fill(null).map(() => Array(this.WORD_LENGTH).fill(''));
        this.evaluations = Array(this.MAX_ATTEMPTS).fill(null).map(() => Array(this.WORD_LENGTH).fill(''));
        this.keyboardStatus = {};
        this.gameStatus = 'IN_PROGRESS'; // 'IN_PROGRESS', 'WON', 'LOST'
        this.startTime = Date.now();

        // Statistiques
        this.stats = this.loadStats();

        // Éléments DOM
        this.boardEl = document.getElementById('board');
        this.keyboardEl = document.getElementById('keyboard');
        this.toastContainer = document.getElementById('toast-container');

        this.initTheme();
        this.bindEvents();
        this.renderKeyboard();
        this.startNewGame(false); // charger partie existante ou nouvelle
    }

    // Gestion des Thèmes & Contraste
    initTheme() {
        const savedTheme = localStorage.getItem('wordle_theme') || 'dark';
        document.documentElement.setAttribute('data-theme', savedTheme);
        const themeToggle = document.getElementById('theme-toggle');
        if (themeToggle) themeToggle.checked = savedTheme === 'dark';

        const savedContrast = localStorage.getItem('wordle_contrast') === 'high';
        if (savedContrast) {
            document.documentElement.setAttribute('data-contrast', 'high');
        }
        const contrastToggle = document.getElementById('contrast-toggle');
        if (contrastToggle) contrastToggle.checked = savedContrast;

        const soundToggle = document.getElementById('sound-toggle');
        if (soundToggle) soundToggle.checked = !window.soundManager.isMuted();

        const hardToggle = document.getElementById('hard-mode-toggle');
        if (hardToggle) hardToggle.checked = this.hardMode;

        const layoutSelect = document.getElementById('layout-select');
        if (layoutSelect) layoutSelect.value = this.keyboardLayout;

        const langBtn = document.getElementById('lang-btn');
        if (langBtn) langBtn.textContent = this.lang.toUpperCase();
    }

    // Normalisation des caractères accentués (Français)
    normalizeChar(char) {
        if (!char) return '';
        const norm = char.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
        return /^[A-Z]$/.test(norm) ? norm : '';
    }

    // Statistiques LocalStorage
    loadStats() {
        const defaultStats = {
            played: 0,
            wins: 0,
            currentStreak: 0,
            maxStreak: 0,
            guesses: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, fail: 0 }
        };
        try {
            const raw = localStorage.getItem(`wordle_stats_${this.lang}`);
            if (raw) return { ...defaultStats, ...JSON.parse(raw) };
        } catch (e) {
            console.error('Erreur chargement stats:', e);
        }
        return defaultStats;
    }

    saveStats() {
        try {
            localStorage.setItem(`wordle_stats_${this.lang}`, JSON.stringify(this.stats));
        } catch (e) {
            console.error('Erreur sauvegarde stats:', e);
        }
    }

    // Obtenir le dictionnaire actif
    getTargetWords() {
        return this.lang === 'fr' ? (window.WORDS_FR_TARGET || []) : (window.WORDS_EN_TARGET || []);
    }

    getValidWords() {
        return this.lang === 'fr' ? (window.WORDS_FR_VALID || new Set()) : (window.WORDS_EN_VALID || new Set());
    }

    // Démarrer une nouvelle partie
    startNewGame(force = true) {
        if (this.isAnimating) return;

        // Si partie en cours non terminée et joueur clique Nouvelle Partie
        if (force && this.gameStatus === 'IN_PROGRESS' && this.currentRow > 0) {
            if (!confirm(this.lang === 'fr' ? "Une partie est déjà en cours. Voulez-vous vraiment commencer un nouveau mot ?" : "Game in progress. Are you sure you want to start a new word?")) {
                return;
            }
        }

        if (!force) {
            const saved = localStorage.getItem(`wordle_saved_state_${this.lang}`);
            if (saved) {
                try {
                    const data = JSON.parse(saved);
                    if (data.secretWord && data.grid && data.evaluations) {
                        this.secretWord = data.secretWord;
                        this.currentRow = data.currentRow;
                        this.currentCol = data.currentCol || 0;
                        this.grid = data.grid;
                        this.evaluations = data.evaluations;
                        this.keyboardStatus = data.keyboardStatus || {};
                        this.gameStatus = data.gameStatus || 'IN_PROGRESS';
                        this.renderBoard();
                        this.updateKeyboardColors();
                        this.closeAllModals();
                        if (this.gameStatus === 'WON') {
                            this.openGameOverModal(true);
                        } else if (this.gameStatus === 'LOST') {
                            this.openGameOverModal(false);
                        }
                        return;
                    }
                } catch (e) {
                    console.warn('Erreur chargement session', e);
                }
            }
        }

        localStorage.removeItem(`wordle_saved_state_${this.lang}`);

        const targets = this.getTargetWords();
        if (!targets || targets.length === 0) {
            this.showToast(this.lang === 'fr' ? "Erreur chargement dictionnaire" : "Dictionary load error");
            return;
        }

        this.secretWord = targets[Math.floor(Math.random() * targets.length)].toUpperCase();
        this.currentRow = 0;
        this.currentCol = 0;
        this.grid = Array(this.MAX_ATTEMPTS).fill(null).map(() => Array(this.WORD_LENGTH).fill(''));
        this.evaluations = Array(this.MAX_ATTEMPTS).fill(null).map(() => Array(this.WORD_LENGTH).fill(''));
        this.keyboardStatus = {};
        this.gameStatus = 'IN_PROGRESS';
        this.startTime = Date.now();

        this.renderBoard();
        this.updateKeyboardColors();
        this.closeAllModals();

        if (force) {
            this.showToast(this.lang === 'fr' ? "Nouveau mot tiré au sort ! Bonne chance !" : "New word chosen! Good luck!");
        }
    }

    saveGameState() {
        try {
            const data = {
                secretWord: this.secretWord,
                currentRow: this.currentRow,
                currentCol: this.currentCol,
                grid: this.grid,
                evaluations: this.evaluations,
                keyboardStatus: this.keyboardStatus,
                gameStatus: this.gameStatus
            };
            localStorage.setItem(`wordle_saved_state_${this.lang}`, JSON.stringify(data));
        } catch (e) {}
    }

    // Rendu de la grille
    renderBoard() {
        this.boardEl.innerHTML = '';
        for (let r = 0; r < this.MAX_ATTEMPTS; r++) {
            const rowEl = document.createElement('div');
            rowEl.className = 'row';
            rowEl.id = `row-${r}`;

            for (let c = 0; c < this.WORD_LENGTH; c++) {
                const tile = document.createElement('div');
                tile.className = 'tile';
                tile.id = `tile-${r}-${c}`;
                tile.textContent = this.grid[r][c];

                const state = this.evaluations[r][c];
                if (state) {
                    tile.setAttribute('data-state', state);
                } else if (this.grid[r][c]) {
                    tile.setAttribute('data-state', 'tbd');
                }

                rowEl.appendChild(tile);
            }
            this.boardEl.appendChild(rowEl);
        }
    }

    // Rendu du clavier virtuel
    renderKeyboard() {
        this.keyboardEl.innerHTML = '';
        let layout;

        if (this.keyboardLayout === 'AZERTY') {
            layout = [
                ['A', 'Z', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
                ['Q', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'M'],
                ['ENTER', 'W', 'X', 'C', 'V', 'B', 'N', 'BACKSPACE']
            ];
        } else {
            layout = [
                ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
                ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
                ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACKSPACE']
            ];
        }

        layout.forEach(row => {
            const rowEl = document.createElement('div');
            rowEl.className = 'keyboard-row';

            row.forEach(key => {
                const btn = document.createElement('button');
                btn.className = 'key';
                btn.setAttribute('data-key', key);

                if (key === 'ENTER') {
                    btn.classList.add('wide');
                    btn.textContent = this.lang === 'fr' ? 'ENTRÉE' : 'ENTER';
                } else if (key === 'BACKSPACE') {
                    btn.classList.add('wide');
                    btn.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z"></path><line x1="18" y1="9" x2="12" y2="15"></line><line x1="12" y1="9" x2="18" y2="15"></line></svg>`;
                } else {
                    btn.textContent = key;
                }

                btn.addEventListener('click', (e) => {
                    e.preventDefault();
                    this.handleInput(key);
                });

                rowEl.appendChild(btn);
            });

            this.keyboardEl.appendChild(rowEl);
        });

        this.updateKeyboardColors();
    }

    updateKeyboardColors() {
        const keys = this.keyboardEl.querySelectorAll('.key');
        keys.forEach(btn => {
            const key = btn.getAttribute('data-key');
            if (this.keyboardStatus[key]) {
                btn.setAttribute('data-state', this.keyboardStatus[key]);
            } else {
                btn.removeAttribute('data-state');
            }
        });
    }

    // Gestion des entrées (clavier physique + virtuel)
    handleInput(key) {
        if (document.querySelector('.modal-overlay.open')) return;
        if (this.isAnimating || this.gameStatus !== 'IN_PROGRESS') return;

        if (key === 'BACKSPACE' || key === 'DELETE') {
            this.handleDelete();
        } else if (key === 'ENTER') {
            this.handleEnter();
        } else {
            const letter = this.normalizeChar(key);
            if (letter) {
                this.handleLetter(letter);
            }
        }
    }

    handleLetter(letter) {
        if (this.currentCol < this.WORD_LENGTH) {
            this.grid[this.currentRow][this.currentCol] = letter;
            const tile = document.getElementById(`tile-${this.currentRow}-${this.currentCol}`);
            if (tile) {
                tile.textContent = letter;
                tile.setAttribute('data-state', 'tbd');
            }
            this.currentCol++;
            window.soundManager.playTap();
        }
    }

    handleDelete() {
        if (this.currentCol > 0) {
            this.currentCol--;
            this.grid[this.currentRow][this.currentCol] = '';
            const tile = document.getElementById(`tile-${this.currentRow}-${this.currentCol}`);
            if (tile) {
                tile.textContent = '';
                tile.removeAttribute('data-state');
            }
            window.soundManager.playDelete();
        }
    }

    // Validation de la tentative
    async handleEnter() {
        if (this.currentCol < this.WORD_LENGTH) {
            this.shakeRow();
            window.soundManager.playShake();
            this.showToast(this.lang === 'fr' ? "Pas assez de lettres" : "Not enough letters");
            return;
        }

        const guess = this.grid[this.currentRow].join('');
        const validWords = this.getValidWords();

        if (!validWords.has(guess)) {
            this.shakeRow();
            window.soundManager.playShake();
            this.showToast(this.lang === 'fr' ? "Ce mot n'est pas dans la liste" : "Not in word list");
            return;
        }

        // Vérification Hard Mode
        if (this.hardMode && this.currentRow > 0) {
            const violation = this.checkHardModeViolation(guess);
            if (violation) {
                this.shakeRow();
                window.soundManager.playShake();
                this.showToast(violation);
                return;
            }
        }

        // Évaluation des couleurs avec algorithme 2 passes pour doublons
        const evaluation = this.evaluateGuess(guess, this.secretWord);
        this.evaluations[this.currentRow] = evaluation;

        this.isAnimating = true;

        // Animation séquentielle de révélation
        for (let c = 0; c < this.WORD_LENGTH; c++) {
            const tile = document.getElementById(`tile-${this.currentRow}-${c}`);
            const state = evaluation[c];
            const letter = guess[c];

            await new Promise(r => setTimeout(r, 220));

            tile.classList.add('flip');
            window.soundManager.playFlip(c, state);

            // À mi-chemin du flip (125ms), changer la couleur
            setTimeout(() => {
                tile.setAttribute('data-state', state);
            }, 125);

            // Mettre à jour l'état du clavier
            const currentPriority = { 'correct': 3, 'present': 2, 'absent': 1 };
            const existingState = this.keyboardStatus[letter];
            if (!existingState || currentPriority[state] > currentPriority[existingState]) {
                this.keyboardStatus[letter] = state;
            }
        }

        await new Promise(r => setTimeout(r, 300));
        this.updateKeyboardColors();
        this.isAnimating = false;

        // Victoire ou Défaite
        if (guess === this.secretWord) {
            this.handleWin();
        } else if (this.currentRow >= this.MAX_ATTEMPTS - 1) {
            this.handleLoss();
        } else {
            this.currentRow++;
            this.currentCol = 0;
            this.saveGameState();
        }
    }

    // Algorithme strict Wordle pour évaluation des doublons (2 passes)
    evaluateGuess(guess, secret) {
        const result = Array(this.WORD_LENGTH).fill('absent');
        const secretLetters = secret.split('');
        const letterCounts = {};

        // Compter les occurrences dans le mot secret
        for (const l of secretLetters) {
            letterCounts[l] = (letterCounts[l] || 0) + 1;
        }

        // Passe 1 : trouver les lettres bien placées (vert / correct)
        for (let i = 0; i < this.WORD_LENGTH; i++) {
            if (guess[i] === secretLetters[i]) {
                result[i] = 'correct';
                letterCounts[guess[i]]--;
            }
        }

        // Passe 2 : trouver les lettres mal placées (jaune / present)
        for (let i = 0; i < this.WORD_LENGTH; i++) {
            if (result[i] !== 'correct') {
                const char = guess[i];
                if (letterCounts[char] && letterCounts[char] > 0) {
                    result[i] = 'present';
                    letterCounts[char]--;
                }
            }
        }

        return result;
    }

    // Règle du Hard Mode
    checkHardModeViolation(guess) {
        const prevRow = this.currentRow - 1;
        const prevGuess = this.grid[prevRow];
        const prevEval = this.evaluations[prevRow];

        // 1. Les lettres vertes doivent rester au même emplacement
        for (let i = 0; i < this.WORD_LENGTH; i++) {
            if (prevEval[i] === 'correct' && guess[i] !== prevGuess[i]) {
                return this.lang === 'fr'
                    ? `La lettre ${i + 1} doit être ${prevGuess[i]}`
                    : `${i + 1}th letter must be ${prevGuess[i]}`;
            }
        }

        // 2. Les lettres jaunes doivent être présentes dans le mot
        for (let i = 0; i < this.WORD_LENGTH; i++) {
            if (prevEval[i] === 'present' && !guess.includes(prevGuess[i])) {
                return this.lang === 'fr'
                    ? `Le mot doit contenir la lettre ${prevGuess[i]}`
                    : `Guess must contain ${prevGuess[i]}`;
            }
        }

        return null;
    }

    // Animation de secousse
    shakeRow() {
        const row = document.getElementById(`row-${this.currentRow}`);
        if (row) {
            row.classList.remove('shake');
            void row.offsetWidth; // force reflow
            row.classList.add('shake');
        }
    }

    // Animation de victoire
    async handleWin() {
        this.gameStatus = 'WON';
        window.soundManager.playWin();
        if (window.confettiEffect) {
            window.confettiEffect.launch(150);
        }

        // Faire rebondir chaque lettre de la ligne gagnante
        const row = document.getElementById(`row-${this.currentRow}`);
        if (row) {
            const tiles = row.querySelectorAll('.tile');
            tiles.forEach((tile, idx) => {
                setTimeout(() => {
                    tile.classList.add('bounce');
                }, idx * 100);
            });
        }

        // Mettre à jour les statistiques
        this.stats.played++;
        this.stats.wins++;
        this.stats.currentStreak++;
        if (this.stats.currentStreak > this.stats.maxStreak) {
            this.stats.maxStreak = this.stats.currentStreak;
        }
        const attemptIndex = this.currentRow + 1;
        this.stats.guesses[attemptIndex] = (this.stats.guesses[attemptIndex] || 0) + 1;
        this.saveStats();
        this.saveGameState();

        const msgs = this.lang === 'fr'
            ? ["Génie pur !", "Magnifique !", "Impressionnant !", "Superbe !", "Bien joué !", "Ouf !"]
            : ["Genius!", "Magnificent!", "Impressive!", "Splendid!", "Great!", "Phew!"];
        const praise = msgs[this.currentRow] || msgs[msgs.length - 1];

        this.showToast(praise, 2200);

        setTimeout(() => {
            this.openGameOverModal(true);
        }, 1800);
    }

    // Défaite
    handleLoss() {
        this.gameStatus = 'LOST';
        window.soundManager.playLose();

        this.stats.played++;
        this.stats.currentStreak = 0;
        this.stats.guesses['fail'] = (this.stats.guesses['fail'] || 0) + 1;
        this.saveStats();
        this.saveGameState();

        this.showToast(this.secretWord, 3000);

        setTimeout(() => {
            this.openGameOverModal(false);
        }, 1500);
    }

    // Abandonner / révéler le mot
    giveUp() {
        if (this.gameStatus !== 'IN_PROGRESS') return;
        if (confirm(this.lang === 'fr' ? "Voulez-vous abandonner et voir le mot secret ?" : "Do you want to give up and reveal the word?")) {
            this.handleLoss();
            this.closeAllModals();
        }
    }

    // Affichage des toasts
    showToast(message, duration = 1800) {
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.textContent = message;
        this.toastContainer.appendChild(toast);

        // Transition d'apparition
        requestAnimationFrame(() => {
            toast.classList.add('show');
        });

        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => {
                if (toast.parentNode) toast.parentNode.removeChild(toast);
            }, 250);
        }, duration);
    }

    // Modal Fin de Partie
    openGameOverModal(isWin) {
        const titleEl = document.getElementById('game-over-title');
        const descEl = document.getElementById('game-over-desc');
        const solutionWordEl = document.getElementById('solution-word');

        if (titleEl) {
            titleEl.textContent = isWin
                ? (this.lang === 'fr' ? "Victoire !" : "Victory!")
                : (this.lang === 'fr' ? "Partie Terminée" : "Game Over");
        }

        if (descEl) {
            descEl.textContent = isWin
                ? (this.lang === 'fr' ? `Vous avez trouvé le mot en ${this.currentRow + 1} tentative${this.currentRow > 0 ? 's' : ''} !` : `You guessed the word in ${this.currentRow + 1} attempt${this.currentRow > 0 ? 's' : ''}!`)
                : (this.lang === 'fr' ? "Le mot mystère était :" : "The hidden word was:");
        }

        if (solutionWordEl) {
            solutionWordEl.textContent = this.secretWord;
        }

        this.renderStatsContent('game-over-stats-container');
        this.openModal('game-over-modal');
    }

    // Modal Statistiques
    openStatsModal() {
        this.renderStatsContent('stats-container');
        this.openModal('stats-modal');
    }

    renderStatsContent(containerId) {
        const container = document.getElementById(containerId);
        if (!container) return;

        const winRate = this.stats.played > 0 ? Math.round((this.stats.wins / this.stats.played) * 100) : 0;
        const maxDistrib = Math.max(1, ...Object.keys(this.stats.guesses).filter(k => k !== 'fail').map(k => this.stats.guesses[k] || 0));

        let distribHtml = '';
        for (let i = 1; i <= 6; i++) {
            const count = this.stats.guesses[i] || 0;
            const pct = Math.max(8, Math.round((count / maxDistrib) * 100));
            const isCurrent = this.gameStatus === 'WON' && this.currentRow + 1 === i;
            distribHtml += `
                <div class="chart-row">
                    <span class="chart-label">${i}</span>
                    <div class="chart-bar-wrap">
                        <div class="chart-bar ${isCurrent ? 'highlight' : ''}" style="width: ${count > 0 ? pct : 8}%">
                            ${count}
                        </div>
                    </div>
                </div>
            `;
        }

        container.innerHTML = `
            <div class="stats-grid">
                <div class="stat-box">
                    <div class="stat-value">${this.stats.played}</div>
                    <div class="stat-label">${this.lang === 'fr' ? 'Parties' : 'Played'}</div>
                </div>
                <div class="stat-box">
                    <div class="stat-value">${winRate}%</div>
                    <div class="stat-label">${this.lang === 'fr' ? 'Victoires' : 'Win %'}</div>
                </div>
                <div class="stat-box">
                    <div class="stat-value">${this.stats.currentStreak}</div>
                    <div class="stat-label">${this.lang === 'fr' ? 'Série en cours' : 'Current Streak'}</div>
                </div>
                <div class="stat-box">
                    <div class="stat-value">${this.stats.maxStreak}</div>
                    <div class="stat-label">${this.lang === 'fr' ? 'Meilleure série' : 'Max Streak'}</div>
                </div>
            </div>
            <div class="graph-title">${this.lang === 'fr' ? 'Distribution des essais' : 'Guess Distribution'}</div>
            <div class="distrib-chart">
                ${distribHtml}
            </div>
        `;
    }

    // Partage des résultats (grille emoji)
    copyShareResult() {
        const isWin = this.gameStatus === 'WON';
        const attempts = isWin ? (this.currentRow + 1) : 'X';
        const hardMarker = this.hardMode ? '*' : '';
        let text = `Wordle Illimité (${this.lang.toUpperCase()}) ${attempts}/${this.MAX_ATTEMPTS}${hardMarker}\n\n`;

        const maxRow = isWin ? this.currentRow : this.MAX_ATTEMPTS - 1;
        for (let r = 0; r <= maxRow; r++) {
            for (let c = 0; c < this.WORD_LENGTH; c++) {
                const state = this.evaluations[r][c];
                if (state === 'correct') text += '🟩';
                else if (state === 'present') text += '🟨';
                else text += '⬛';
            }
            text += '\n';
        }

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(() => {
                this.showToast(this.lang === 'fr' ? "Résultat copié dans le presse-papier !" : "Result copied to clipboard!");
            }).catch(() => {
                this.fallbackCopy(text);
            });
        } else {
            this.fallbackCopy(text);
        }
    }

    fallbackCopy(text) {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try {
            document.execCommand('copy');
            this.showToast(this.lang === 'fr' ? "Résultat copié !" : "Result copied!");
        } catch (e) {
            this.showToast(this.lang === 'fr' ? "Impossible de copier" : "Copy failed");
        }
        document.body.removeChild(ta);
    }

    // Gestion des modales
    openModal(id) {
        const modal = document.getElementById(id);
        if (modal) modal.classList.add('open');
    }

    closeModal(id) {
        const modal = document.getElementById(id);
        if (modal) modal.classList.remove('open');
    }

    closeAllModals() {
        document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('open'));
    }

    // Changement de langue
    setLanguage(newLang) {
        if (this.lang === newLang) return;
        this.lang = newLang;
        localStorage.setItem('wordle_lang', this.lang);
        this.stats = this.loadStats();

        const langBtn = document.getElementById('lang-btn');
        if (langBtn) langBtn.textContent = this.lang.toUpperCase();

        // Par défaut AZERTY pour FR, QWERTY pour EN
        this.keyboardLayout = this.lang === 'fr' ? 'AZERTY' : 'QWERTY';
        localStorage.setItem('wordle_layout', this.keyboardLayout);
        const layoutSelect = document.getElementById('layout-select');
        if (layoutSelect) layoutSelect.value = this.keyboardLayout;

        this.renderKeyboard();
        this.startNewGame(false);
    }

    // Événements
    bindEvents() {
        // Clavier physique
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.closeAllModals();
                return;
            }

            if (e.ctrlKey || e.metaKey || e.altKey) return;
            const key = e.key;

            if (key === 'Enter') {
                e.preventDefault();
                this.handleInput('ENTER');
            } else if (key === 'Backspace' || key === 'Delete') {
                e.preventDefault();
                this.handleInput('BACKSPACE');
            } else if (key.length === 1) {
                const norm = this.normalizeChar(key);
                if (norm) {
                    this.handleInput(norm);
                }
            }
        });

        // Bouton Nouvelle Partie en-tête
        const newGameBtn = document.getElementById('new-game-btn');
        if (newGameBtn) {
            newGameBtn.addEventListener('click', () => this.startNewGame(true));
        }

        // Bouton Nouvelle Partie modal
        const modalNewGameBtn = document.getElementById('modal-new-game-btn');
        if (modalNewGameBtn) {
            modalNewGameBtn.addEventListener('click', () => this.startNewGame(false));
        }

        // Bouton Partager
        const shareBtn = document.getElementById('share-btn');
        if (shareBtn) {
            shareBtn.addEventListener('click', () => this.copyShareResult());
        }

        // Bouton Stats
        const statsBtn = document.getElementById('stats-btn');
        if (statsBtn) {
            statsBtn.addEventListener('click', () => this.openStatsModal());
        }

        // Bouton Aide
        const helpBtn = document.getElementById('help-btn');
        if (helpBtn) {
            helpBtn.addEventListener('click', () => this.openModal('help-modal'));
        }

        // Bouton Paramètres
        const settingsBtn = document.getElementById('settings-btn');
        if (settingsBtn) {
            settingsBtn.addEventListener('click', () => this.openModal('settings-modal'));
        }

        // Bouton Langue
        const langBtn = document.getElementById('lang-btn');
        if (langBtn) {
            langBtn.addEventListener('click', () => {
                this.setLanguage(this.lang === 'fr' ? 'en' : 'fr');
            });
        }

        // Bouton Mute Son
        const soundBtn = document.getElementById('sound-btn');
        if (soundBtn) {
            soundBtn.addEventListener('click', () => {
                const isMuted = window.soundManager.toggleMute();
                this.updateSoundIcons(!isMuted);
            });
        }

        // Bouton Abandonner dans Settings
        const giveUpBtn = document.getElementById('give-up-btn');
        if (giveUpBtn) {
            giveUpBtn.addEventListener('click', () => this.giveUp());
        }

        // Toggles paramètres
        const themeToggle = document.getElementById('theme-toggle');
        if (themeToggle) {
            themeToggle.addEventListener('change', (e) => {
                const theme = e.target.checked ? 'dark' : 'light';
                document.documentElement.setAttribute('data-theme', theme);
                localStorage.setItem('wordle_theme', theme);
            });
        }

        const contrastToggle = document.getElementById('contrast-toggle');
        if (contrastToggle) {
            contrastToggle.addEventListener('change', (e) => {
                if (e.target.checked) {
                    document.documentElement.setAttribute('data-contrast', 'high');
                    localStorage.setItem('wordle_contrast', 'high');
                } else {
                    document.documentElement.removeAttribute('data-contrast');
                    localStorage.setItem('wordle_contrast', 'normal');
                }
            });
        }

        const soundToggle = document.getElementById('sound-toggle');
        if (soundToggle) {
            soundToggle.addEventListener('change', (e) => {
                if (e.target.checked === window.soundManager.isMuted()) {
                    window.soundManager.toggleMute();
                }
                this.updateSoundIcons(e.target.checked);
            });
        }

        const hardToggle = document.getElementById('hard-mode-toggle');
        if (hardToggle) {
            hardToggle.addEventListener('change', (e) => {
                if (this.currentRow > 0 && this.gameStatus === 'IN_PROGRESS') {
                    this.showToast(this.lang === 'fr' ? "Activable uniquement en début de partie" : "Can only be toggled at start of game");
                    e.target.checked = this.hardMode;
                    return;
                }
                this.hardMode = e.target.checked;
                localStorage.setItem('wordle_hard_mode', this.hardMode.toString());
                this.showToast(this.hardMode ? (this.lang === 'fr' ? "Mode difficile activé" : "Hard mode on") : (this.lang === 'fr' ? "Mode difficile désactivé" : "Hard mode off"));
            });
        }

        const layoutSelect = document.getElementById('layout-select');
        if (layoutSelect) {
            layoutSelect.addEventListener('change', (e) => {
                this.keyboardLayout = e.target.value;
                localStorage.setItem('wordle_layout', this.keyboardLayout);
                this.renderKeyboard();
            });
        }

        // Fermeture des modales par bouton croix ou clic sur fond
        document.querySelectorAll('.close-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const modal = e.target.closest('.modal-overlay');
                if (modal) modal.classList.remove('open');
            });
        });

        document.querySelectorAll('.modal-overlay').forEach(overlay => {
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) {
                    overlay.classList.remove('open');
                }
            });
        });
    }

    updateSoundIcons(hasSound) {
        const soundBtn = document.getElementById('sound-btn');
        if (soundBtn) {
            soundBtn.innerHTML = hasSound
                ? `<svg viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>`
                : `<svg viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>`;
        }
        const soundToggle = document.getElementById('sound-toggle');
        if (soundToggle) soundToggle.checked = hasSound;
    }
}

// Initialisation au chargement de la page
window.addEventListener('DOMContentLoaded', () => {
    window.wordleGame = new WordleGame();
});
