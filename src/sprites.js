/**
 * Renderizador Canvas 2D estilo Retro Manga (16-bit + tinta japonesa + tramas halftone).
 */

const INK = '#141218';
const PAPER = '#f5efe2';

let cachedHalftoneLight = null;
let cachedHalftoneDark = null;

function getHalftonePattern(ctx, dark = false) {
  if (dark && cachedHalftoneDark) return cachedHalftoneDark;
  if (!dark && cachedHalftoneLight) return cachedHalftoneLight;
  if (typeof document === 'undefined') return null;

  const tile = document.createElement('canvas');
  tile.width = 10;
  tile.height = 10;
  const tctx = tile.getContext('2d');
  tctx.fillStyle = dark ? 'rgba(20, 18, 24, 0.22)' : 'rgba(20, 18, 24, 0.09)';
  tctx.beginPath();
  tctx.arc(3, 3, dark ? 2.1 : 1.4, 0, Math.PI * 2);
  tctx.arc(8, 8, dark ? 2.1 : 1.4, 0, Math.PI * 2);
  tctx.fill();

  const pat = ctx.createPattern(tile, 'repeat');
  if (dark) cachedHalftoneDark = pat;
  else cachedHalftoneLight = pat;
  return pat;
}

export function drawSpeedlines(ctx, w, h, cx, cy, time, color = 'rgba(20,18,24,0.22)', count = 42) {
  ctx.save();
  ctx.strokeStyle = color;
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + Math.sin(time * 9 + i) * 0.03;
    const inner = 95 + ((i * 37) % 90);
    const outer = Math.max(w, h) * 0.85;
    ctx.lineWidth = i % 3 === 0 ? 4.5 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawStageBackground(ctx, stage, cameraX, w, h, time) {
  const { palette, theme } = stage;

  // Sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, 315);
  skyGrad.addColorStop(0, palette.skyTop);
  skyGrad.addColorStop(1, palette.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, 325);

  // Manga halftone dots over upper sky
  const ht = getHalftonePattern(ctx, false);
  if (ht) {
    ctx.save();
    ctx.fillStyle = ht;
    ctx.fillRect(0, 0, w, 240);
    ctx.restore();
  }

  // Sun / Manga Moon / Manuscript Nib Emblem
  ctx.save();
  if (theme === 'alley') {
    const sunX = 720 - cameraX * 0.06;
    ctx.fillStyle = '#fff5dc';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(sunX, 118, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (theme === 'rooftop') {
    const sunX = 640 - cameraX * 0.05;
    ctx.fillStyle = '#f8d27a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(sunX, 125, 68, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Final manga studio: floating diagonal storyboard frames & radial speedlines
    drawSpeedlines(ctx, w, 320, w * 0.5, 160, time * 0.25, 'rgba(20,18,24,0.08)', 30);
    for (let i = 0; i < 6; i += 1) {
      const fx = ((i * 340 - cameraX * 0.18) % (w + 360) + (w + 360)) % (w + 360) - 180;
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#ede4d3';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.fillRect(fx, 44 + (i % 2) * 28, 175, 110);
      ctx.strokeRect(fx, 44 + (i % 2) * 28, 175, 110);
      ctx.fillStyle = INK;
      ctx.font = '900 22px "Bangers", Impact, sans-serif';
      ctx.fillText(i % 2 === 0 ? 'ゴゴゴ' : 'ドーン!!', fx + 36, 108 + (i % 2) * 28);
    }
  }
  ctx.restore();

  // Far parallax skyline
  ctx.save();
  const farScroll = cameraX * 0.22;
  ctx.fillStyle = palette.buildingFar;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  for (let i = -1; i < 12; i += 1) {
    const bx = i * 140 - (farScroll % 140);
    const bh = 120 + ((i * 47 + stage.id * 31) % 95);
    const by = 320 - bh;
    ctx.fillRect(bx, by, 128, bh);
    ctx.strokeRect(bx, by, 128, bh);

    // Lit comic windows
    ctx.fillStyle = theme === 'manga_studio' ? '#f5efe2' : '#f7d58b';
    for (let wy = by + 16; wy < 295; wy += 26) {
      for (let wx = bx + 16; wx < bx + 106; wx += 28) {
        if ((wx + wy + i) % 3 !== 0) {
          ctx.fillRect(wx, wy, 14, 14);
        }
      }
    }
    ctx.fillStyle = palette.buildingFar;
  }
  ctx.restore();

  // Midground retro Japanese street / rooftop / studio structures
  ctx.save();
  const midScroll = cameraX * 0.55;
  for (let i = -1; i < 10; i += 1) {
    const sx = i * 240 - (midScroll % 240);
    if (theme === 'alley') {
      // Retro Arcade & Ramen Shopfronts
      ctx.fillStyle = i % 2 === 0 ? '#ebe1ce' : '#d5c7b2';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.fillRect(sx, 175, 224, 148);
      ctx.strokeRect(sx, 175, 224, 148);

      // Shop window & sliding wooden door
      ctx.fillStyle = i % 2 === 0 ? '#324869' : '#4a3540';
      ctx.fillRect(sx + 16, 246, 86, 60);
      ctx.strokeRect(sx + 16, 246, 86, 60);
      ctx.fillStyle = 'rgba(248, 210, 76, 0.35)';
      ctx.fillRect(sx + 22, 252, 26, 48);
      // Sliding door / noren curtain
      ctx.fillStyle = '#5c412d';
      ctx.fillRect(sx + 114, 244, 52, 78);
      ctx.strokeRect(sx + 114, 244, 52, 78);
      ctx.fillStyle = i % 2 === 0 ? '#1d5ba6' : '#d92b3a';
      ctx.fillRect(sx + 114, 244, 24, 26);
      ctx.strokeRect(sx + 114, 244, 24, 26);
      ctx.fillRect(sx + 142, 244, 24, 26);
      ctx.strokeRect(sx + 142, 244, 24, 26);

      // Striped awning
      for (let k = 0; k < 6; k += 1) {
        ctx.fillStyle = k % 2 === 0 ? palette.accent : PAPER;
        ctx.fillRect(sx + 8 + k * 34, 214, 34, 22);
        ctx.strokeRect(sx + 8 + k * 34, 214, 34, 22);
      }

      // Vertical Japanese manga sign
      ctx.fillStyle = i % 2 === 0 ? '#1d5ba6' : '#d92b3a';
      ctx.fillRect(sx + 174, 134, 38, 120);
      ctx.strokeRect(sx + 174, 134, 38, 120);
      ctx.fillStyle = PAPER;
      ctx.font = 'bold 18px sans-serif';
      const chars = i % 2 === 0 ? ['マ', 'ン', 'ガ', '堂'] : ['ラ', 'ー', 'メ', 'ン'];
      chars.forEach((ch, idx) => ctx.fillText(ch, sx + 184, 158 + idx * 24));

      // Lantern swinging gently
      const sway = Math.sin(time * 2.5 + i) * 3;
      ctx.fillStyle = '#e59f24';
      ctx.beginPath();
      ctx.ellipse(sx + 48 + sway, 254, 14, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (theme === 'rooftop') {
      // Rooftop fence, water tower & comic billboard
      ctx.fillStyle = '#333747';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.fillRect(sx + 18, 192, 165, 92);
      ctx.strokeRect(sx + 18, 192, 165, 92);
      ctx.fillStyle = i % 2 === 0 ? '#f5efe2' : '#f4d36e';
      ctx.fillRect(sx + 26, 200, 149, 76);
      ctx.strokeRect(sx + 26, 200, 149, 76);
      ctx.fillStyle = INK;
      ctx.font = '900 24px "Bangers", Impact, sans-serif';
      ctx.fillText(i % 2 === 0 ? 'SHONEN 94' : 'ARCADE!!', sx + 48, 248);

      // Guard rail
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(sx, 300);
      ctx.lineTo(sx + 240, 300);
      ctx.moveTo(sx, 314);
      ctx.lineTo(sx + 240, 314);
      for (let p = 0; p < 240; p += 40) {
        ctx.moveTo(sx + p, 294);
        ctx.lineTo(sx + p, 324);
      }
      ctx.stroke();
    } else {
      // Manga Studio: Giant drafting ruler & ink bottles
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.fillRect(sx + 10, 190, 210, 130);
      ctx.strokeRect(sx + 10, 190, 210, 130);
      if (ht) {
        ctx.fillStyle = ht;
        ctx.fillRect(sx + 14, 194, 202, 122);
      }
      // Ink diagonal slash accent
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.moveTo(sx + 24, 308);
      ctx.lineTo(sx + 195, 205);
      ctx.lineTo(sx + 206, 218);
      ctx.lineTo(sx + 36, 316);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();

  // Walkable Street / Floor (2.5D belt plane y: 325 .. 530)
  ctx.save();
  ctx.fillStyle = palette.street;
  ctx.fillRect(0, 322, w, h - 322);

  // Top curb bold manga border
  ctx.fillStyle = INK;
  ctx.fillRect(0, 320, w, 6);

  // Perspective pavement panels & ink hatching
  const groundScroll = cameraX;
  ctx.strokeStyle = palette.streetLine;
  ctx.lineWidth = 3;
  for (let i = -1; i < 12; i += 1) {
    const gx = i * 120 - (groundScroll % 120);
    ctx.beginPath();
    ctx.moveTo(gx, 326);
    ctx.lineTo(gx - 38, h);
    ctx.stroke();
  }

  // Center lane dashes
  ctx.fillStyle = theme === 'manga_studio' ? 'rgba(20,18,24,0.14)' : 'rgba(255,248,232,0.58)';
  for (let i = -1; i < 10; i += 1) {
    const dx = i * 130 - (groundScroll % 130);
    ctx.fillRect(dx, 422, 68, 8);
  }

  // Bottom manga page margin bar
  ctx.fillStyle = INK;
  ctx.fillRect(0, h - 8, w, 8);
  ctx.restore();
}

export function drawProp(ctx, prop, cameraX) {
  const sx = prop.x - cameraX;
  const sy = prop.y;
  if (sx < -80 || sx > 1040) return;

  ctx.save();
  ctx.translate(sx, sy);
  if (prop.shake > 0) {
    ctx.translate((Math.random() - 0.5) * 8, 0);
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(20, 18, 24, 0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 28, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;

  if (prop.kind === 'ramen_crate') {
    ctx.fillStyle = '#d49a52';
    ctx.fillRect(-26, -42, 52, 44);
    ctx.strokeRect(-26, -42, 52, 44);
    ctx.beginPath();
    ctx.moveTo(-26, -20);
    ctx.lineTo(26, -20);
    ctx.moveTo(-24, -40);
    ctx.lineTo(24, 0);
    ctx.stroke();
    ctx.fillStyle = '#d92b3a';
    ctx.fillRect(-12, -35, 24, 14);
    ctx.fillStyle = PAPER;
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('拉麺', -10, -24);
  } else if (prop.kind === 'manga_stack') {
    const colors = ['#f5efe2', '#e59f24', '#d92b3a'];
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = colors[i];
      ctx.fillRect(-24 + (i % 2) * 3, -15 - i * 13, 46, 13);
      ctx.strokeRect(-24 + (i % 2) * 3, -15 - i * 13, 46, 13);
    }
  } else {
    // Retro Japanese Vending Machine
    ctx.fillStyle = '#d92b3a';
    ctx.fillRect(-24, -68, 48, 70);
    ctx.strokeRect(-24, -68, 48, 70);
    ctx.fillStyle = '#f5efe2';
    ctx.fillRect(-18, -60, 36, 28);
    ctx.strokeRect(-18, -60, 36, 28);
    ctx.fillStyle = '#1d5ba6';
    ctx.fillRect(-14, -22, 28, 14);
    ctx.strokeRect(-14, -22, 28, 14);
  }

  ctx.restore();
}

export function drawPickup(ctx, item, cameraX, time) {
  const sx = item.x - cameraX;
  const sy = item.y;
  const bob = Math.sin(time * 6 + item.x) * 4;

  ctx.save();
  ctx.translate(sx, sy);

  // Shadow
  ctx.fillStyle = 'rgba(20, 18, 24, 0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 18, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, -14 + bob);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;

  if (item.kind === 'ramen') {
    // Steaming Ramen Bowl (+HP)
    ctx.fillStyle = '#d92b3a';
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f7d57e';
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Narutomaki swirl
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(6, -1, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e8688c';
    ctx.beginPath();
    ctx.arc(6, -1, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Golden Manga Ink Bottle (+SUPER)
    ctx.fillStyle = '#e59f24';
    ctx.fillRect(-12, -10, 24, 22);
    ctx.strokeRect(-12, -10, 24, 22);
    ctx.fillStyle = INK;
    ctx.fillRect(-7, -18, 14, 8);
    ctx.strokeRect(-7, -18, 14, 8);
    ctx.fillStyle = PAPER;
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('墨', -6, 6);
  }

  ctx.restore();
}

/**
 * Dibuja a cualquiera de los 4 héroes jugables (o asistentes) con cuerpo manga animado
 * y su cabeza real recortada con contorno de tinta.
 */
export function drawHero(ctx, entity, charDef, headImg, cameraX, time, isAssist = false) {
  const sx = entity.x - cameraX;
  const sy = entity.y;
  const z = entity.z || 0;
  const facing = entity.facing || 1;

  // Dash / Super afterimages
  if (entity.afterimages && entity.afterimages.length > 0) {
    entity.afterimages.forEach((img) => {
      ctx.save();
      ctx.globalAlpha = img.alpha * 0.35;
      ctx.translate(img.x - cameraX, img.y - img.z);
      ctx.scale(img.facing, 1);
      ctx.fillStyle = charDef.themeColor;
      ctx.beginPath();
      ctx.ellipse(0, -40, 26, 38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  ctx.save();
  ctx.translate(sx, sy);

  // Ground shadow
  const shadowScale = Math.max(0.45, 1 - z / 220);
  ctx.fillStyle = 'rgba(20, 18, 24, 0.32)';
  ctx.beginPath();
  ctx.ellipse(0, 4, (charDef.isDog ? 30 : 28) * shadowScale, 10 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Invulnerability blink
  if (entity.invuln > 0 && Math.floor(time * 24) % 2 === 0 && !isAssist) {
    ctx.globalAlpha = 0.55;
  }

  ctx.translate(0, -z);
  ctx.scale(facing, 1);

  const walking = Math.hypot(entity.vx || 0, entity.vy || 0) > 12 && z <= 1;
  const walkCycle = walking ? Math.sin(time * 16) : 0;
  const bob = walking ? Math.abs(Math.sin(time * 16)) * 5 : Math.sin(time * 4.2) * 2;
  const attacking = entity.attackTimer > 0;
  const hurt = entity.hurtTimer > 0;
  const supering = entity.superTimer > 0;

  if (hurt) {
    ctx.rotate(-0.18);
  } else if (entity.dashTimer > 0) {
    ctx.rotate(0.18);
  }

  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.lineJoin = 'round';

  if (charDef.isDog) {
    drawDogBody(ctx, charDef, headImg, walkCycle, bob, attacking, supering, time, entity.comboStep || 1);
  } else {
    drawHumanHeroBody(ctx, charDef, headImg, walkCycle, bob, attacking, supering, hurt, time, entity.comboStep || 1, z);
  }

  // Manga impact slash arc when attacking!
  if (attacking) {
    const prog = 1 - entity.attackTimer / (entity.attackDuration || 0.2);
    ctx.save();
    ctx.strokeStyle = supering ? '#e59f24' : charDef.themeColor;
    ctx.lineWidth = entity.comboStep === 3 ? 9 : 6;
    ctx.beginPath();
    const arcRadius = charDef.stats.range * 0.68;
    ctx.arc(18, charDef.isDog ? -26 : -48, arcRadius, -0.9 + prog * 0.5, 0.8 + prog * 0.4);
    ctx.stroke();

    ctx.strokeStyle = PAPER;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(18, charDef.isDog ? -26 : -48, arcRadius - 5, -0.7 + prog * 0.5, 0.6 + prog * 0.4);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();

  // Assist nameplate tag above head
  if (isAssist) {
    ctx.save();
    ctx.fillStyle = '#e59f24';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.fillRect(sx - 44, sy - z - 122, 88, 22);
    ctx.strokeRect(sx - 44, sy - z - 122, 88, 22);
    ctx.fillStyle = INK;
    ctx.font = '900 13px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`ASISTENCIA!`, sx, sy - z - 107);
    ctx.restore();
  }
}

function drawHumanHeroBody(ctx, charDef, headImg, walkCycle, bob, attacking, supering, hurt, time, comboStep, z) {
  const o = charDef.outfit;

  // Back leg
  ctx.save();
  ctx.translate(-8, -26 - bob);
  ctx.rotate(-walkCycle * 0.55);
  ctx.fillStyle = o.pants;
  ctx.beginPath();
  ctx.roundRect(-8, 0, 16, 22, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = o.shoes;
  ctx.beginPath();
  ctx.roundRect(-9, 18, 22, 10, 4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Front leg (extends in kick on combo 3 or air kick!)
  ctx.save();
  ctx.translate(8, -26 - bob);
  if ((attacking && comboStep === 3) || (attacking && z > 8)) {
    ctx.rotate(-1.25);
  } else {
    ctx.rotate(walkCycle * 0.55);
  }
  ctx.fillStyle = o.pants;
  ctx.beginPath();
  ctx.roundRect(-8, 0, 16, 22, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = o.shoes;
  ctx.beginPath();
  ctx.roundRect(-8, 18, 23, 10, 4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Back arm
  ctx.save();
  ctx.translate(-14, -52 - bob);
  ctx.rotate(attacking ? -0.9 : -walkCycle * 0.45);
  ctx.fillStyle = o.torsoShade;
  ctx.beginPath();
  ctx.roundRect(-6, 0, 13, 24, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = o.gloves;
  ctx.beginPath();
  ctx.arc(1, 24, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Torso (Hoodie / Puffer Jacket / Classic Black Tee)
  ctx.save();
  ctx.translate(0, -58 - bob);
  ctx.fillStyle = o.torso;
  ctx.beginPath();
  ctx.roundRect(-20, 0, 40, 36, 10);
  ctx.fill();
  ctx.stroke();

  // Outfit signature details
  if (charDef.id === 'kai') {
    // Hoodie kangaroo pocket + drawstrings
    ctx.fillStyle = o.torsoShade;
    ctx.beginPath();
    ctx.roundRect(-12, 18, 24, 13, 4);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-4, 4);
    ctx.lineTo(-4, 15);
    ctx.moveTo(4, 4);
    ctx.lineTo(4, 15);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
  } else if (charDef.id === 'leo') {
    // Puffer jacket horizontal quilted seams + zipper
    ctx.strokeStyle = o.torsoShade;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-18, 12);
    ctx.lineTo(18, 12);
    ctx.moveTo(-18, 24);
    ctx.lineTo(18, 24);
    ctx.stroke();
    ctx.strokeStyle = '#d7e2ec';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(2, 2);
    ctx.lineTo(2, 34);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
  } else if (charDef.id === 'marco') {
    // Clean crew-neck black t-shirt with subtle gold manga belt/emblem
    ctx.fillStyle = '#e59f24';
    ctx.fillRect(-18, 30, 36, 6);
    ctx.strokeRect(-18, 30, 36, 6);
  }
  ctx.restore();

  // Leo's iconic fluttering grey knit scarf!
  if (o.scarf) {
    const wave = Math.sin(time * 10) * 6;
    ctx.save();
    ctx.fillStyle = o.scarf;
    ctx.beginPath();
    ctx.moveTo(-14, -56 - bob);
    ctx.quadraticCurveTo(-34, -52 - bob + wave, -44, -40 - bob - wave * 0.5);
    ctx.lineTo(-34, -30 - bob - wave * 0.5);
    ctx.quadraticCurveTo(-22, -40 - bob + wave, -10, -45 - bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Scarf neck wrap
    ctx.beginPath();
    ctx.roundRect(-18, -62 - bob, 36, 12, 6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Front punching arm
  ctx.save();
  ctx.translate(12, -52 - bob);
  if (attacking) {
    const punchReach = comboStep === 2 ? 32 : 26;
    ctx.fillStyle = o.torso;
    ctx.beginPath();
    ctx.roundRect(0, -7, punchReach, 14, 6);
    ctx.fill();
    ctx.stroke();
    // Big comic foreshortened fist!
    ctx.fillStyle = supering ? '#e59f24' : o.gloves;
    ctx.beginPath();
    ctx.arc(punchReach + 6, 0, comboStep === 2 ? 13 : 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.rotate(walkCycle * 0.45);
    ctx.fillStyle = o.torso;
    ctx.beginPath();
    ctx.roundRect(-6, 0, 13, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = o.gloves;
    ctx.beginPath();
    ctx.arc(1, 24, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // REAL CROPPED MANGA HEAD SPRITE!
  ctx.save();
  ctx.translate(attacking ? 6 : 0, -82 - bob);
  ctx.rotate(attacking ? 0.1 : hurt ? -0.15 : Math.sin(time * 5) * 0.03);
  if (headImg && headImg.complete && headImg.naturalWidth > 0) {
    ctx.drawImage(headImg, -30, -32, 60, 60);
  } else {
    // Fallback crisp head circle if image still loading
    ctx.fillStyle = '#f2c8a2';
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawDogBody(ctx, charDef, headImg, walkCycle, bob, attacking, supering, time) {
  const o = charDef.outfit;

  // Spinning tornado aura when supering or combo 3!
  if (supering) {
    ctx.save();
    ctx.strokeStyle = '#2c8ae6';
    ctx.lineWidth = 4;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.ellipse(0, -18 - i * 14, 34 + i * 8, 10, Math.sin(time * 25 + i) * 0.3, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Wagging fluffy black tail!
  const wag = Math.sin(time * 20) * 0.45;
  ctx.save();
  ctx.translate(-22, -26 - bob);
  ctx.rotate(-0.6 + wag);
  ctx.fillStyle = o.fur;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-14, -14, -4, -22);
  ctx.quadraticCurveTo(6, -12, 6, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 4 bouncy terrier paws
  const pawPositions = [
    { x: -16, phase: 1 },
    { x: -6, phase: -1 },
    { x: 8, phase: -1 },
    { x: 18, phase: 1 },
  ];
  pawPositions.forEach((paw) => {
    ctx.save();
    ctx.translate(paw.x, -14 - bob);
    ctx.rotate(walkCycle * 0.65 * paw.phase);
    ctx.fillStyle = o.fur;
    ctx.beginPath();
    ctx.roundRect(-5, 0, 10, 15, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });

  // Scruffy compact body
  ctx.save();
  ctx.translate(0, -24 - bob);
  ctx.fillStyle = o.fur;
  ctx.beginPath();
  ctx.ellipse(0, 0, 26, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Fur highlight tufts
  ctx.strokeStyle = o.furLight;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-12, -4);
  ctx.lineTo(-4, -9);
  ctx.moveTo(2, -5);
  ctx.lineTo(10, -10);
  ctx.stroke();
  ctx.restore();

  // REAL REX HEAD + BLUE BONE TAG!
  ctx.save();
  ctx.translate(attacking ? 18 : 10, -48 - bob);
  ctx.rotate(attacking ? 0.16 : Math.sin(time * 7) * 0.05);
  if (headImg && headImg.complete && headImg.naturalWidth > 0) {
    ctx.drawImage(headImg, -29, -31, 58, 58);
  } else {
    ctx.fillStyle = o.fur;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawEnemy(ctx, enemy, cameraX, time) {
  const sx = enemy.x - cameraX;
  const sy = enemy.y;
  const z = enemy.z || 0;
  if (sx < -120 || sx > 1080) return;

  ctx.save();
  ctx.translate(sx, sy);

  // Ground shadow
  const scale = enemy.scale || 1;
  ctx.fillStyle = 'rgba(20, 18, 24, 0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 24 * scale, 9 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, -z);
  ctx.scale((enemy.facing || -1) * scale, scale);

  if (enemy.hurtTimer > 0) {
    ctx.rotate(-0.22);
  }

  const walk = Math.hypot(enemy.vx || 0, enemy.vy || 0) > 10 ? Math.sin(time * 13 + enemy.id) : 0;
  const bob = Math.abs(walk) * 4;
  const telegraph = enemy.telegraphTimer > 0;
  const attacking = enemy.attackTimer > 0;

  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;

  if (enemy.type === 'drone') {
    // Origami Paper Ink Drone
    const hover = Math.sin(time * 6 + enemy.id) * 8;
    ctx.translate(0, -42 + hover);
    ctx.fillStyle = telegraph ? '#d92b3a' : PAPER;
    ctx.beginPath();
    ctx.moveTo(28, 0);
    ctx.lineTo(-22, -18);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-22, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Red visor eye
    ctx.fillStyle = '#d92b3a';
    ctx.beginPath();
    ctx.arc(6, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Humanoid Manga Villains & Bosses
    const bodyColors = {
      punk: { suit: '#3a4f7a', skin: '#f2cba5', accent: '#d92b3a' },
      ninja: { suit: '#1d1c24', skin: '#e8c29e', accent: '#d92b3a' },
      bruiser: { suit: '#5c3c2e', skin: '#e6b88e', accent: '#e59f24' },
      boss1: { suit: '#e86f86', skin: '#f2cba5', accent: '#1d5ba6' }, // Capitán Borrador
      boss2: { suit: '#191a24', skin: '#e8c6a6', accent: '#e59f24' }, // Kuro-Pen
      boss3: { suit: '#141218', skin: '#f5efe2', accent: '#d92b3a' }, // Sensei Mancha
    };
    const pal = bodyColors[enemy.type] || bodyColors.punk;

    // Legs
    ctx.fillStyle = '#20222b';
    ctx.save();
    ctx.translate(-7, -24 - bob);
    ctx.rotate(-walk * 0.5);
    ctx.fillRect(-6, 0, 12, 24);
    ctx.strokeRect(-6, 0, 12, 24);
    ctx.restore();

    ctx.save();
    ctx.translate(7, -24 - bob);
    ctx.rotate(walk * 0.5);
    ctx.fillRect(-6, 0, 12, 24);
    ctx.strokeRect(-6, 0, 12, 24);
    ctx.restore();

    // Torso
    ctx.fillStyle = enemy.hurtTimer > 0 ? PAPER : pal.suit;
    ctx.beginPath();
    ctx.roundRect(-19, -58 - bob, 38, 36, 8);
    ctx.fill();
    ctx.stroke();

    // Boss sash / armor detail
    ctx.fillStyle = pal.accent;
    ctx.fillRect(-17, -40 - bob, 34, 8);
    ctx.strokeRect(-17, -40 - bob, 34, 8);

    // Weapon / Attacking Arm
    ctx.save();
    ctx.translate(12, -48 - bob);
    if (telegraph) {
      ctx.rotate(-1.1);
    } else if (attacking) {
      ctx.rotate(0.2);
    }
    ctx.fillStyle = pal.suit;
    ctx.fillRect(0, -6, attacking ? 30 : 20, 12);
    ctx.strokeRect(0, -6, attacking ? 30 : 20, 12);

    if (enemy.type === 'boss1') {
      // Giant Manga Eraser Hammer!
      ctx.fillStyle = '#f5efe2';
      ctx.fillRect(22, -26, 22, 34);
      ctx.strokeRect(22, -26, 22, 34);
      ctx.fillStyle = '#1d5ba6';
      ctx.fillRect(22, -8, 22, 16);
      ctx.strokeRect(22, -8, 22, 16);
    } else if (enemy.type === 'boss2' || enemy.type === 'boss3') {
      // Giant G-Pen Ink Blade!
      ctx.fillStyle = '#e59f24';
      ctx.beginPath();
      ctx.moveTo(20, -4);
      ctx.lineTo(54, -12);
      ctx.lineTo(62, 0);
      ctx.lineTo(54, 12);
      ctx.lineTo(20, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.arc(attacking ? 32 : 22, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Head
    ctx.save();
    ctx.translate(0, -74 - bob);
    ctx.fillStyle = enemy.hurtTimer > 0 ? '#ffffff' : pal.skin;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Character-specific headgear
    if (enemy.type === 'punk' || enemy.type === 'boss1') {
      // Giant Japanese delinquent pompadour!
      ctx.fillStyle = enemy.type === 'boss1' ? '#d92b3a' : INK;
      ctx.beginPath();
      ctx.moveTo(-14, -8);
      ctx.quadraticCurveTo(6, -34, 28, -14);
      ctx.quadraticCurveTo(10, -4, -14, -8);
      ctx.fill();
      ctx.stroke();
    } else if (enemy.type === 'ninja' || enemy.type === 'boss2') {
      // Ninja hood + glowing eyes + red headband
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.skin;
      ctx.fillRect(-2, -6, 15, 8);
      ctx.fillStyle = '#d92b3a';
      ctx.fillRect(-16, -12, 32, 5);
    } else if (enemy.type === 'boss3') {
      // Sensei Mancha kabuto ink helmet + horns!
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(0, -3, 18, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e59f24';
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(-18, -34);
      ctx.lineTo(-4, -18);
      ctx.lineTo(18, -34);
      ctx.lineTo(4, -16);
      ctx.fill();
      ctx.stroke();
    } else {
      // Bruiser shades
      ctx.fillStyle = INK;
      ctx.fillRect(-4, -6, 18, 7);
    }

    // Angry manga eyebrows
    ctx.strokeStyle = enemy.type === 'boss3' ? '#d92b3a' : INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(2, -4);
    ctx.lineTo(11, -1);
    ctx.stroke();
    ctx.restore();
  }

  // Red manga warning exclamation during attack telegraph!
  if (telegraph) {
    ctx.save();
    ctx.scale(enemy.facing || -1, 1); // unflip text
    ctx.fillStyle = '#d92b3a';
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = 4;
    ctx.font = '900 28px "Bangers", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeText('!', 0, -102);
    ctx.fillText('!', 0, -102);
    ctx.restore();
  }

  ctx.restore();

  // Mini HP bar above damaged non-boss enemies
  if (!enemy.isBoss && enemy.hp < enemy.maxHp && enemy.hp > 0) {
    const bw = 46;
    const ratio = Math.max(0, enemy.hp / enemy.maxHp);
    ctx.save();
    ctx.fillStyle = INK;
    ctx.fillRect(sx - bw / 2 - 2, sy - z - 104 * scale, bw + 4, 9);
    ctx.fillStyle = '#d92b3a';
    ctx.fillRect(sx - bw / 2, sy - z - 102 * scale, bw * ratio, 5);
    ctx.restore();
  }
}

export function drawProjectile(ctx, proj, cameraX) {
  const sx = proj.x - cameraX;
  const sy = proj.y - (proj.z || 34);
  if (sx < -80 || sx > 1040) return;

  ctx.save();
  ctx.translate(sx, sy);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;

  if (proj.kind === 'bark_ring') {
    // Rex's Mega Bark sonic ring!
    ctx.strokeStyle = '#2c8ae6';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, proj.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(4, proj.radius - 7), 0, Math.PI * 2);
    ctx.stroke();
  } else if (proj.kind === 'ki_wave') {
    // Marco's Calligraphy Crescent Slash!
    ctx.scale(proj.vx >= 0 ? 1 : -1, 1);
    ctx.fillStyle = '#e59f24';
    ctx.beginPath();
    ctx.arc(0, 0, proj.radius, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.quadraticCurveTo(4, 0, 0, -proj.radius * 0.9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Enemy Ink Bolt / Paper Shuriken
    ctx.rotate(proj.age * 14);
    ctx.fillStyle = proj.friendly ? '#e59f24' : '#d92b3a';
    ctx.beginPath();
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2;
      ctx.lineTo(Math.cos(a) * 14, Math.sin(a) * 14);
      ctx.lineTo(Math.cos(a + Math.PI / 4) * 5, Math.sin(a + Math.PI / 4) * 5);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawParticlesAndSfx(ctx, particles, popups, cameraX) {
  // Ink drops & sparks
  particles.forEach((p) => {
    const sx = p.x - cameraX;
    const sy = p.y - (p.z || 0);
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    if (p.ring) {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(sx, sy, p.size * (1.8 - p.life / p.maxLife), 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
      ctx.fill();
      if (p.size > 4) ctx.stroke();
    }
    ctx.restore();
  });

  // Bold angled manga onomatopoeia bursts!
  popups.forEach((pop) => {
    const sx = pop.x - cameraX;
    const sy = pop.y;
    const t = 1 - pop.life / pop.maxLife;
    const scale = t < 0.2 ? 0.6 + t * 2.8 : 1.15 - (t - 0.2) * 0.2;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(pop.angle);
    ctx.scale(scale, scale);
    ctx.globalAlpha = Math.min(1, (pop.life / pop.maxLife) * 1.8);
    ctx.font = `900 ${pop.size}px "Bangers", Impact, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = INK;
    ctx.strokeText(pop.text, 0, 0);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, 0, 0);
    ctx.restore();
  });
}

/**
 * Full-screen DRAMATIC MANGA SUPER CUT-IN!
 * Congela la acción 0.6s mostrando el retrato real del personaje con líneas de velocidad.
 */
export function drawSuperCutIn(ctx, cutIn, portraitImg, w, h) {
  if (!cutIn) return;
  const p = 1 - cutIn.timer / cutIn.duration;
  const slide = p < 0.22 ? p / 0.22 : p > 0.82 ? (1 - p) / 0.18 : 1;

  ctx.save();
  // Darkened dramatic vignette
  ctx.fillStyle = `rgba(20, 18, 24, ${0.72 * slide})`;
  ctx.fillRect(0, 0, w, h);

  // Slanted manga panel band across the middle
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, h * 0.23);
  ctx.lineTo(w, h * 0.14);
  ctx.lineTo(w, h * 0.77);
  ctx.lineTo(0, h * 0.86);
  ctx.closePath();
  ctx.clip();

  // Vibrant manga backdrop + halftone + speedlines
  ctx.fillStyle = cutIn.charDef.themeColor;
  ctx.fillRect(0, 0, w, h);

  const ht = getHalftonePattern(ctx, true);
  if (ht) {
    ctx.fillStyle = ht;
    ctx.fillRect(0, 0, w, h);
  }

  // Horizontal speedlines!
  ctx.strokeStyle = 'rgba(245, 239, 226, 0.45)';
  for (let i = 0; i < 28; i += 1) {
    const ly = h * 0.15 + i * 15;
    ctx.lineWidth = i % 3 === 0 ? 5 : 2;
    ctx.beginPath();
    ctx.moveTo(0, ly);
    ctx.lineTo(w, ly - 24);
    ctx.stroke();
  }

  // REAL CHARACTER PORTRAIT sliding in dramatically!
  if (portraitImg && portraitImg.complete && portraitImg.naturalWidth > 0) {
    const targetH = 390;
    const ratio = portraitImg.naturalWidth / portraitImg.naturalHeight;
    const targetW = targetH * ratio;
    const px = -80 + slide * 130;
    const py = h * 0.16;

    // White manga sticker backdrop offset
    ctx.save();
    ctx.filter = 'brightness(0) invert(1)';
    ctx.drawImage(portraitImg, px + 8, py + 4, targetW, targetH);
    ctx.restore();
    ctx.drawImage(portraitImg, px, py, targetW, targetH);
  }

  // Kanji + Spanish Super Name typography
  const textX = w - 45 - (1 - slide) * 180;
  ctx.textAlign = 'right';
  ctx.fillStyle = PAPER;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.font = '900 30px "Chakra Petch", sans-serif';
  ctx.strokeText(cutIn.charDef.superMove.kanji, textX, h * 0.37);
  ctx.fillText(cutIn.charDef.superMove.kanji, textX, h * 0.37);

  ctx.font = '900 66px "Bangers", Impact, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeText(cutIn.charDef.superMove.name + '!', textX, h * 0.56);
  ctx.fillStyle = '#f8d24c';
  ctx.fillText(cutIn.charDef.superMove.name + '!', textX, h * 0.56);

  ctx.font = '900 28px "Chakra Petch", sans-serif';
  ctx.lineWidth = 6;
  ctx.strokeText(cutIn.charDef.name + ' · TÉCNICA ESPECIAL', textX, h * 0.69);
  ctx.fillStyle = PAPER;
  ctx.fillText(cutIn.charDef.name + ' · TÉCNICA ESPECIAL', textX, h * 0.69);

  ctx.restore();

  // Bold top & bottom manga panel slash borders
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.23);
  ctx.lineTo(w, h * 0.14);
  ctx.moveTo(0, h * 0.86);
  ctx.lineTo(w, h * 0.77);
  ctx.stroke();

  ctx.restore();
}

export function drawAssistBanner(ctx, banner, portraitImg, w) {
  if (!banner) return;
  const p = Math.min(1, banner.timer * 3);
  const bx = w - 265 * p;
  const by = 82;

  ctx.save();
  ctx.fillStyle = PAPER;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(bx + 18, by);
  ctx.lineTo(w + 10, by);
  ctx.lineTo(w + 10, by + 76);
  ctx.lineTo(bx, by + 76);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = banner.charDef.themeColor;
  ctx.fillRect(bx, by, 72, 76);
  if (portraitImg && portraitImg.complete && portraitImg.naturalWidth > 0) {
    ctx.drawImage(portraitImg, bx + 4, by + 4, 68, 72);
  }
  ctx.restore();

  ctx.fillStyle = INK;
  ctx.font = '900 18px "Bangers", Impact, sans-serif';
  ctx.fillText(`${banner.charDef.name} AL RESCATE!`, bx + 80, by + 30);
  ctx.font = '700 13px "Chakra Petch", sans-serif';
  ctx.fillStyle = '#d92b3a';
  ctx.fillText(banner.charDef.assist.shout, bx + 80, by + 54);
  ctx.restore();
}

export function drawGoArrow(ctx, w, time) {
  if (Math.floor(time * 4) % 2 === 0) return;
  ctx.save();
  ctx.translate(w - 115, 138);
  ctx.fillStyle = '#f8d24c';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-45, -18);
  ctx.lineTo(15, -18);
  ctx.lineTo(15, -34);
  ctx.lineTo(58, 0);
  ctx.lineTo(15, 34);
  ctx.lineTo(15, 18);
  ctx.lineTo(-45, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.font = '900 22px "Bangers", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('¡SIGUE!', -8, 8);
  ctx.restore();
}
