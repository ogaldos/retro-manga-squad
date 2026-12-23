import { CHARACTERS, getCharacterById } from './characters.js';
import { RetroMangaAudio } from './audio.js';
import { RetroMangaGame } from './game.js';

const STORAGE_SCORES_KEY = 'rms_leaderboard_v2';
const FILTERS = [
  { id: 'color', label: '🎨 MODO: COLOR' },
  { id: 'manga', label: '🖋 MODO: MANGA B&N' },
  { id: 'crt', label: '📺 MODO: CRT 90s' },
];

const DEFAULT_SCORES = [
  { initials: 'OUS', hero: 'Oussama', score: 11200, rank: 'A' },
  { initials: 'PED', hero: 'Pedro', score: 9400, rank: 'A' },
  { initials: 'OSC', hero: 'Oscar', score: 7800, rank: 'B' },
  { initials: 'SUA', hero: 'Sua', score: 6500, rank: 'B' },
];

const audio = new RetroMangaAudio();
const assets = { portraits: {}, heads: {} };

let selectedCharId = CHARACTERS[0].id;
let filterIdx = 0;
let lastVictoryData = null;

// Preload all 4 portraits & head cutouts
CHARACTERS.forEach((c) => {
  const p = new Image();
  p.src = c.portrait;
  assets.portraits[c.id] = p;

  const h = new Image();
  h.src = c.head;
  assets.heads[c.id] = h;
});

const screens = {
  title: document.getElementById('screen-title'),
  select: document.getElementById('screen-select'),
  game: document.getElementById('screen-game'),
};

const els = {
  coverSpread: document.getElementById('cover-spread'),
  rosterGrid: document.getElementById('roster-grid'),
  selectedBanner: document.getElementById('selected-banner'),
  canvas: document.getElementById('game-canvas'),
  canvasFrame: document.getElementById('canvas-frame'),
  hudAvatarImg: document.getElementById('hud-avatar-img'),
  hudAvatarFrame: document.getElementById('hud-avatar-frame'),
  hudHeroName: document.getElementById('hud-hero-name'),
  hudStageLabel: document.getElementById('hud-stage-label'),
  hudHpFill: document.getElementById('hud-hp-fill'),
  hudHpText: document.getElementById('hud-hp-text'),
  hudSuperFill: document.getElementById('hud-super-fill'),
  hudSuperText: document.getElementById('hud-super-text'),
  hudScore: document.getElementById('hud-score'),
  hudComboBadge: document.getElementById('hud-combo-badge'),
  hudComboNum: document.getElementById('hud-combo-num'),
  hudAssistList: document.getElementById('hud-assist-list'),
  bossBarWrap: document.getElementById('boss-bar-wrap'),
  bossName: document.getElementById('boss-name'),
  bossHpFill: document.getElementById('boss-hp-fill'),
  btnFilter: document.getElementById('btn-filter'),
  btnPause: document.getElementById('btn-pause'),
  btnTitleMute: document.getElementById('btn-title-mute'),
  btnGameMute: document.getElementById('btn-game-mute'),
  leaderboardList: document.getElementById('leaderboard-list'),
  gameoverSummary: document.getElementById('gameover-summary'),
  victorySquadStrip: document.getElementById('victory-squad-strip'),
  victoryStats: document.getElementById('victory-stats'),
  scoreForm: document.getElementById('score-form'),
  initialsInput: document.getElementById('initials-input'),
};

const game = new RetroMangaGame(els.canvas, audio, assets, {
  onHudUpdate: updateHud,
  onGameOver: handleGameOver,
  onVictory: handleVictory,
});

function showScreen(name) {
  Object.entries(screens).forEach(([key, node]) => {
    node.classList.toggle('screen-active', key === name);
  });
}

function openModal(id) {
  document.getElementById(id).classList.remove('hidden');
}

function closeModal(id) {
  document.getElementById(id).classList.add('hidden');
}

function syncMuteButtons() {
  const txt = audio.muted ? '🔇 MUDO' : '🔊 SONIDO';
  els.btnTitleMute.textContent = txt;
  els.btnGameMute.textContent = txt;
}

function renderCoverSpread() {
  els.coverSpread.innerHTML = '';
  CHARACTERS.forEach((c) => {
    const panel = document.createElement('button');
    panel.type = 'button';
    panel.className = 'cover-panel';
    panel.style.backgroundColor = c.inkBg;
    panel.setAttribute('aria-label', `Elegir a ${c.name} - ${c.role}`);
    panel.innerHTML = `
      <div class="cover-panel-bg"></div>
      <img class="cover-panel-img" src="${c.portrait}" alt="${c.name}" />
      <div class="cover-panel-caption">
        <span class="cover-panel-name">${c.name}</span>
        <span class="cover-panel-role">${c.role}</span>
      </div>
    `;
    panel.addEventListener('click', () => {
      audio.ensureContext();
      audio.play('uiConfirm');
      selectedCharId = c.id;
      renderRoster();
      showScreen('select');
    });
    els.coverSpread.appendChild(panel);
  });
}

function statPipsHtml(val) {
  let out = '<div class="stat-pips">';
  for (let i = 1; i <= 5; i += 1) {
    out += `<span class="stat-pip ${i <= val ? 'filled' : ''}"></span>`;
  }
  return out + '</div>';
}

function renderRoster() {
  els.rosterGrid.innerHTML = '';
  CHARACTERS.forEach((c) => {
    const isSel = c.id === selectedCharId;
    const card = document.createElement('article');
    card.className = `char-card ${isSel ? 'selected' : ''}`;
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-pressed', String(isSel));
    card.innerHTML = `
      <div class="char-card-art" style="background-color:${c.inkBg}">
        <span class="selected-badge">★ LÍDER</span>
        <img src="${c.portrait}" alt="${c.name}" />
      </div>
      <div class="char-card-body">
        <div class="char-card-title">
          <h3>${c.name}</h3>
          <span class="char-jp">${c.role}</span>
        </div>
        <p class="char-tagline">${c.tagline}</p>
        <div class="stat-bars">
          <div class="stat-line"><span>VEL</span>${statPipsHtml(c.bars.vel)}</div>
          <div class="stat-line"><span>FUE</span>${statPipsHtml(c.bars.fue)}</div>
          <div class="stat-line"><span>ALC</span>${statPipsHtml(c.bars.alc)}</div>
          <div class="stat-line"><span>ESP</span>${statPipsHtml(c.bars.esp)}</div>
        </div>
        <div class="char-super-chip">⚡ SUPER: ${c.superMove.name}</div>
      </div>
    `;
    const choose = () => {
      audio.ensureContext();
      audio.play('uiMove');
      selectedCharId = c.id;
      renderRoster();
    };
    card.addEventListener('click', choose);
    card.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        choose();
      }
    });
    els.rosterGrid.appendChild(card);
  });

  const sel = getCharacterById(selectedCharId);
  els.selectedBanner.innerHTML = `
    <strong>${sel.name}</strong> (${sel.jpTitle}) — Super: <strong>${sel.superMove.name}</strong> · Asistencia: <em>${sel.assist.name}</em>
  `;
}

let lastAssistHeroId = null;

function updateHud(state) {
  const { charDef, hp, maxHp, superGauge, score, combo, stageLabel, assistCooldowns, paused, boss } = state;

  if (els.hudHeroName.textContent !== charDef.name) {
    els.hudHeroName.textContent = charDef.name;
    els.hudAvatarImg.src = charDef.portrait;
    els.hudAvatarFrame.style.backgroundColor = charDef.inkBg;
  }

  els.hudStageLabel.textContent = stageLabel;

  const hpPct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  els.hudHpFill.style.width = `${hpPct}%`;
  els.hudHpFill.classList.toggle('low', hpPct < 30);
  els.hudHpText.textContent = `${Math.max(0, Math.ceil(hp))}/${maxHp}`;

  els.hudSuperFill.style.width = `${superGauge}%`;
  els.hudSuperFill.classList.toggle('ready', superGauge >= 100);
  els.hudSuperText.textContent = superGauge >= 100 ? '¡LISTO!' : `${superGauge}%`;

  els.hudScore.textContent = String(score).padStart(6, '0');

  if (combo >= 2) {
    els.hudComboBadge.classList.remove('hidden');
    els.hudComboNum.textContent = String(combo);
  } else {
    els.hudComboBadge.classList.add('hidden');
  }

  // Boss HP Bar
  if (boss) {
    els.bossBarWrap.classList.remove('hidden');
    els.bossName.textContent = `☠ ${boss.name}`;
    els.bossHpFill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
  } else {
    els.bossBarWrap.classList.add('hidden');
  }

  els.btnPause.textContent = paused ? '▶ SEGUIR [P]' : '⏸ PAUSA [P]';

  // Rebuild teammate assist buttons when active hero changes
  const teammates = CHARACTERS.filter((c) => c.id !== charDef.id);
  if (lastAssistHeroId !== charDef.id) {
    lastAssistHeroId = charDef.id;
    els.hudAssistList.innerHTML = '';
    teammates.forEach((mate) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'assist-btn';
      btn.dataset.mateId = mate.id;
      btn.innerHTML = `
        <img src="${mate.portrait}" alt="${mate.name}" />
        <div class="assist-meta">
          <span class="assist-name">${mate.name}</span>
          <span class="assist-cd" data-cd-for="${mate.id}">LISTO</span>
        </div>
      `;
      btn.addEventListener('click', () => {
        audio.ensureContext();
        game.summonAssist(mate.id);
      });
      els.hudAssistList.appendChild(btn);
    });
  }

  teammates.forEach((mate) => {
    const cd = assistCooldowns[mate.id] || 0;
    const btn = els.hudAssistList.querySelector(`[data-mate-id="${mate.id}"]`);
    const cdSpan = els.hudAssistList.querySelector(`[data-cd-for="${mate.id}"]`);
    if (btn && cdSpan) {
      btn.disabled = cd > 0;
      cdSpan.textContent = cd > 0 ? `${Math.ceil(cd)}s` : 'LISTO';
    }
  });
}

function loadScores() {
  try {
    const raw = localStorage.getItem(STORAGE_SCORES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Fallback to defaults
  }
  return [...DEFAULT_SCORES];
}

function saveScoreEntry(entry) {
  const list = loadScores();
  list.push(entry);
  list.sort((a, b) => b.score - a.score);
  const trimmed = list.slice(0, 8);
  try {
    localStorage.setItem(STORAGE_SCORES_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage errors
  }
  return trimmed;
}

function renderLeaderboard() {
  const list = loadScores();
  els.leaderboardList.innerHTML = '';
  list.forEach((item, idx) => {
    const li = document.createElement('li');
    li.className = 'leaderboard-item';
    li.innerHTML = `
      <span class="lb-rank">#${idx + 1}</span>
      <span class="lb-initials">${item.initials}</span>
      <span>${item.hero} · Rango ${item.rank}</span>
      <span class="lb-score">${String(item.score).padStart(6, '0')}</span>
    `;
    els.leaderboardList.appendChild(li);
  });
}

function handleGameOver(info) {
  els.gameoverSummary.textContent = `${info.stage} · Puntos: ${info.score} · Combo máx: ${info.maxCombo} · K.O.s: ${info.kos}`;
  openModal('modal-gameover');
}

function handleVictory(info) {
  lastVictoryData = info;
  els.victorySquadStrip.innerHTML = CHARACTERS.map(
    (c) => `<img src="${c.portrait}" alt="${c.name}" style="background:${c.inkBg}" />`
  ).join('');
  els.victoryStats.innerHTML = `
    <div class="v-stat"><span>PUNTOS</span><strong>${info.score}</strong></div>
    <div class="v-stat"><span>COMBO MÁX</span><strong>${info.maxCombo}</strong></div>
    <div class="v-stat"><span>K.O.s</span><strong>${info.kos}</strong></div>
    <div class="v-stat"><span>RANGO</span><strong style="color:#d92b3a">${info.rank}</strong></div>
  `;
  els.scoreForm.classList.remove('hidden');
  openModal('modal-victory');
}

function startSelectedGame() {
  audio.ensureContext();
  audio.play('uiConfirm');
  closeModal('modal-gameover');
  closeModal('modal-victory');
  showScreen('game');
  game.startNewGame(selectedCharId);
}

// ==================== EVENTOS UI ====================
document.getElementById('btn-start-select').addEventListener('click', () => {
  audio.ensureContext();
  audio.play('uiConfirm');
  renderRoster();
  showScreen('select');
});

document.getElementById('btn-back-title').addEventListener('click', () => {
  audio.play('uiMove');
  showScreen('title');
});

document.getElementById('btn-launch-game').addEventListener('click', startSelectedGame);

document.getElementById('btn-open-controls').addEventListener('click', () => {
  audio.play('uiMove');
  openModal('modal-controls');
});

document.getElementById('btn-open-scores').addEventListener('click', () => {
  audio.play('uiMove');
  renderLeaderboard();
  openModal('modal-scores');
});

document.querySelectorAll('.modal-close').forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.play('uiMove');
    closeModal(btn.dataset.close);
  });
});

[els.btnTitleMute, els.btnGameMute].forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.toggleMute();
    syncMuteButtons();
  });
});

els.btnFilter.addEventListener('click', () => {
  filterIdx = (filterIdx + 1) % FILTERS.length;
  const f = FILTERS[filterIdx];
  els.btnFilter.textContent = f.label;
  els.canvasFrame.className = `canvas-frame filter-${f.id}`;
  audio.play('uiMove');
});

document.getElementById('btn-swap-hero').addEventListener('click', () => {
  audio.ensureContext();
  game.swapHero();
});

els.btnPause.addEventListener('click', () => {
  game.togglePause();
});

document.getElementById('btn-quit').addEventListener('click', () => {
  game.stop();
  showScreen('title');
});

document.getElementById('btn-continue').addEventListener('click', () => {
  closeModal('modal-gameover');
  game.continueAfterDefeat();
});

document.getElementById('btn-gameover-select').addEventListener('click', () => {
  closeModal('modal-gameover');
  renderRoster();
  showScreen('select');
});

document.getElementById('btn-gameover-title').addEventListener('click', () => {
  closeModal('modal-gameover');
  showScreen('title');
});

document.getElementById('btn-victory-replay').addEventListener('click', startSelectedGame);
document.getElementById('btn-victory-title').addEventListener('click', () => {
  closeModal('modal-victory');
  showScreen('title');
});

els.scoreForm.addEventListener('submit', (ev) => {
  ev.preventDefault();
  if (!lastVictoryData) return;
  const clean = (els.initialsInput.value || 'RMS').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3) || 'RMS';
  const hero = getCharacterById(lastVictoryData.charId);
  saveScoreEntry({
    initials: clean,
    hero: hero.name,
    score: lastVictoryData.score,
    rank: lastVictoryData.rank,
  });
  audio.play('pickup');
  els.scoreForm.classList.add('hidden');
  renderLeaderboard();
  openModal('modal-scores');
});

// ==================== TECLADO ====================
const BLOCK_SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab']);

window.addEventListener('keydown', (ev) => {
  if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
  if (BLOCK_SCROLL_KEYS.has(ev.code) && screens.game.classList.contains('screen-active')) {
    ev.preventDefault();
  }
  if (ev.code === 'KeyP' && screens.game.classList.contains('screen-active')) {
    game.togglePause();
    return;
  }
  audio.ensureContext();
  game.setKey(ev.code, true);
});

window.addEventListener('keyup', (ev) => {
  game.setKey(ev.code, false);
});

// ==================== CONTROLES TÁCTILES ====================
document.querySelectorAll('[data-touch]').forEach((btn) => {
  const code = `TOUCH_${btn.dataset.touch}`;
  const down = (ev) => {
    ev.preventDefault();
    audio.ensureContext();
    game.setKey(code, true);
  };
  const up = (ev) => {
    ev.preventDefault();
    game.setKey(code, false);
  };
  btn.addEventListener('pointerdown', down);
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointerleave', up);
  btn.addEventListener('pointercancel', up);
});

document.querySelectorAll('[data-action]').forEach((btn) => {
  btn.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    audio.ensureContext();
    game.triggerAction(btn.dataset.action);
  });
});

// Inicialización
syncMuteButtons();
renderCoverSpread();
renderRoster();
renderLeaderboard();
