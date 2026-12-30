'use strict';

const assert = require('assert');
const Engine = require('../public/js/shared-engine.js');

function runTests() {
  console.log('Running NEXUS PULSE shared-engine tests...');

  // 1. FFA Pact & Betrayal lifecycle
  const ffa = new Engine.GameSimulation({ mode: 'ffa', botCount: 0, seed: 42 });
  const a = ffa.addPlayer({ id: 'a', name: 'Alpha', archetype: 'medic', isBot: false });
  const b = ffa.addPlayer({ id: 'b', name: 'Beta', archetype: 'vanguard', isBot: false });
  a.x = 900; a.y = 600; a.invuln = 0; a.input.aimAngle = 0;
  b.x = 1020; b.y = 600; b.invuln = 0; b.input.aimAngle = Math.PI;
  b.hp = 80; // injured so healing is observable

  // A beams B -> truce spark sent
  a.input.support = true;
  ffa.step(Engine.FIXED_DT);
  assert.strictEqual(b.pendingTruceFrom, 'a', 'B should receive truce spark from A');

  // B beams A back -> mutual Pact formed!
  b.input.support = true;
  ffa.step(Engine.FIXED_DT);
  assert.strictEqual(a.pactPartnerId, 'b', 'A should be in pact with B');
  assert.strictEqual(b.pactPartnerId, 'a', 'B should be in pact with A');
  assert.ok(b.hp > 80, 'B should be healed by A');

  // Clean break via B key
  a.input.support = false;
  b.input.support = false;
  a.input.breakPact = true;
  ffa.step(Engine.FIXED_DT);
  assert.strictEqual(a.pactPartnerId, null, 'Pact should break cleanly');
  assert.strictEqual(b.pactPartnerId, null, 'Partner pact should clear symmetrically');

  // Reform pact and verify betrayal on intentional double hit
  ffa.formPact(a, b);
  assert.strictEqual(a.pactPartnerId, 'b');
  a.input.fire = true;
  a.fireCd = 0;
  for (let i = 0; i < 60; i++) ffa.step(Engine.FIXED_DT);
  assert.strictEqual(a.pactPartnerId, null, 'Double-hit should shatter pact via betrayal');
  assert.ok(a.wantedTimer > 0, 'Betrayer should receive Wanted status');
  assert.ok(a.betrays >= 1, 'Betray count should increment');

  // Atomic removeEntity cleanup
  ffa.formPact(a, b);
  a.beamTargetId = 'b';
  ffa.removeEntity('b');
  assert.strictEqual(a.pactPartnerId, null, 'Removing partner must clear pactPartnerId');
  assert.strictEqual(a.beamTargetId, null, 'Removing target must clear beamTargetId');

  // 2. Downed -> Revive flow
  const team = new Engine.GameSimulation({ mode: 'team', botCount: 0, seed: 99 });
  const c1 = team.addPlayer({ id: 'c1', name: 'Lam1', archetype: 'medic', team: 'cyan' });
  const c2 = team.addPlayer({ id: 'c2', name: 'Lam2', archetype: 'vanguard', team: 'cyan' });
  const r1 = team.addPlayer({ id: 'r1', name: 'Hong1', archetype: 'striker', team: 'coral' });
  c1.x = 800; c1.y = 600; c1.invuln = 0;
  c2.x = 880; c2.y = 600; c2.invuln = 0;
  r1.x = 1200; r1.y = 600; r1.invuln = 0;

  team.applyDamage(r1, c2, 999);
  assert.strictEqual(c2.downed, true, 'Fatal hit should put player into downed state');
  assert.strictEqual(c2.alive, true, 'Downed player is still alive until bleedout/finish');

  c1.input.aimAngle = 0;
  c1.input.support = true;
  for (let i = 0; i < 120; i++) team.step(Engine.FIXED_DT);
  assert.strictEqual(c2.downed, false, 'Medic should revive downed teammate in <2s');
  assert.ok(c2.hp > 0, 'Revived player must have positive HP');
  assert.strictEqual(c1.revives, 1, 'Revive stat should increment');

  // 3. Full 8-bot stability stress simulation (30 seconds of match time)
  const stress = new Engine.GameSimulation({ mode: 'team', botCount: 8, seed: 7 });
  stress.syncBots(8);
  for (let i = 0; i < 60 * 30; i++) {
    stress.step(Engine.FIXED_DT);
    stress.drainEvents();
  }
  const snap = stress.getSnapshot();
  assert.strictEqual(snap.pl.length, 8, 'Should keep 8 players active');
  for (const p of snap.pl) {
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), `Valid coordinates for ${p.name}`);
    assert.ok(p.x >= 0 && p.x <= Engine.WORLD_W, `X in bounds for ${p.name}`);
    assert.ok(p.y >= 0 && p.y <= Engine.WORLD_H, `Y in bounds for ${p.name}`);
  }
  assert.ok(snap.ts.cyan + snap.ts.coral > 0, 'Bots should actively score points');

  console.log('✅ All NEXUS PULSE simulation tests passed!', {
    teamScore: snap.ts,
    totalKills: snap.pl.reduce((s, p) => s + p.k, 0),
    totalRevives: snap.pl.reduce((s, p) => s + p.rv, 0),
    totalHeal: snap.pl.reduce((s, p) => s + p.hl, 0)
  });
}

runTests();
