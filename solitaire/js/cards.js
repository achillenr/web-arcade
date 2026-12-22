/**
 * Solitaire Klondike - Modèle et Rendu des Cartes
 * Définit les enseignes, rangs, représentations visuelles SVG et dos de cartes.
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SolitaireCards = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SUITS = ['hearts', 'diamonds', 'clubs', 'spades'];

  const SUIT_SYMBOLS = {
    hearts: '♥',
    diamonds: '♦',
    clubs: '♣',
    spades: '♠'
  };

  const SUIT_COLORS = {
    hearts: 'red',
    diamonds: 'red',
    clubs: 'black',
    spades: 'black'
  };

  const SUIT_NAMES_FR = {
    hearts: 'Cœur',
    diamonds: 'Carreau',
    clubs: 'Trèfle',
    spades: 'Pique'
  };

  const RANKS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

  const RANK_LABELS = {
    1: 'A',
    2: '2',
    3: '3',
    4: '4',
    5: '5',
    6: '6',
    7: '7',
    8: '8',
    9: '9',
    10: '10',
    11: 'J',
    12: 'Q',
    13: 'K'
  };

  const RANK_NAMES_FR = {
    1: 'As',
    2: '2',
    3: '3',
    4: '4',
    5: '5',
    6: '6',
    7: '7',
    8: '8',
    9: '9',
    10: '10',
    11: 'Valet',
    12: 'Dame',
    13: 'Roi'
  };

  // Tracés vectoriels des enseignes (viewBox="0 0 100 100")
  const SVG_SUIT_PATHS = {
    hearts: '<path d="M50,88 C20,62 5,42 5,26 C5,12 16,3 30,3 C38,3 45,7 50,14 C55,7 62,3 70,3 C84,3 95,12 95,26 C95,42 80,62 50,88 Z" fill="currentColor"/>',
    diamonds: '<path d="M50,4 L92,50 L50,96 L8,50 Z" fill="currentColor"/>',
    clubs: '<path d="M50,42 C56,42 61,37 61,31 C61,25 56,20 50,20 C44,20 39,25 39,31 C39,37 44,42 50,42 Z M70,43 C64,43 59,48 59,54 C59,60 64,65 70,65 C76,65 81,60 81,54 C81,48 76,43 70,43 Z M30,43 C24,43 19,48 19,54 C19,60 24,65 30,65 C36,65 41,60 41,54 C41,48 36,43 30,43 Z M46,55 L42,88 L58,88 L54,55 Z" fill="currentColor"/>',
    spades: '<path d="M50,8 C50,8 15,48 15,66 C15,78 25,86 36,86 C42,86 47,83 50,78 C53,83 58,86 64,86 C75,86 85,78 85,66 C85,48 50,8 50,8 Z M45,70 L40,94 L60,94 L55,70 Z" fill="currentColor"/>'
  };

  /**
   * Crée un objet Carte
   */
  function createCard(suit, rank, faceUp = false) {
    return {
      id: `${suit}-${rank}`,
      suit,
      rank,
      color: SUIT_COLORS[suit],
      symbol: SUIT_SYMBOLS[suit],
      label: RANK_LABELS[rank],
      nameFr: `${RANK_NAMES_FR[rank]} de ${SUIT_NAMES_FR[suit]}`,
      faceUp: Boolean(faceUp)
    };
  }

  /**
   * Génère un paquet standard de 52 cartes
   */
  function createDeck() {
    const deck = [];
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        deck.push(createCard(suit, rank, false));
      }
    }
    return deck;
  }

  /**
   * Retourne le code SVG d'une enseigne
   */
  function getSuitSvg(suit, className = 'suit-icon') {
    return `<svg class="${className}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">${SVG_SUIT_PATHS[suit]}</svg>`;
  }

  /**
   * Modèles de dos de cartes disponibles
   */
  const CARD_BACKS = {
    'classic-blue': {
      id: 'classic-blue',
      name: 'Bleu Classique',
      svg: `
        <svg viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg" class="back-pattern">
          <defs>
            <pattern id="cb-pat" width="10" height="10" patternUnits="userSpaceOnUse">
              <path d="M 0 5 L 10 5 M 5 0 L 5 10 M 0 0 L 10 10 M 10 0 L 0 10" stroke="#4a8fe7" stroke-width="0.75" opacity="0.6"/>
              <circle cx="5" cy="5" r="1.5" fill="#ffffff" opacity="0.8"/>
            </pattern>
          </defs>
          <rect width="100" height="140" rx="6" fill="#1b4d89"/>
          <rect x="5" y="5" width="90" height="130" rx="4" fill="#205da4" stroke="#ffffff" stroke-width="1.5"/>
          <rect x="8" y="8" width="84" height="124" rx="3" fill="url(#cb-pat)"/>
          <circle cx="50" cy="70" r="18" fill="#1b4d89" stroke="#ffffff" stroke-width="1.5"/>
          <circle cx="50" cy="70" r="14" fill="#205da4" stroke="#4a8fe7" stroke-width="1"/>
          <circle cx="50" cy="70" r="6" fill="#ffffff"/>
        </svg>
      `
    },
    'classic-red': {
      id: 'classic-red',
      name: 'Rouge Rubis',
      svg: `
        <svg viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg" class="back-pattern">
          <defs>
            <pattern id="cr-pat" width="12" height="12" patternUnits="userSpaceOnUse">
              <path d="M 6 0 L 12 6 L 6 12 L 0 6 Z" fill="none" stroke="#f28b82" stroke-width="0.8" opacity="0.7"/>
              <circle cx="6" cy="6" r="1.5" fill="#ffffff" opacity="0.7"/>
            </pattern>
          </defs>
          <rect width="100" height="140" rx="6" fill="#8b1e1e"/>
          <rect x="5" y="5" width="90" height="130" rx="4" fill="#a82323" stroke="#ffffff" stroke-width="1.5"/>
          <rect x="8" y="8" width="84" height="124" rx="3" fill="url(#cr-pat)"/>
          <circle cx="50" cy="70" r="18" fill="#8b1e1e" stroke="#ffffff" stroke-width="1.5"/>
          <circle cx="50" cy="70" r="14" fill="#a82323" stroke="#f28b82" stroke-width="1"/>
          <circle cx="50" cy="70" r="6" fill="#ffffff"/>
        </svg>
      `
    },
    'retro-palm': {
      id: 'retro-palm',
      name: 'Rétro Plage 95',
      svg: `
        <svg viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg" class="back-pattern">
          <rect width="100" height="140" rx="6" fill="#000080"/>
          <rect x="4" y="4" width="92" height="132" rx="4" fill="#1b7ced" stroke="#ffffff" stroke-width="1.5"/>
          <!-- Soleil couchant -->
          <circle cx="50" cy="55" r="22" fill="#ffcc00"/>
          <!-- Bandes de soleil rétro -->
          <line x1="28" y1="52" x2="72" y2="52" stroke="#1b7ced" stroke-width="2"/>
          <line x1="30" y1="58" x2="70" y2="58" stroke="#1b7ced" stroke-width="2"/>
          <line x1="34" y1="64" x2="66" y2="64" stroke="#1b7ced" stroke-width="2.5"/>
          <!-- Mer et vagues -->
          <path d="M4,75 Q25,72 50,75 T96,75 L96,136 L4,136 Z" fill="#004080"/>
          <path d="M4,85 Q25,82 50,85 T96,85 L96,136 L4,136 Z" fill="#002b59"/>
          <!-- Île et Palmiers -->
          <path d="M15,115 Q50,105 85,115 L85,136 L15,136 Z" fill="#d99b26"/>
          <!-- Tronc palmier gauche -->
          <path d="M35,115 Q38,85 30,70 Q32,85 38,115 Z" fill="#4a2e12"/>
          <!-- Feuilles palmier gauche -->
          <path d="M30,70 Q12,65 10,75 Q22,70 30,70" fill="#2d862d"/>
          <path d="M30,70 Q20,55 12,58 Q24,62 30,70" fill="#38a138"/>
          <path d="M30,70 Q35,50 45,55 Q36,62 30,70" fill="#2d862d"/>
          <!-- Tronc palmier droit -->
          <path d="M62,115 Q58,82 66,66 Q63,82 65,115 Z" fill="#4a2e12"/>
          <!-- Feuilles palmier droit -->
          <path d="M66,66 Q82,60 88,68 Q76,65 66,66" fill="#2d862d"/>
          <path d="M66,66 Q78,50 85,54 Q74,58 66,66" fill="#38a138"/>
          <path d="M66,66 Q58,46 50,52 Q58,58 66,66" fill="#2d862d"/>
        </svg>
      `
    },
    'modern-gold': {
      id: 'modern-gold',
      name: 'Noir & Or Luxe',
      svg: `
        <svg viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg" class="back-pattern">
          <defs>
            <linearGradient id="gold-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#ffd700"/>
              <stop offset="50%" stop-color="#d4af37"/>
              <stop offset="100%" stop-color="#aa820a"/>
            </linearGradient>
            <pattern id="mg-pat" width="14" height="14" patternUnits="userSpaceOnUse">
              <path d="M7 0 L14 7 L7 14 L0 7 Z" fill="none" stroke="url(#gold-grad)" stroke-width="0.8" opacity="0.45"/>
              <circle cx="7" cy="7" r="1.5" fill="#d4af37" opacity="0.8"/>
            </pattern>
          </defs>
          <rect width="100" height="140" rx="6" fill="#121418"/>
          <rect x="5" y="5" width="90" height="130" rx="4" fill="#1b1e24" stroke="url(#gold-grad)" stroke-width="1.5"/>
          <rect x="8" y="8" width="84" height="124" rx="3" fill="url(#mg-pat)"/>
          <polygon points="50,45 68,70 50,95 32,70" fill="#121418" stroke="url(#gold-grad)" stroke-width="1.5"/>
          <polygon points="50,52 62,70 50,88 38,70" fill="#1b1e24" stroke="url(#gold-grad)" stroke-width="1"/>
          <circle cx="50" cy="70" r="4" fill="url(#gold-grad)"/>
        </svg>
      `
    },
    'royal-crest': {
      id: 'royal-crest',
      name: 'Blason Royal',
      svg: `
        <svg viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg" class="back-pattern">
          <rect width="100" height="140" rx="6" fill="#183028"/>
          <rect x="5" y="5" width="90" height="130" rx="4" fill="#22453a" stroke="#d4af37" stroke-width="1.5"/>
          <circle cx="50" cy="70" r="24" fill="#183028" stroke="#d4af37" stroke-width="1.5"/>
          <!-- Couronne royale stylisée -->
          <path d="M38,74 L38,62 L44,67 L50,56 L56,67 L62,62 L62,74 Z" fill="#d4af37"/>
          <circle cx="38" cy="60" r="2" fill="#d4af37"/>
          <circle cx="50" cy="54" r="2" fill="#d4af37"/>
          <circle cx="62" cy="60" r="2" fill="#d4af37"/>
          <rect x="36" y="75" width="28" height="3" rx="1" fill="#d4af37"/>
        </svg>
      `
    }
  };

  /**
   * Génère l'illustration centrale pour les figures (J, Q, K) ou l'As
   */
  function getCardCenterGraphic(card) {
    const { suit, rank, color } = card;

    if (rank === 1) {
      // Grand As central stylisé
      return `
        <div class="card-center ace-center ${color}">
          <svg class="ace-icon" viewBox="0 0 100 100">${SVG_SUIT_PATHS[suit]}</svg>
        </div>
      `;
    }

    if (rank >= 11) {
      // Figures royales : J, Q, K
      let courtTitle = '';
      let crownSvg = '';

      if (rank === 11) {
        courtTitle = 'J';
        crownSvg = '<path d="M30,35 L40,25 L50,33 L60,25 L70,35 L65,48 L35,48 Z" fill="#d4af37" opacity="0.9"/>';
      } else if (rank === 12) {
        courtTitle = 'Q';
        crownSvg = '<path d="M28,34 L38,20 L50,30 L62,20 L72,34 L66,48 L34,48 Z" fill="#d4af37" opacity="0.9"/><circle cx="50" cy="18" r="3" fill="#e03131"/>';
      } else if (rank === 13) {
        courtTitle = 'K';
        crownSvg = '<path d="M25,32 L36,15 L50,28 L64,15 L75,32 L68,48 L32,48 Z" fill="#d4af37" opacity="0.9"/><circle cx="50" cy="13" r="3" fill="#ffd700"/><circle cx="36" cy="13" r="2" fill="#e03131"/><circle cx="64" cy="13" r="2" fill="#e03131"/>';
      }

      return `
        <div class="card-center court-card ${color}">
          <div class="court-frame">
            <svg class="court-illustration" viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg">
              <rect x="10" y="8" width="80" height="104" rx="4" fill="none" stroke="${color === 'red' ? '#e53935' : '#455a64'}" stroke-width="1.5" stroke-dasharray="3,2"/>
              ${crownSvg}
              <!-- Buste de figure -->
              <circle cx="50" cy="58" r="16" fill="${color === 'red' ? '#ffebee' : '#eceff1'}" stroke="${color === 'red' ? '#e53935' : '#37474f'}" stroke-width="2"/>
              <path d="M30,96 C30,76 70,76 70,96 Z" fill="${color === 'red' ? '#d32f2f' : '#263238'}"/>
              <!-- Sceptre / Arme -->
              <line x1="68" y1="45" x2="76" y2="92" stroke="#d4af37" stroke-width="3" stroke-linecap="round"/>
              <circle cx="67" cy="42" r="4" fill="#d4af37"/>
            </svg>
            <div class="court-suit-badge">${getSuitSvg(suit, 'court-suit-icon')}</div>
            <div class="court-label">${courtTitle}</div>
          </div>
        </div>
      `;
    }

    // Cartes numériques 2 à 10 : disposition classique des symboles
    const pipCount = rank;
    let pipsHtml = '';
    for (let i = 0; i < pipCount; i++) {
      pipsHtml += `<div class="pip-icon">${getSuitSvg(suit, 'pip-svg')}</div>`;
    }

    return `
      <div class="card-center number-grid pips-${pipCount} ${color}">
        ${pipsHtml}
      </div>
    `;
  }

  /**
   * Crée l'élément DOM HTML complet représentant une carte
   */
  function renderCardElement(card, activeBackId = 'classic-blue') {
    const cardEl = document.createElement('div');
    cardEl.className = `card ${card.color} ${card.faceUp ? 'face-up' : 'face-down'}`;
    cardEl.dataset.id = card.id;
    cardEl.dataset.suit = card.suit;
    cardEl.dataset.rank = card.rank;
    cardEl.dataset.color = card.color;
    cardEl.dataset.faceUp = card.faceUp ? 'true' : 'false';
    cardEl.setAttribute('role', 'button');
    cardEl.setAttribute('aria-label', card.faceUp ? card.nameFr : 'Carte face cachée');

    const backSvg = (CARD_BACKS[activeBackId] || CARD_BACKS['classic-blue']).svg;

    cardEl.innerHTML = `
      <div class="card-inner">
        <div class="card-front">
          <div class="card-corner top-left">
            <span class="card-rank">${card.label}</span>
            <span class="card-mini-suit">${getSuitSvg(card.suit, 'corner-suit-icon')}</span>
          </div>
          ${getCardCenterGraphic(card)}
          <div class="card-corner bottom-right">
            <span class="card-rank">${card.label}</span>
            <span class="card-mini-suit">${getSuitSvg(card.suit, 'corner-suit-icon')}</span>
          </div>
        </div>
        <div class="card-back">
          ${backSvg}
        </div>
      </div>
    `;

    return cardEl;
  }

  return {
    SUITS,
    SUIT_SYMBOLS,
    SUIT_COLORS,
    SUIT_NAMES_FR,
    RANKS,
    RANK_LABELS,
    RANK_NAMES_FR,
    CARD_BACKS,
    createCard,
    createDeck,
    getSuitSvg,
    renderCardElement
  };
});
