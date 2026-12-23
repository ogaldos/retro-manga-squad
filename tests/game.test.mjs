import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { CHARACTERS, getCharacterById } from '../src/characters.js';
import { STAGES, ENEMY_TEMPLATES } from '../src/stages.js';
import { createFighterState, computeDamage, calculateRank } from '../src/game.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('los 4 personajes tienen retratos y cabezas recortadas existentes en disco', () => {
  assert.equal(CHARACTERS.length, 4);
  const ids = new Set();
  for (const ch of CHARACTERS) {
    assert.ok(ch.id && !ids.has(ch.id), `ID duplicado o vacío: ${ch.id}`);
    ids.add(ch.id);
    assert.ok(fs.existsSync(path.join(ROOT, ch.portrait)), `Falta retrato: ${ch.portrait}`);
    assert.ok(fs.existsSync(path.join(ROOT, ch.head)), `Falta cabeza: ${ch.head}`);
    assert.ok(ch.superMove && ch.superMove.damage > 0);
    assert.ok(ch.assist && ch.assist.damage > 0);
  }
  assert.deepEqual(
    CHARACTERS.map((c) => c.name),
    ['Oussama', 'Pedro', 'Oscar', 'Sua']
  );
  assert.equal(getCharacterById('rex').isDog, true);
  assert.equal(getCharacterById('inexistente').id, CHARACTERS[0].id);
});

test('los 3 capítulos tienen oleadas válidas y jefe final', () => {
  assert.equal(STAGES.length, 3);
  for (const stage of STAGES) {
    assert.ok(stage.zones.length >= 3);
    const lastZone = stage.zones[stage.zones.length - 1];
    assert.equal(lastZone.isBoss, true);
    for (const zone of stage.zones) {
      for (const spec of zone.enemies) {
        assert.ok(ENEMY_TEMPLATES[spec.type], `Tipo de enemigo desconocido: ${spec.type}`);
      }
    }
  }
});

test('createFighterState, computeDamage y calculateRank funcionan correctamente', () => {
  const leo = getCharacterById('leo');
  const fighter = createFighterState(leo, 200, 400);
  assert.equal(fighter.hp, leo.stats.maxHp);
  assert.equal(fighter.charId, 'leo');

  const hit1 = computeDamage(16, 1, false);
  const hit2 = computeDamage(16, 2, false);
  const hit3 = computeDamage(16, 3, false);
  const air = computeDamage(16, 1, true);
  assert.ok(hit1 < hit2 && hit2 < hit3);
  assert.ok(air > hit1);

  assert.equal(calculateRank(13000, 20, 0), 'S');
  assert.equal(calculateRank(9000, 10, 0), 'A');
  assert.equal(calculateRank(6000, 5, 0), 'B');
  assert.equal(calculateRank(2000, 2, 2), 'C');
});
