import { CHARACTERS, getCharacterById } from './characters.js';
import { STAGES, ENEMY_TEMPLATES } from './stages.js';
import {
  drawStageBackground,
  drawProp,
  drawPickup,
  drawHero,
  drawEnemy,
  drawProjectile,
  drawParticlesAndSfx,
  drawSuperCutIn,
  drawAssistBanner,
  drawGoArrow,
} from './sprites.js';

export const CANVAS_W = 960;
export const CANVAS_H = 540;
export const LANE_MIN_Y = 342;
export const LANE_MAX_Y = 516;
const GRAVITY = 1520;

const ONOMATOPOEIA = ['¡ZAS!', '¡PUM!', '¡CRAC!', '¡BAM!', '¡PLAF!'];

export function createFighterState(charDef, x = 160, y = 430) {
  return {
    charId: charDef.id,
    x,
    y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    facing: 1,
    hp: charDef.stats.maxHp,
    maxHp: charDef.stats.maxHp,
    superGauge: 35, // empieza con algo de tinta para probar pronto
    attackTimer: 0,
    attackDuration: 0.22,
    attackCooldown: 0,
    comboStep: 0,
    comboWindow: 0,
    dashTimer: 0,
    dashCooldown: 0,
    hurtTimer: 0,
    invuln: 0,
    superTimer: 0,
    afterimages: [],
  };
}

export function computeDamage(basePower, comboStep, isAir = false) {
  const mult = isAir ? 1.25 : comboStep === 3 ? 1.65 : comboStep === 2 ? 1.2 : 1.0;
  return Math.round(basePower * mult);
}

export function calculateRank(score, maxCombo, continuesUsed) {
  const effective = score + maxCombo * 45 - continuesUsed * 1200;
  if (effective >= 12000) return 'S';
  if (effective >= 8500) return 'A';
  if (effective >= 5500) return 'B';
  return 'C';
}

export class RetroMangaGame {
  constructor(canvas, audio, assets, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.audio = audio;
    this.assets = assets; // { portraits: {id: Image}, heads: {id: Image} }
    this.callbacks = callbacks;

    this.keys = new Set();
    this.justPressed = new Set();
    this.running = false;
    this.paused = false;
    this.rafId = null;
    this.lastTime = 0;
    this.elapsed = 0;

    this.stageIndex = 0;
    this.stage = STAGES[0];
    this.cameraX = 0;
    this.cameraLockX = null;
    this.zoneIndex = 0;

    this.score = 0;
    this.combo = 0;
    this.comboDecay = 0;
    this.maxCombo = 0;
    this.continuesUsed = 0;
    this.kos = 0;

    this.hitstop = 0;
    this.shake = 0;
    this.cutIn = null;
    this.assistBanner = null;
    this.introOverlay = null;
    this.stageClearTimer = 0;
    this.bossDefeated = false;

    this.player = createFighterState(CHARACTERS[0]);
    this.charDef = CHARACTERS[0];
    this.squadOrder = CHARACTERS.map((c) => c.id);
    this.assistCooldowns = {};
    CHARACTERS.forEach((c) => {
      this.assistCooldowns[c.id] = 0;
    });
    this.assistCursor = 0;

    this.enemies = [];
    this.enemyIdSeq = 1;
    this.assists = [];
    this.props = [];
    this.pickups = [];
    this.projectiles = [];
    this.particles = [];
    this.popups = [];
  }

  startNewGame(selectedCharId) {
    this.charDef = getCharacterById(selectedCharId);
    this.stageIndex = 0;
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.continuesUsed = 0;
    this.kos = 0;
    this.paused = false;
    this.player = createFighterState(this.charDef, 150, 430);
    CHARACTERS.forEach((c) => {
      this.assistCooldowns[c.id] = 0;
    });
    this.assistCursor = 0;

    this.loadStage(0);
    this.running = true;
    this.lastTime = performance.now();
    this.audio.startBgm('battle');
    this.emitHud(true);

    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.loop(this.lastTime);
  }

  loadStage(index) {
    this.stageIndex = index;
    this.stage = STAGES[index];
    this.cameraX = 0;
    this.cameraLockX = null;
    this.zoneIndex = 0;
    this.bossDefeated = false;
    this.stageClearTimer = 0;

    this.player.x = 140;
    this.player.y = 430;
    this.player.z = 0;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.player.facing = 1;
    this.player.invuln = 1.0;

    this.enemies = [];
    this.assists = [];
    this.projectiles = [];
    this.particles = [];
    this.popups = [];
    this.pickups = [];
    this.props = this.stage.props.map((p, idx) => ({
      ...p,
      id: idx + 1,
      hp: 24,
      shake: 0,
    }));

    // Pre-chapter quick 2-panel manga intro banner
    this.introOverlay = {
      timer: 3.1,
      stage: this.stage,
      hero: this.charDef,
    };

    this.audio.startBgm('battle');
    this.emitHud(true);
  }

  continueAfterDefeat() {
    this.continuesUsed += 1;
    this.player.hp = this.player.maxHp;
    this.player.superGauge = 100;
    this.player.invuln = 2.4;
    this.player.hurtTimer = 0;
    this.paused = false;
    this.running = true;
    this.audio.play('superCutIn');
    this.audio.startBgm(this.hasActiveBoss() ? 'boss' : 'battle');
    this.spawnPopup(this.player.x, this.player.y - 90, '¡OTRA VEZ!', '#f8d24c', 36);
    this.emitHud(true);
    this.lastTime = performance.now();
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.loop(this.lastTime);
  }

  stop() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.audio.stopBgm();
  }

  togglePause() {
    if (!this.running) return false;
    this.paused = !this.paused;
    this.emitHud(true);
    return this.paused;
  }

  setKey(code, pressed) {
    if (pressed) {
      if (!this.keys.has(code)) {
        this.justPressed.add(code);
      }
      this.keys.add(code);
    } else {
      this.keys.delete(code);
    }
  }

  triggerAction(action) {
    this.justPressed.add(`ACTION_${action}`);
  }

  isHeld(codes) {
    return codes.some((c) => this.keys.has(c));
  }

  wasPressed(codes) {
    return codes.some((c) => this.justPressed.has(c));
  }

  swapHero(targetId = null) {
    if (!this.running || this.paused || this.cutIn) return;
    const currentIdx = CHARACTERS.findIndex((c) => c.id === this.charDef.id);
    const nextChar = targetId
      ? getCharacterById(targetId)
      : CHARACTERS[(currentIdx + 1) % CHARACTERS.length];
    if (nextChar.id === this.charDef.id) return;

    const hpRatio = this.player.hp / this.player.maxHp;
    this.charDef = nextChar;
    this.player.charId = nextChar.id;
    this.player.maxHp = nextChar.stats.maxHp;
    this.player.hp = Math.max(12, Math.round(hpRatio * nextChar.stats.maxHp));
    this.player.invuln = Math.max(this.player.invuln, 0.45);
    this.audio.play('uiConfirm');
    this.spawnInkBurst(this.player.x, this.player.y - 40, nextChar.themeColor, 14);
    this.spawnPopup(this.player.x, this.player.y - 98, `¡${nextChar.name}!`, '#f8d24c', 32);
    this.emitHud(true);
  }

  summonAssist(specificId = null) {
    if (!this.running || this.paused || this.cutIn) return;
    const teammates = CHARACTERS.filter((c) => c.id !== this.charDef.id);
    let chosen = null;

    if (specificId && specificId !== this.charDef.id) {
      if ((this.assistCooldowns[specificId] || 0) <= 0) {
        chosen = getCharacterById(specificId);
      }
    } else {
      for (let i = 0; i < teammates.length; i += 1) {
        const cand = teammates[(this.assistCursor + i) % teammates.length];
        if ((this.assistCooldowns[cand.id] || 0) <= 0) {
          chosen = cand;
          this.assistCursor = (this.assistCursor + i + 1) % teammates.length;
          break;
        }
      }
    }

    if (!chosen) return;
    this.assistCooldowns[chosen.id] = 7.5;
    this.audio.play(chosen.isDog ? 'bark' : 'assist');

    this.assistBanner = {
      charDef: chosen,
      timer: 1.5,
    };

    const startX = Math.max(this.cameraX + 40, this.player.x - this.player.facing * 95);
    this.assists.push({
      charDef: chosen,
      x: startX,
      y: this.player.y,
      z: 180,
      vx: this.player.facing * (chosen.isDog ? 460 : 390),
      vy: 0,
      vz: 0,
      facing: this.player.facing,
      life: 1.25,
      attackTimer: 0.9,
      attackDuration: 0.9,
      comboStep: 2,
      hitIds: new Set(),
      afterimages: [],
    });

    if (chosen.assist.type === 'ki_wave') {
      this.projectiles.push({
        x: this.player.x + this.player.facing * 24,
        y: this.player.y,
        z: 42,
        vx: this.player.facing * 520,
        vy: 0,
        radius: 30,
        damage: chosen.assist.damage,
        friendly: true,
        kind: 'ki_wave',
        age: 0,
        life: 1.2,
        hitIds: new Set(),
      });
    }

    this.spawnPopup(this.player.x, this.player.y - 102, chosen.assist.shout, chosen.themeColor, 26);
    this.emitHud(true);
  }

  triggerSuperMove() {
    if (this.player.superGauge < 100 || this.cutIn) return;
    this.player.superGauge = 0;
    this.player.invuln = 1.6;
    this.player.superTimer = 0.85;
    this.player.attackTimer = 0.7;
    this.player.attackDuration = 0.7;
    this.shake = 14;

    this.cutIn = {
      charDef: this.charDef,
      timer: 0.72,
      duration: 0.72,
      executed: false,
    };

    this.audio.play('superCutIn');
    if (this.charDef.isDog) {
      setTimeout(() => this.audio.play('bark'), 180);
    }
    this.emitHud(true);
  }

  executeSuperEffect() {
    const sm = this.charDef.superMove;
    const p = this.player;
    this.shake = 18;
    this.spawnPopup(p.x, p.y - 115, sm.sfx, '#f8d24c', 48);

    // Visual signature effect per character!
    if (sm.type === 'mega_bark') {
      for (let i = 0; i < 3; i += 1) {
        this.projectiles.push({
          x: p.x,
          y: p.y,
          z: 36,
          vx: 0,
          vy: 0,
          radius: 45 + i * 35,
          growRate: 340,
          damage: sm.damage,
          friendly: true,
          kind: 'bark_ring',
          age: 0,
          life: 0.65,
          hitIds: new Set(),
        });
      }
    } else if (sm.type === 'ink_zenith') {
      [-1, 1].forEach((dir) => {
        for (let row = -1; row <= 1; row += 1) {
          this.projectiles.push({
            x: p.x + dir * 20,
            y: Math.max(LANE_MIN_Y, Math.min(LANE_MAX_Y, p.y + row * 48)),
            z: 42,
            vx: dir * 610,
            vy: 0,
            radius: 34,
            damage: sm.damage,
            friendly: true,
            kind: 'ki_wave',
            age: 0,
            life: 1.1,
            hitIds: new Set(),
          });
        }
      });
    } else if (sm.type === 'hurricane') {
      p.vx = p.facing * 520;
      p.dashTimer = 0.42;
    } else if (sm.type === 'frost_slam') {
      this.particles.push({
        x: p.x,
        y: p.y,
        z: 8,
        vx: 0,
        vy: 0,
        size: 160,
        color: '#1c6596',
        ring: true,
        life: 0.45,
        maxLife: 0.45,
      });
    }

    // Immediate heavy screen-wide impact on enemies on screen!
    this.enemies.forEach((e) => {
      if (Math.abs(e.x - this.cameraX - CANVAS_W / 2) <= CANVAS_W * 0.62) {
        this.damageEnemy(e, sm.damage, p.facing * 260, 290, true);
      }
    });
    this.props.forEach((prop) => {
      if (Math.abs(prop.x - p.x) < 260) {
        this.damageProp(prop, 30);
      }
    });
  }

  hasActiveBoss() {
    return this.enemies.some((e) => e.isBoss && e.hp > 0);
  }

  loop(now) {
    if (!this.running) return;
    const dt = Math.min(0.04, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (!this.paused) {
      this.update(dt);
    }
    this.render();
    this.justPressed.clear();

    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  update(dt) {
    this.elapsed += dt;

    // Quick chapter intro overlay (skip with any action key)
    if (this.introOverlay) {
      this.introOverlay.timer -= dt;
      if (
        this.introOverlay.timer <= 0 ||
        this.wasPressed(['KeyJ', 'KeyZ', 'Space', 'Enter', 'ACTION_attack', 'ACTION_jump'])
      ) {
        this.introOverlay = null;
      }
      return;
    }

    // Dramatic Super Cut-In freeze!
    if (this.cutIn) {
      this.cutIn.timer -= dt;
      if (this.cutIn.timer <= 0.14 && !this.cutIn.executed) {
        this.cutIn.executed = true;
        this.executeSuperEffect();
      }
      if (this.cutIn.timer <= 0) {
        this.cutIn = null;
      }
      return;
    }

    // Hitstop micro-freeze for crunchy arcade impact
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      return;
    }

    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 42);
    }

    if (this.assistBanner) {
      this.assistBanner.timer -= dt;
      if (this.assistBanner.timer <= 0) this.assistBanner = null;
    }

    if (this.comboDecay > 0) {
      this.comboDecay -= dt;
      if (this.comboDecay <= 0) {
        this.combo = 0;
      }
    }

    // Assist cooldowns
    Object.keys(this.assistCooldowns).forEach((id) => {
      if (this.assistCooldowns[id] > 0) {
        this.assistCooldowns[id] = Math.max(0, this.assistCooldowns[id] - dt);
      }
    });

    this.updatePlayer(dt);
    this.updateZoneSpawns();
    this.updateAssists(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updatePickups(dt);
    this.updateParticles(dt);
    this.updateCamera(dt);

    // Stage Clear sequence
    if (this.bossDefeated) {
      this.stageClearTimer -= dt;
      if (this.stageClearTimer <= 0) {
        if (this.stageIndex + 1 < STAGES.length) {
          this.score += 1000;
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 35);
          this.loadStage(this.stageIndex + 1);
        } else {
          this.score += 2500;
          this.stop();
          const rank = calculateRank(this.score, this.maxCombo, this.continuesUsed);
          if (this.callbacks.onVictory) {
            this.callbacks.onVictory({
              score: this.score,
              maxCombo: this.maxCombo,
              kos: this.kos,
              continuesUsed: this.continuesUsed,
              rank,
              charId: this.charDef.id,
            });
          }
          return;
        }
      }
    }

    this.emitHud(false);
  }

  updatePlayer(dt) {
    const p = this.player;
    const stats = this.charDef.stats;

    p.attackTimer = Math.max(0, p.attackTimer - dt);
    p.attackCooldown = Math.max(0, p.attackCooldown - dt);
    p.comboWindow = Math.max(0, p.comboWindow - dt);
    p.dashTimer = Math.max(0, p.dashTimer - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.hurtTimer = Math.max(0, p.hurtTimer - dt);
    p.invuln = Math.max(0, p.invuln - dt);
    p.superTimer = Math.max(0, p.superTimer - dt);

    // Afterimages decay
    p.afterimages.forEach((a) => {
      a.alpha -= dt * 3.8;
    });
    p.afterimages = p.afterimages.filter((a) => a.alpha > 0);

    // Hotkeys for Swap, Assist, Super
    if (this.wasPressed(['KeyQ', 'Tab', 'ACTION_swap'])) {
      this.swapHero();
    }
    if (this.wasPressed(['KeyU', 'KeyC', 'ACTION_assist'])) {
      this.summonAssist();
    }
    if (this.wasPressed(['KeyL', 'KeyX', 'ACTION_super'])) {
      this.triggerSuperMove();
      if (this.cutIn) return;
    }

    // Movement input
    let ix = 0;
    let iy = 0;
    if (this.isHeld(['ArrowLeft', 'KeyA', 'TOUCH_left'])) ix -= 1;
    if (this.isHeld(['ArrowRight', 'KeyD', 'TOUCH_right'])) ix += 1;
    if (this.isHeld(['ArrowUp', 'KeyW', 'TOUCH_up'])) iy -= 1;
    if (this.isHeld(['ArrowDown', 'KeyS', 'TOUCH_down'])) iy += 1;

    if (p.hurtTimer <= 0) {
      if (p.dashTimer > 0) {
        p.afterimages.push({ x: p.x, y: p.y, z: p.z, facing: p.facing, alpha: 0.9 });
      } else {
        const len = Math.hypot(ix, iy) || 1;
        const speedMult = p.attackTimer > 0 && p.z === 0 ? 0.25 : 1;
        p.vx = (ix / len) * stats.speed * speedMult;
        p.vy = (iy / len) * stats.speed * 0.68 * speedMult;
        if (ix !== 0) p.facing = ix > 0 ? 1 : -1;
      }

      // Dash (Shift / B)
      if (this.wasPressed(['ShiftLeft', 'ShiftRight', 'KeyB', 'ACTION_dash']) && p.dashCooldown <= 0) {
        p.dashTimer = 0.18;
        p.dashCooldown = 0.55;
        p.invuln = Math.max(p.invuln, 0.22);
        p.vx = p.facing * stats.speed * 2.35;
        p.vy = iy * stats.speed * 0.5;
        this.audio.play('dash');
        this.spawnInkBurst(p.x, p.y - 10, '#141218', 6);
      }

      // Jump (K / Space)
      if (this.wasPressed(['KeyK', 'Space', 'ACTION_jump']) && p.z <= 0) {
        p.vz = stats.jumpForce;
        this.audio.play('jump');
        this.spawnInkBurst(p.x, p.y, '#d9ccb8', 5);
      }

      // Attack 3-hit combo (J / Z)
      if (this.wasPressed(['KeyJ', 'KeyZ', 'ACTION_attack']) && p.attackCooldown <= 0) {
        this.performPlayerAttack();
      }
    } else {
      p.vx *= 0.88;
      p.vy *= 0.88;
    }

    // Apply physics
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.z > 0 || p.vz !== 0) {
      p.z += p.vz * dt;
      p.vz -= GRAVITY * dt;
      if (p.z <= 0) {
        p.z = 0;
        p.vz = 0;
      }
    }

    // Clamp to arena & camera lock bounds
    const minX = (this.cameraLockX !== null ? this.cameraLockX : this.cameraX) + 34;
    const maxX =
      this.cameraLockX !== null
        ? this.cameraLockX + CANVAS_W - 34
        : this.stage.length - 36;
    p.x = Math.max(minX, Math.min(maxX, p.x));
    p.y = Math.max(LANE_MIN_Y, Math.min(LANE_MAX_Y, p.y));
  }

  performPlayerAttack() {
    const p = this.player;
    const stats = this.charDef.stats;
    const isAir = p.z > 10;

    if (p.comboWindow > 0 && !isAir) {
      p.comboStep = (p.comboStep % 3) + 1;
    } else {
      p.comboStep = 1;
    }

    p.attackDuration = p.comboStep === 3 ? 0.28 : 0.19;
    p.attackTimer = p.attackDuration;
    p.attackCooldown = p.comboStep === 3 ? stats.comboCooldown + 0.12 : stats.comboCooldown;
    p.comboWindow = 0.62;

    if (this.charDef.isDog && p.comboStep === 3) {
      this.audio.play('bark');
    } else {
      this.audio.play(p.comboStep === 3 ? 'hitHeavy' : 'hitLight');
    }

    // Step forward slightly on combo
    p.x += p.facing * (p.comboStep === 3 ? 16 : 8);

    const damage = computeDamage(stats.power, p.comboStep, isAir);
    const reach = stats.range + (p.comboStep === 3 ? 16 : 0);
    let landed = false;

    this.enemies.forEach((e) => {
      const dx = (e.x - p.x) * p.facing;
      const dy = Math.abs(e.y - p.y);
      if (dx >= -24 && dx <= reach + e.radius && dy <= 42) {
        const kb = p.comboStep === 3 || isAir ? 220 : 85;
        const launch = p.comboStep === 3 ? 210 : isAir ? 120 : 0;
        this.damageEnemy(e, damage, p.facing * kb, launch, p.comboStep === 3);
        landed = true;
      }
    });

    this.props.forEach((prop) => {
      const dx = (prop.x - p.x) * p.facing;
      const dy = Math.abs(prop.y - p.y);
      if (dx >= -20 && dx <= reach + 24 && dy <= 42) {
        this.damageProp(prop, damage);
        landed = true;
      }
    });

    if (landed) {
      this.hitstop = p.comboStep === 3 ? 0.055 : 0.025;
      p.superGauge = Math.min(100, p.superGauge + (p.comboStep === 3 ? 12 : 7));
    }
  }

  damageEnemy(e, amount, knockVx, launchVz = 0, heavy = false) {
    if (e.hp <= 0) return;
    e.hp -= amount;
    e.hurtTimer = heavy ? 0.34 : 0.2;
    e.telegraphTimer = 0;
    e.attackTimer = 0;
    e.vx = knockVx;
    if (launchVz > 0) e.vz = Math.max(e.vz, launchVz);

    this.combo += 1;
    this.comboDecay = 2.6;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    this.score += amount * 4 + this.combo * 8;

    this.shake = Math.max(this.shake, heavy ? 8 : 3.5);
    this.audio.play(heavy ? 'hitHeavy' : 'hitLight');

    const sfxText = this.charDef.isDog && heavy
      ? '¡GUAU!'
      : ONOMATOPOEIA[Math.floor(Math.random() * ONOMATOPOEIA.length)];
    this.spawnPopup(
      e.x + (Math.random() - 0.5) * 24,
      e.y - e.z - 68,
      sfxText,
      heavy ? '#f8d24c' : '#ffffff',
      heavy ? 32 : 24
    );
    this.spawnInkBurst(e.x, e.y - e.z - 42, heavy ? '#d92b3a' : '#141218', heavy ? 12 : 6);

    if (e.hp <= 0) {
      this.kos += 1;
      this.score += e.score;
      this.player.superGauge = Math.min(100, this.player.superGauge + 14);
      this.audio.play('ko');
      this.hitstop = e.isBoss ? 0.16 : 0.05;
      this.shake = e.isBoss ? 18 : 9;
      this.spawnPopup(e.x, e.y - 84, '¡K.O.!!', '#d92b3a', e.isBoss ? 52 : 34);
      this.spawnInkBurst(e.x, e.y - 40, '#141218', e.isBoss ? 28 : 14);

      // Chance to drop food or ink
      if (!e.isBoss && Math.random() < 0.22) {
        this.pickups.push({
          x: e.x,
          y: e.y,
          kind: Math.random() < 0.65 ? 'ramen' : 'ink',
          life: 16,
        });
      }

      if (e.isBoss) {
        // Clear leftover minions dramatically!
        this.enemies.forEach((other) => {
          if (other !== e && other.hp > 0) {
            other.hp = 0;
            this.spawnInkBurst(other.x, other.y - 36, '#141218', 10);
          }
        });
        this.bossDefeated = true;
        this.stageClearTimer = 2.6;
        this.audio.stopBgm();
        this.audio.play('stageClear');
        this.spawnPopup(this.cameraX + CANVAS_W / 2, 230, '¡CAPÍTULO COMPLETADO!', '#f8d24c', 44);
      }
    }
  }

  damageProp(prop, amount) {
    prop.hp -= amount;
    prop.shake = 0.2;
    this.audio.play('hitLight');
    this.spawnInkBurst(prop.x, prop.y - 24, '#d49a52', 7);
    if (prop.hp <= 0) {
      this.score += 100;
      this.spawnPopup(prop.x, prop.y - 54, '¡CRAC!', '#f5efe2', 26);
      this.pickups.push({
        x: prop.x,
        y: prop.y,
        kind: prop.drop || 'ramen',
        life: 18,
      });
    }
    this.props = this.props.filter((p) => p.hp > 0);
  }

  updateZoneSpawns() {
    if (this.cameraLockX !== null) {
      if (this.enemies.length === 0 && !this.bossDefeated) {
        this.cameraLockX = null;
        this.zoneIndex += 1;
        this.spawnPopup(this.cameraX + CANVAS_W * 0.72, 220, '¡ZONA DESPEJADA!', '#f8d24c', 34);
      }
      return;
    }

    const nextZone = this.stage.zones[this.zoneIndex];
    if (!nextZone) return;

    if (this.player.x >= nextZone.triggerX) {
      this.cameraLockX = nextZone.lockX;
      nextZone.enemies.forEach((spec, idx) => {
        const tpl = ENEMY_TEMPLATES[spec.type];
        const spawnX =
          spec.side === 'left'
            ? nextZone.lockX - 40 - idx * 35
            : nextZone.lockX + CANVAS_W + 40 + idx * 35;
        this.enemies.push({
          id: this.enemyIdSeq++,
          type: spec.type,
          ...tpl,
          hp: tpl.maxHp,
          x: spawnX,
          y: spec.y,
          z: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          facing: spec.side === 'left' ? 1 : -1,
          hurtTimer: 0,
          telegraphTimer: 0,
          attackTimer: 0,
          aiCooldown: 0.6 + Math.random() * 0.6,
        });
      });

      if (nextZone.isBoss) {
        this.audio.startBgm('boss');
        this.shake = 10;
        this.spawnPopup(
          nextZone.lockX + CANVAS_W / 2,
          210,
          `¡JEFE: ${nextZone.bossName}!`,
          '#d92b3a',
          40
        );
      }
    }
  }

  updateAssists(dt) {
    this.assists.forEach((a) => {
      a.life -= dt;
      if (a.z > 0) {
        a.z = Math.max(0, a.z - 620 * dt);
      } else {
        a.x += a.vx * dt;
        a.afterimages.push({ x: a.x, y: a.y, z: a.z, facing: a.facing, alpha: 0.8 });
        a.afterimages.forEach((im) => {
          im.alpha -= dt * 4;
        });
        a.afterimages = a.afterimages.filter((im) => im.alpha > 0);

        // Hit enemies along assist path
        this.enemies.forEach((e) => {
          if (a.hitIds.has(e.id)) return;
          if (Math.abs(e.x - a.x) < 64 && Math.abs(e.y - a.y) < 58) {
            a.hitIds.add(e.id);
            this.damageEnemy(e, a.charDef.assist.damage, a.facing * 200, 180, true);
          }
        });
      }
    });
    this.assists = this.assists.filter((a) => a.life > 0);
  }

  updateEnemies(dt) {
    const p = this.player;

    this.enemies.forEach((e) => {
      e.hurtTimer = Math.max(0, e.hurtTimer - dt);
      e.attackTimer = Math.max(0, e.attackTimer - dt);
      e.aiCooldown = Math.max(0, e.aiCooldown - dt);

      if (e.z > 0 || e.vz !== 0) {
        e.z += e.vz * dt;
        e.vz -= GRAVITY * dt;
        if (e.z <= 0) {
          e.z = 0;
          e.vz = 0;
        }
      }

      if (e.hurtTimer > 0) {
        e.x += e.vx * dt;
        e.vx *= 0.86;
        return;
      }

      // Telegraphing an attack
      if (e.telegraphTimer > 0) {
        e.telegraphTimer -= dt;
        if (e.telegraphTimer <= 0) {
          e.attackTimer = 0.26;
          e.aiCooldown = e.isBoss ? 1.05 : 1.35;
          if (e.ranged && (e.type === 'drone' || Math.abs(p.x - e.x) > 120)) {
            const dir = p.x >= e.x ? 1 : -1;
            this.projectiles.push({
              x: e.x + dir * 24,
              y: e.y,
              z: 42,
              vx: dir * (e.isBoss ? 360 : 280),
              vy: 0,
              radius: 14,
              damage: e.damage,
              friendly: false,
              kind: 'ink_bolt',
              age: 0,
              life: 2.2,
              hitIds: new Set(),
            });
            // Sensei Mancha fires a triple fan on low HP!
            if (e.type === 'boss3' && e.hp < e.maxHp * 0.55) {
              [-65, 65].forEach((vy) => {
                this.projectiles.push({
                  x: e.x + dir * 24,
                  y: e.y,
                  z: 42,
                  vx: dir * 310,
                  vy,
                  radius: 14,
                  damage: e.damage,
                  friendly: false,
                  kind: 'ink_bolt',
                  age: 0,
                  life: 2.0,
                  hitIds: new Set(),
                });
              });
            }
          } else {
            // Melee strike check
            const dx = (p.x - e.x) * e.facing;
            const dy = Math.abs(p.y - e.y);
            if (dx >= -18 && dx <= e.range + 22 && dy <= 38 && p.z < 46) {
              this.damagePlayer(e.damage, e.facing * 170);
            }
          }
        }
        return;
      }

      // Chase AI
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      e.facing = dx >= 0 ? 1 : -1;

      const desiredDist = e.ranged ? 210 : e.range - 12;
      let moveX = 0;
      let moveY = 0;

      if (Math.abs(dx) > desiredDist) {
        moveX = Math.sign(dx) * e.speed;
      } else if (e.ranged && Math.abs(dx) < 120) {
        moveX = -Math.sign(dx) * e.speed * 0.65;
      }
      if (Math.abs(dy) > 16) {
        moveY = Math.sign(dy) * e.speed * 0.62;
      }

      e.vx = moveX;
      e.vy = moveY;
      e.x += e.vx * dt;
      e.y = Math.max(LANE_MIN_Y, Math.min(LANE_MAX_Y, e.y + e.vy * dt));

      // Trigger attack telegraph when in range
      if (e.aiCooldown <= 0 && Math.abs(dy) <= 32 && Math.abs(dx) <= (e.ranged ? 340 : e.range + 10)) {
        e.telegraphTimer = e.isBoss ? 0.34 : 0.42;
        e.vx = 0;
        e.vy = 0;
      }
    });

    this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  damagePlayer(amount, knockVx) {
    const p = this.player;
    if (p.invuln > 0 || p.hp <= 0) return;

    p.hp = Math.max(0, p.hp - amount);
    p.hurtTimer = 0.28;
    p.invuln = 0.85;
    p.vx = knockVx;
    p.superGauge = Math.min(100, p.superGauge + 10);
    this.combo = 0;
    this.shake = 10;
    this.audio.play('playerHurt');
    this.spawnPopup(p.x, p.y - 95, `-${amount}`, '#d92b3a', 30);
    this.spawnInkBurst(p.x, p.y - 45, '#d92b3a', 10);

    if (p.hp <= 0) {
      this.stop();
      this.audio.play('gameOver');
      if (this.callbacks.onGameOver) {
        this.callbacks.onGameOver({
          score: this.score,
          maxCombo: this.maxCombo,
          kos: this.kos,
          stage: this.stage.chapterLabel,
          charId: this.charDef.id,
        });
      }
    }
  }

  updateProjectiles(dt) {
    const p = this.player;
    this.projectiles.forEach((proj) => {
      proj.age += dt;
      proj.life -= dt;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      if (proj.growRate) {
        proj.radius += proj.growRate * dt;
      }

      if (proj.friendly) {
        this.enemies.forEach((e) => {
          if (proj.hitIds.has(e.id)) return;
          const dist = Math.hypot(e.x - proj.x, (e.y - proj.y) * 1.4);
          if (dist <= proj.radius + e.radius) {
            proj.hitIds.add(e.id);
            const dir = proj.vx !== 0 ? Math.sign(proj.vx) : Math.sign(e.x - proj.x) || 1;
            this.damageEnemy(e, proj.damage, dir * 180, 140, true);
          }
        });
      } else {
        const dist = Math.hypot(p.x - proj.x, (p.y - proj.y) * 1.4);
        if (dist <= proj.radius + 24 && p.z < 50) {
          proj.life = 0;
          this.damagePlayer(proj.damage, Math.sign(proj.vx || 1) * 140);
        }
      }
    });
    this.projectiles = this.projectiles.filter((proj) => proj.life > 0);
  }

  updatePickups(dt) {
    const p = this.player;
    this.pickups.forEach((item) => {
      item.life -= dt;
      if (Math.hypot(item.x - p.x, item.y - p.y) < 44) {
        item.life = 0;
        this.audio.play('pickup');
        if (item.kind === 'ramen') {
          p.hp = Math.min(p.maxHp, p.hp + 38);
          this.spawnPopup(p.x, p.y - 94, '+38 RAMEN!', '#28a745', 28);
        } else {
          p.superGauge = Math.min(100, p.superGauge + 50);
          this.spawnPopup(p.x, p.y - 94, '+50% TINTA!', '#e59f24', 28);
        }
      }
    });
    this.pickups = this.pickups.filter((i) => i.life > 0);
  }

  updateParticles(dt) {
    this.props.forEach((pr) => {
      if (pr.shake > 0) pr.shake -= dt;
    });

    this.particles.forEach((pt) => {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.vz !== undefined) {
        pt.z = Math.max(0, (pt.z || 0) + pt.vz * dt);
        pt.vz -= 680 * dt;
      }
    });
    this.particles = this.particles.filter((pt) => pt.life > 0);

    this.popups.forEach((pop) => {
      pop.life -= dt;
      pop.y -= 34 * dt;
    });
    this.popups = this.popups.filter((pop) => pop.life > 0);
  }

  updateCamera(dt) {
    const targetX =
      this.cameraLockX !== null
        ? this.cameraLockX
        : Math.max(0, Math.min(this.stage.length - CANVAS_W, this.player.x - CANVAS_W * 0.36));
    this.cameraX += (targetX - this.cameraX) * Math.min(1, dt * 6);
  }

  spawnInkBurst(x, y, color, count = 8) {
    for (let i = 0; i < count; i += 1) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 180;
      this.particles.push({
        x,
        y,
        z: 18,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.5,
        vz: 90 + Math.random() * 140,
        size: 3 + Math.random() * 5,
        color,
        life: 0.28 + Math.random() * 0.25,
        maxLife: 0.5,
      });
    }
  }

  spawnPopup(x, y, text, color = '#f8d24c', size = 28) {
    this.popups.push({
      x,
      y,
      text,
      color,
      size,
      angle: (Math.random() - 0.5) * 0.28,
      life: 0.72,
      maxLife: 0.72,
    });
  }

  emitHud(force = false) {
    if (!this.callbacks.onHudUpdate) return;
    if (!force && Math.floor(this.elapsed * 30) === this._lastHudTick) return;
    this._lastHudTick = Math.floor(this.elapsed * 30);

    const boss = this.enemies.find((e) => e.isBoss);
    this.callbacks.onHudUpdate({
      charDef: this.charDef,
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      superGauge: Math.round(this.player.superGauge),
      score: this.score,
      combo: this.combo,
      stageLabel: `${this.stage.chapterLabel}: ${this.stage.title}`,
      assistCooldowns: { ...this.assistCooldowns },
      paused: this.paused,
      boss: boss ? { name: boss.name, hp: boss.hp, maxHp: boss.maxHp } : null,
    });
  }

  render() {
    const ctx = this.ctx;
    ctx.save();

    if (this.shake > 0) {
      ctx.translate(
        (Math.random() - 0.5) * this.shake,
        (Math.random() - 0.5) * this.shake
      );
    }

    drawStageBackground(ctx, this.stage, this.cameraX, CANVAS_W, CANVAS_H, this.elapsed);

    // Y-depth sorted drawable list (2.5D arcade beat-'em-up layering)
    const drawList = [];
    this.props.forEach((pr) =>
      drawList.push({ y: pr.y, fn: () => drawProp(ctx, pr, this.cameraX) })
    );
    this.pickups.forEach((item) =>
      drawList.push({ y: item.y, fn: () => drawPickup(ctx, item, this.cameraX, this.elapsed) })
    );
    this.enemies.forEach((e) =>
      drawList.push({ y: e.y, fn: () => drawEnemy(ctx, e, this.cameraX, this.elapsed) })
    );
    this.assists.forEach((a) =>
      drawList.push({
        y: a.y,
        fn: () =>
          drawHero(
            ctx,
            a,
            a.charDef,
            this.assets.heads[a.charDef.id],
            this.cameraX,
            this.elapsed,
            true
          ),
      })
    );
    drawList.push({
      y: this.player.y,
      fn: () =>
        drawHero(
          ctx,
          this.player,
          this.charDef,
          this.assets.heads[this.charDef.id],
          this.cameraX,
          this.elapsed,
          false
        ),
    });

    drawList.sort((a, b) => a.y - b.y);
    drawList.forEach((item) => item.fn());

    this.projectiles.forEach((proj) => drawProjectile(ctx, proj, this.cameraX));
    drawParticlesAndSfx(ctx, this.particles, this.popups, this.cameraX);

    // Classic Arcade GO -> Arrow when zone cleared!
    if (this.cameraLockX === null && this.enemies.length === 0 && !this.bossDefeated && !this.introOverlay) {
      drawGoArrow(ctx, CANVAS_W, this.elapsed);
    }

    // Assist comic banner
    if (this.assistBanner) {
      drawAssistBanner(
        ctx,
        this.assistBanner,
        this.assets.portraits[this.assistBanner.charDef.id],
        CANVAS_W
      );
    }

    // Dramatic Super Cut-In!
    if (this.cutIn) {
      drawSuperCutIn(
        ctx,
        this.cutIn,
        this.assets.portraits[this.cutIn.charDef.id],
        CANVAS_W,
        CANVAS_H
      );
    }

    // Pre-chapter Manga Intro Strip
    if (this.introOverlay) {
      this.renderChapterIntro(ctx);
    }

    // Pause Overlay
    if (this.paused) {
      ctx.fillStyle = 'rgba(20, 18, 24, 0.7)';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.fillStyle = '#f5efe2';
      ctx.strokeStyle = '#141218';
      ctx.lineWidth = 8;
      ctx.font = '900 72px "Bangers", Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText('PAUSA', CANVAS_W / 2, CANVAS_H / 2);
      ctx.fillText('PAUSA', CANVAS_W / 2, CANVAS_H / 2);
      ctx.font = '700 20px "Chakra Petch", sans-serif';
      ctx.fillText('Pulsa P o el botón PAUSA para continuar', CANVAS_W / 2, CANVAS_H / 2 + 44);
    }

    ctx.restore();
  }

  renderChapterIntro(ctx) {
    const { stage, hero } = this.introOverlay;
    const portrait = this.assets.portraits[hero.id];

    ctx.save();
    ctx.fillStyle = 'rgba(20, 18, 24, 0.8)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Left Manga Panel: Chapter Card
    ctx.fillStyle = '#f5efe2';
    ctx.strokeStyle = '#141218';
    ctx.lineWidth = 6;
    ctx.fillRect(54, 96, 440, 336);
    ctx.strokeRect(54, 96, 440, 336);

    ctx.fillStyle = stage.palette.accent;
    ctx.fillRect(72, 114, 190, 34);
    ctx.fillStyle = '#f5efe2';
    ctx.font = '900 18px "Chakra Petch", sans-serif';
    ctx.fillText(stage.chapterLabel, 86, 138);

    ctx.fillStyle = '#141218';
    ctx.font = '900 54px "Bangers", Impact, sans-serif';
    ctx.fillText(stage.title, 74, 212);

    ctx.font = '700 18px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#474350';
    ctx.fillText(stage.subtitle, 74, 246);

    ctx.fillStyle = '#141218';
    ctx.font = '700 18px "Chakra Petch", sans-serif';
    this.wrapText(ctx, stage.introBanner, 74, 294, 396, 26);

    ctx.fillStyle = '#d92b3a';
    ctx.font = '900 16px "Chakra Petch", sans-serif';
    ctx.fillText('PULSA ATAQUE O ESPACIO PARA SALTAR →', 74, 408);

    // Right Manga Panel: Hero Portrait + Speech Bubble
    ctx.fillStyle = hero.inkBg;
    ctx.fillRect(514, 96, 392, 336);
    ctx.strokeRect(514, 96, 392, 336);

    if (portrait && portrait.complete && portrait.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(517, 99, 386, 330);
      ctx.clip();
      const targetH = 265;
      const ratio = portrait.naturalWidth / portrait.naturalHeight;
      const targetW = targetH * ratio;
      ctx.drawImage(portrait, 710 - targetW / 2, 174, targetW, targetH);
      ctx.restore();
    }

    // Speech bubble
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(532, 112, 356, 72, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#141218';
    ctx.font = '700 15px "Chakra Petch", sans-serif';
    this.wrapText(ctx, hero.introLine, 548, 138, 324, 21);

    ctx.restore();
  }

  wrapText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = text.split(' ');
    let line = '';
    let cy = y;
    words.forEach((word) => {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, cy);
        line = word;
        cy += lineHeight;
      } else {
        line = test;
      }
    });
    if (line) ctx.fillText(line, x, cy);
  }
}
