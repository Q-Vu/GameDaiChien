/*
 * NEXUS PULSE - Shared Deterministic Game Simulation Engine
 * Runs identically on Node.js (authoritative Socket.IO server) and in the Browser (offline / static bot mode).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.NexusEngine = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const WORLD_W = 1800;
  const WORLD_H = 1200;
  const PLAYER_RADIUS = 20;
  const NEXUS_X = WORLD_W / 2;
  const NEXUS_Y = WORLD_H / 2;
  const NEXUS_RADIUS = 130;
  const FIXED_DT = 1 / 60;
  const ROUND_DURATION = 180; // seconds
  const TEAM_SCORE_GOAL = 600;
  const FFA_SCORE_GOAL = 260;
  const MAX_PLAYERS = 8;

  const ARCHETYPES = {
    vanguard: {
      id: 'vanguard',
      name: 'Tiên Phong',
      role: 'Cân Bằng',
      hp: 160,
      shield: 80,
      speed: 250,
      fireRate: 0.34,
      dmg: 24,
      projSpeed: 760,
      range: 420,
      dashCd: 3.2,
      healPerSec: 16,
      healRange: 230,
      ultChargeRate: 1.0,
      novaDmg: 65,
      novaHeal: 65,
      novaShield: 40,
      novaRadius: 250,
      accent: '#38bdf8',
      projRadius: 6,
      burstCount: 1,
      spread: 0.02
    },
    striker: {
      id: 'striker',
      name: 'Sát Thủ',
      role: 'Tốc Độ',
      hp: 105,
      shield: 55,
      speed: 310,
      fireRate: 0.19,
      dmg: 17,
      projSpeed: 940,
      range: 560,
      dashCd: 2.4,
      healPerSec: 12,
      healRange: 210,
      ultChargeRate: 1.05,
      novaDmg: 78,
      novaHeal: 50,
      novaShield: 30,
      novaRadius: 230,
      accent: '#fb7185',
      projRadius: 5,
      burstCount: 1,
      spread: 0.045
    },
    medic: {
      id: 'medic',
      name: 'Hộ Vệ',
      role: 'Hỗ Trợ',
      hp: 120,
      shield: 65,
      speed: 280,
      fireRate: 0.28,
      dmg: 16,
      projSpeed: 800,
      range: 480,
      dashCd: 2.8,
      healPerSec: 34,
      healRange: 320,
      ultChargeRate: 1.25,
      novaDmg: 48,
      novaHeal: 95,
      novaShield: 60,
      novaRadius: 310,
      accent: '#34d399',
      projRadius: 5.5,
      burstCount: 1,
      spread: 0.02
    }
  };

  const TEAM_COLORS = {
    cyan: { primary: '#22d3ee', glow: 'rgba(34,211,238,0.45)', name: 'Đội Lam' },
    coral: { primary: '#fb7185', glow: 'rgba(251,113,133,0.45)', name: 'Đội Hồng' }
  };

  const FFA_PALETTE = [
    '#38bdf8', '#fb7185', '#34d399', '#fbbf24',
    '#a78bfa', '#f472b6', '#2dd4bf', '#fb923c'
  ];

  const BOT_NAMES = [
    'NOVA', 'AURA', 'KAI', 'LYRA', 'ZED', 'IRIS', 'SOL', 'ECHO',
    'VIPER', 'SAGE', 'ORION', 'MILA', 'FLUX', 'NYX'
  ];

  // Symmetric cover obstacles (corridors >= 140px everywhere)
  const OBSTACLES = [
    // 4 inner tactical pillars around Nexus Zone
    { id: 'p1', x: 540, y: 310, w: 96, h: 42 },
    { id: 'p2', x: 540, y: 310, w: 42, h: 108 },

    { id: 'p3', x: 1164, y: 310, w: 96, h: 42 },
    { id: 'p4', x: 1218, y: 310, w: 42, h: 108 },

    { id: 'p5', x: 540, y: 848, w: 96, h: 42 },
    { id: 'p6', x: 540, y: 782, w: 42, h: 108 },

    { id: 'p7', x: 1164, y: 848, w: 96, h: 42 },
    { id: 'p8', x: 1218, y: 782, w: 42, h: 108 },

    // 2 side bunkers
    { id: 'b1', x: 250, y: 520, w: 46, h: 160 },
    { id: 'b2', x: 1504, y: 520, w: 46, h: 160 },

    // 2 top/bottom shields
    { id: 't1', x: 815, y: 155, w: 170, h: 38 },
    { id: 't2', x: 815, y: 1007, w: 170, h: 38 }
  ];

  // Boost pads for snappy traversal
  const BOOST_PADS = [
    { id: 'bp1', x: 400, y: 600, r: 34, dirX: 1, dirY: 0 },
    { id: 'bp2', x: 1400, y: 600, r: 34, dirX: -1, dirY: 0 },
    { id: 'bp3', x: 900, y: 270, r: 30, dirX: 0, dirY: 1 },
    { id: 'bp4', x: 900, y: 930, r: 30, dirX: 0, dirY: -1 }
  ];

  // Arena pickup spawn points (med/charge orbs)
  const PICKUP_SPAWNS = [
    { x: 200, y: 200, kind: 'med' },
    { x: 1600, y: 200, kind: 'charge' },
    { x: 200, y: 1000, kind: 'charge' },
    { x: 1600, y: 1000, kind: 'med' },
    { x: 900, y: 600, kind: 'core_big' }
  ];

  const TEAM_SPAWNS = {
    cyan: [
      { x: 120, y: 280 }, { x: 120, y: 460 }, { x: 120, y: 740 }, { x: 120, y: 920 }
    ],
    coral: [
      { x: 1680, y: 280 }, { x: 1680, y: 460 }, { x: 1680, y: 740 }, { x: 1680, y: 920 }
    ]
  };

  const FFA_SPAWNS = [
    { x: 130, y: 130 }, { x: 1670, y: 130 },
    { x: 130, y: 1070 }, { x: 1670, y: 1070 },
    { x: 130, y: 600 }, { x: 1670, y: 600 },
    { x: 900, y: 80 }, { x: 900, y: 1120 }
  ];

  // Deterministic PRNG (Mulberry32)
  function createRng(seed) {
    let a = (seed >>> 0) || 0x12345678;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function distSq(ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    return dx * dx + dy * dy;
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  function normAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  // Circle vs AABB push-out resolution
  function resolveCircleAABB(c, r, rect) {
    const closestX = clamp(c.x, rect.x, rect.x + rect.w);
    const closestY = clamp(c.y, rect.y, rect.y + rect.h);
    const dx = c.x - closestX;
    const dy = c.y - closestY;
    const d2 = dx * dx + dy * dy;
    if (d2 >= r * r) return false;
    if (d2 > 1e-6) {
      const d = Math.sqrt(d2);
      const push = r - d;
      c.x += (dx / d) * push;
      c.y += (dy / d) * push;
    } else {
      // Center is inside rect: push out along shallowest axis
      const left = c.x - rect.x;
      const right = rect.x + rect.w - c.x;
      const top = c.y - rect.y;
      const bottom = rect.y + rect.h - c.y;
      const min = Math.min(left, right, top, bottom);
      if (min === left) c.x = rect.x - r;
      else if (min === right) c.x = rect.x + rect.w + r;
      else if (min === top) c.y = rect.y - r;
      else c.y = rect.y + rect.h + r;
    }
    return true;
  }

  function pointInRect(x, y, rect, pad) {
    const p = pad || 0;
    return x >= rect.x - p && x <= rect.x + rect.w + p && y >= rect.y - p && y <= rect.y + rect.h + p;
  }

  // Segment vs AABB intersection (slab method)
  function segmentIntersectsRect(x1, y1, x2, y2, rect) {
    let t0 = 0;
    let t1 = 1;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const checks = [
      [-dx, x1 - rect.x],
      [dx, rect.x + rect.w - x1],
      [-dy, y1 - rect.y],
      [dy, rect.y + rect.h - y1]
    ];
    for (let i = 0; i < 4; i++) {
      const p = checks[i][0];
      const q = checks[i][1];
      if (Math.abs(p) < 1e-8) {
        if (q < 0) return false;
      } else {
        const r = q / p;
        if (p < 0) {
          if (r > t1) return false;
          if (r > t0) t0 = r;
        } else {
          if (r < t0) return false;
          if (r < t1) t1 = r;
        }
      }
    }
    return t0 <= t1;
  }

  function hasLineOfSight(x1, y1, x2, y2) {
    for (let i = 0; i < OBSTACLES.length; i++) {
      if (segmentIntersectsRect(x1, y1, x2, y2, OBSTACLES[i])) return false;
    }
    return true;
  }

  function sanitizeName(name) {
    const s = String(name || '').replace(/[^\p{L}\p{N}_\- ]/gu, '').trim().slice(0, 14);
    return s || 'Chiến Binh';
  }

  class GameSimulation {
    constructor(options) {
      const opts = options || {};
      this.mode = opts.mode === 'ffa' ? 'ffa' : 'team'; // 'team' | 'ffa'
      this.botCountTarget = typeof opts.botCount === 'number' ? clamp(opts.botCount, 0, MAX_PLAYERS) : 5;
      this.rng = createRng(opts.seed || Date.now());
      this.time = 0;
      this.roundTime = ROUND_DURATION;
      this.phase = 'playing'; // 'playing' | 'ended'
      this.winner = null;
      this.restartTimer = 0;
      this.nextId = 1;
      this.pactEpochCounter = 1;
      this.players = new Map();
      this.projectiles = [];
      this.orbs = [];
      this.events = [];
      this.teamScores = { cyan: 0, coral: 0 };
      this.zone = {
        x: NEXUS_X,
        y: NEXUS_Y,
        r: NEXUS_RADIUS,
        owner: null, // 'cyan' | 'coral' | playerId | null
        contested: false,
        progress: 0, // -1..1 for visual pulse
        tickAccum: 0
      };
      this.pickupTimers = PICKUP_SPAWNS.map((_, i) => (i === 4 ? 12 : 2));
      this.colorIdx = 0;
    }

    resetMatch(mode) {
      if (mode === 'team' || mode === 'ffa') this.mode = mode;
      this.time = 0;
      this.roundTime = ROUND_DURATION;
      this.phase = 'playing';
      this.winner = null;
      this.restartTimer = 0;
      this.projectiles = [];
      this.orbs = [];
      this.events = [];
      this.teamScores = { cyan: 0, coral: 0 };
      this.zone.owner = null;
      this.zone.contested = false;
      this.zone.progress = 0;
      this.zone.tickAccum = 0;
      this.pickupTimers = PICKUP_SPAWNS.map((_, i) => (i === 4 ? 10 : 1.5));

      const sorted = this.getSortedPlayers();
      for (let i = 0; i < sorted.length; i++) {
        const p = sorted[i];
        p.score = 0;
        p.cores = 0;
        p.kills = 0;
        p.deaths = 0;
        p.assists = 0;
        p.revives = 0;
        p.healingDone = 0;
        p.dmgDone = 0;
        p.betrays = 0;
        p.ult = 25;
        p.pactPartnerId = null;
        p.pendingTruceFrom = null;
        p.pendingTruceTimer = 0;
        p.wantedTimer = 0;
        p.truceCooldown = 0;
        p.warningHitBy = null;
        p.warningHitAt = -10;
        if (this.mode === 'team') {
          p.team = i % 2 === 0 ? 'cyan' : 'coral';
          p.color = TEAM_COLORS[p.team].primary;
        } else {
          p.team = p.id;
          p.color = FFA_PALETTE[i % FFA_PALETTE.length];
        }
        this.spawnPlayer(p, true);
      }
      this.emit({ type: 'roundStart', mode: this.mode });
    }

    emit(evt) {
      this.events.push(evt);
    }

    drainEvents() {
      const out = this.events;
      this.events = [];
      return out;
    }

    getSortedPlayers() {
      return Array.from(this.players.values()).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    }

    chooseTeamForNewPlayer() {
      if (this.mode === 'ffa') return null;
      let cyan = 0;
      let coral = 0;
      for (const p of this.players.values()) {
        if (p.team === 'cyan') cyan++;
        else if (p.team === 'coral') coral++;
      }
      return cyan <= coral ? 'cyan' : 'coral';
    }

    addPlayer(opts) {
      const id = opts.id || `p_${this.nextId++}`;
      const archetypeKey = ARCHETYPES[opts.archetype] ? opts.archetype : 'vanguard';
      const arch = ARCHETYPES[archetypeKey];
      const team = this.mode === 'team'
        ? (opts.team === 'cyan' || opts.team === 'coral' ? opts.team : this.chooseTeamForNewPlayer())
        : id;
      const color = this.mode === 'team'
        ? TEAM_COLORS[team].primary
        : FFA_PALETTE[this.colorIdx++ % FFA_PALETTE.length];

      const p = {
        id,
        name: sanitizeName(opts.name),
        archetype: archetypeKey,
        team,
        color,
        isBot: !!opts.isBot,
        x: NEXUS_X,
        y: NEXUS_Y,
        vx: 0,
        vy: 0,
        aimAngle: 0,
        hp: arch.hp,
        maxHp: arch.hp,
        shield: arch.shield,
        maxShield: arch.shield,
        tempShield: 0,
        tempShieldTimer: 0,
        shieldDelay: 0,
        alive: true,
        downed: false,
        bleedout: 0,
        finisherHp: 80,
        reviveProgress: 0,
        reviveBy: null,
        reviveGrace: 0,
        respawnTimer: 0,
        invuln: 1.5,
        hasteTimer: 0,
        boostTimer: 0,
        boostDirX: 0,
        boostDirY: 0,
        dashTimer: 0,
        dashCd: 0,
        dashDirX: 1,
        dashDirY: 0,
        fireCd: 0,
        ult: 25,
        beamTargetId: null,
        beamActive: false,
        beamKind: null, // 'heal' | 'revive' | 'truce'
        pactPartnerId: null,
        pactEpoch: 0,
        pendingTruceFrom: null,
        pendingTruceTimer: 0,
        truceCooldown: 0,
        wantedTimer: 0,
        warningHitBy: null,
        warningHitAt: -10,
        score: 0,
        cores: 0,
        kills: 0,
        deaths: 0,
        assists: 0,
        revives: 0,
        healingDone: 0,
        dmgDone: 0,
        betrays: 0,
        lastDamagedBy: null,
        lastDamagedAt: -10,
        lastHealedBy: null,
        lastHealedAt: -10,
        damageContributors: {},
        input: {
          moveX: 0,
          moveY: 0,
          aimX: NEXUS_X,
          aimY: NEXUS_Y,
          aimAngle: 0,
          fire: false,
          support: false,
          dash: false,
          ult: false,
          breakPact: false
        },
        botMem: {
          strafeDir: this.rng() > 0.5 ? 1 : -1,
          strafeTimer: 1 + this.rng() * 1.5,
          focusId: null,
          focusTimer: 0,
          wanderX: NEXUS_X,
          wanderY: NEXUS_Y
        }
      };

      this.players.set(id, p);
      this.spawnPlayer(p, false);
      return p;
    }

    setPlayerArchetype(id, archKey) {
      const p = this.players.get(id);
      if (!p || !ARCHETYPES[archKey]) return;
      if (p.archetype === archKey) return;
      const arch = ARCHETYPES[archKey];
      p.archetype = archKey;
      p.maxHp = arch.hp;
      p.maxShield = arch.shield;
      if (p.alive && !p.downed) {
        p.hp = Math.min(p.hp, p.maxHp);
        p.shield = Math.min(p.shield, p.maxShield);
      }
      this.spawnPlayer(p, false);
    }

    setPlayerTeam(id, team) {
      if (this.mode !== 'team') return;
      const p = this.players.get(id);
      if (!p || (team !== 'cyan' && team !== 'coral')) return;
      p.team = team;
      p.color = TEAM_COLORS[team].primary;
      this.clearBeam(p);
      this.spawnPlayer(p, false);
    }

    clearBeam(p) {
      p.beamTargetId = null;
      p.beamActive = false;
      p.beamKind = null;
    }

    breakPactSymmetric(p, triggerBetrayal, attackerId) {
      if (!p || !p.pactPartnerId) return;
      const partner = this.players.get(p.pactPartnerId);
      const pactIdA = p.id;
      const pactIdB = p.pactPartnerId;
      p.pactPartnerId = null;
      if (partner && partner.pactPartnerId === p.id) {
        partner.pactPartnerId = null;
      }
      if (triggerBetrayal && partner) {
        const betrayer = this.players.get(attackerId || p.id) || p;
        const victim = betrayer.id === p.id ? partner : p;
        betrayer.betrays++;
        betrayer.wantedTimer = 4.0;
        betrayer.truceCooldown = 8.0;
        betrayer.cores += 3;
        this.addScore(betrayer, 15);
        // Shockwave push on victim
        if (victim.alive) {
          const dx = victim.x - betrayer.x;
          const dy = victim.y - betrayer.y;
          const d = Math.hypot(dx, dy) || 1;
          this.applyKnockback(victim, (dx / d) * 260, (dy / d) * 260);
          this.applyDamage(betrayer, victim, 35, { isBetrayal: true });
        }
        this.emit({
          type: 'betrayal',
          betrayerId: betrayer.id,
          betrayerName: betrayer.name,
          victimId: victim.id,
          victimName: victim.name,
          x: betrayer.x,
          y: betrayer.y
        });
      } else {
        this.emit({
          type: 'pactBroken',
          aId: pactIdA,
          bId: pactIdB,
          x: p.x,
          y: p.y
        });
      }
    }

    // Atomic cleanup on disconnect/removal
    removeEntity(id) {
      const p = this.players.get(id);
      if (!p) return;
      if (p.pactPartnerId) {
        this.breakPactSymmetric(p, false);
      }
      for (const other of this.players.values()) {
        if (other.beamTargetId === id) this.clearBeam(other);
        if (other.reviveBy === id) other.reviveBy = null;
        if (other.pendingTruceFrom === id) {
          other.pendingTruceFrom = null;
          other.pendingTruceTimer = 0;
        }
        if (other.warningHitBy === id) other.warningHitBy = null;
        if (other.lastDamagedBy === id) other.lastDamagedBy = null;
        if (other.damageContributors[id]) delete other.damageContributors[id];
      }
      this.players.delete(id);
    }

    syncBots(targetTotal) {
      const maxTotal = clamp(typeof targetTotal === 'number' ? targetTotal : this.botCountTarget, 2, MAX_PLAYERS);
      let humans = 0;
      const bots = [];
      for (const p of this.players.values()) {
        if (p.isBot) bots.push(p);
        else humans++;
      }
      const desiredBots = Math.max(0, Math.min(this.botCountTarget, maxTotal - humans));
      while (bots.length < desiredBots && this.players.size < MAX_PLAYERS) {
        const usedNames = new Set(Array.from(this.players.values()).map((x) => x.name));
        let bName = BOT_NAMES.find((n) => !usedNames.has(n)) || `BOT-${bots.length + 1}`;
        const archList = ['vanguard', 'striker', 'medic'];
        const arch = archList[(bots.length + Math.floor(this.rng() * 3)) % 3];
        const bot = this.addPlayer({ name: bName, archetype: arch, isBot: true });
        bots.push(bot);
      }
      while (bots.length > desiredBots) {
        const b = bots.pop();
        this.removeEntity(b.id);
      }
    }

    spawnPlayer(p, fresh) {
      const arch = ARCHETYPES[p.archetype];
      let pool = this.mode === 'team' ? (TEAM_SPAWNS[p.team] || TEAM_SPAWNS.cyan) : FFA_SPAWNS;
      // Pick spawn point farthest from living enemies
      let best = pool[Math.floor(this.rng() * pool.length)];
      let bestMinD = -1;
      for (let i = 0; i < pool.length; i++) {
        const sp = pool[i];
        let minD = 99999;
        for (const other of this.players.values()) {
          if (other.id === p.id || !other.alive) continue;
          if (this.areAllies(p, other)) continue;
          const d = dist(sp.x, sp.y, other.x, other.y);
          if (d < minD) minD = d;
        }
        if (minD > bestMinD) {
          bestMinD = minD;
          best = sp;
        }
      }
      p.x = best.x + (this.rng() - 0.5) * 32;
      p.y = best.y + (this.rng() - 0.5) * 32;
      p.vx = 0;
      p.vy = 0;
      p.hp = arch.hp;
      p.maxHp = arch.hp;
      p.shield = arch.shield;
      p.maxShield = arch.shield;
      p.tempShield = 0;
      p.tempShieldTimer = 0;
      p.shieldDelay = 0;
      p.alive = true;
      p.downed = false;
      p.bleedout = 0;
      p.finisherHp = 80;
      p.reviveProgress = 0;
      p.reviveBy = null;
      p.reviveGrace = 0;
      p.invuln = fresh ? 1.8 : 2.0;
      p.dashTimer = 0;
      p.boostTimer = 0;
      p.hasteTimer = 0;
      p.damageContributors = {};
      this.clearBeam(p);
      this.clampAndResolvePlayer(p);
    }

    areAllies(a, b) {
      if (!a || !b || a.id === b.id) return false;
      if (this.mode === 'team') return a.team === b.team;
      return a.pactPartnerId === b.id && b.pactPartnerId === a.id;
    }

    addScore(p, amount) {
      if (!p || amount <= 0) return;
      p.score += amount;
      if (this.mode === 'team' && (p.team === 'cyan' || p.team === 'coral')) {
        this.teamScores[p.team] += amount;
      }
    }

    addUlt(p, amount) {
      if (!p || !p.alive) return;
      const arch = ARCHETYPES[p.archetype];
      p.ult = clamp(p.ult + amount * arch.ultChargeRate, 0, 100);
    }

    applyKnockback(p, kx, ky) {
      p.vx += kx;
      p.vy += ky;
    }

    clampAndResolvePlayer(p) {
      for (let i = 0; i < OBSTACLES.length; i++) {
        resolveCircleAABB(p, PLAYER_RADIUS, OBSTACLES[i]);
      }
      p.x = clamp(p.x, PLAYER_RADIUS + 14, WORLD_W - PLAYER_RADIUS - 14);
      p.y = clamp(p.y, PLAYER_RADIUS + 14, WORLD_H - PLAYER_RADIUS - 14);
    }

    step(dtRaw) {
      const dt = Math.min(Math.max(dtRaw || FIXED_DT, 0), 0.05);
      if (this.phase === 'ended') {
        this.restartTimer -= dt;
        if (this.restartTimer <= 0) {
          this.resetMatch(this.mode);
        }
        return;
      }

      this.time += dt;
      this.roundTime = Math.max(0, this.roundTime - dt);

      const players = this.getSortedPlayers();

      // PHASE 1: Timers & Passive Regen
      for (let i = 0; i < players.length; i++) {
        const p = players[i];
        if (!p.alive) {
          p.respawnTimer -= dt;
          if (p.respawnTimer <= 0) {
            this.spawnPlayer(p, false);
            this.emit({ type: 'respawn', id: p.id, x: p.x, y: p.y, color: p.color });
          }
          continue;
        }
        if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
        if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt);
        if (p.fireCd > 0) p.fireCd = Math.max(0, p.fireCd - dt);
        if (p.hasteTimer > 0) p.hasteTimer = Math.max(0, p.hasteTimer - dt);
        if (p.boostTimer > 0) p.boostTimer = Math.max(0, p.boostTimer - dt);
        if (p.wantedTimer > 0) p.wantedTimer = Math.max(0, p.wantedTimer - dt);
        if (p.truceCooldown > 0) p.truceCooldown = Math.max(0, p.truceCooldown - dt);
        if (p.pendingTruceTimer > 0) {
          p.pendingTruceTimer -= dt;
          if (p.pendingTruceTimer <= 0) {
            p.pendingTruceFrom = null;
          }
        }
        if (p.tempShieldTimer > 0) {
          p.tempShieldTimer -= dt;
          if (p.tempShieldTimer <= 0) p.tempShield = 0;
        }
        if (p.shieldDelay > 0) p.shieldDelay = Math.max(0, p.shieldDelay - dt);
        else if (!p.downed && p.shield < p.maxShield) {
          p.shield = Math.min(p.maxShield, p.shield + 10 * dt);
        }

        // Passive ult charge
        if (!p.downed) {
          this.addUlt(p, 2.5 * dt);
        }

        // Handle clean Pact break request (B key)
        if (p.input.breakPact && p.pactPartnerId) {
          p.input.breakPact = false;
          this.breakPactSymmetric(p, false);
        } else {
          p.input.breakPact = false;
        }

        // Decay revive progress if nobody reviving after grace period
        if (p.downed) {
          if (p.reviveBy) {
            // Will be updated during beam phase
            p.reviveGrace = 0.4;
          } else {
            if (p.reviveGrace > 0) p.reviveGrace -= dt;
            else p.reviveProgress = Math.max(0, p.reviveProgress - 0.35 * dt);
            p.bleedout -= dt;
          }
        }
      }

      // PHASE 2: Bot AI
      for (let i = 0; i < players.length; i++) {
        const p = players[i];
        if (p.isBot && p.alive) {
          this.updateBot(p, players, dt);
        }
      }

      // PHASE 3: Movement, Dash & Sub-stepped Obstacle Collision
      for (let i = 0; i < players.length; i++) {
        const p = players[i];
        if (!p.alive) continue;
        const arch = ARCHETYPES[p.archetype];

        // Update aim angle
        if (typeof p.input.aimAngle === 'number' && isFinite(p.input.aimAngle)) {
          p.aimAngle = p.input.aimAngle;
        } else if (typeof p.input.aimX === 'number' && typeof p.input.aimY === 'number') {
          p.aimAngle = Math.atan2(p.input.aimY - p.y, p.input.aimX - p.x);
        }

        // Start dash if requested
        if (!p.downed && p.input.dash && p.dashCd <= 0 && p.dashTimer <= 0) {
          let dx = p.input.moveX;
          let dy = p.input.moveY;
          const mag = Math.hypot(dx, dy);
          if (mag < 0.1) {
            dx = Math.cos(p.aimAngle);
            dy = Math.sin(p.aimAngle);
          } else {
            dx /= mag;
            dy /= mag;
          }
          p.dashDirX = dx;
          p.dashDirY = dy;
          p.dashTimer = 0.18;
          p.dashCd = arch.dashCd;
          p.invuln = Math.max(p.invuln, 0.22);
          this.emit({ type: 'dash', id: p.id, x: p.x, y: p.y, dx, dy, color: p.color });
        }
        p.input.dash = false;

        // Calculate desired velocity
        let speed = p.downed ? 78 : arch.speed;
        if (p.hasteTimer > 0 && !p.downed) speed *= 1.18;
        if (p.boostTimer > 0 && !p.downed) speed *= 1.42;

        let mx = clamp(p.input.moveX || 0, -1, 1);
        let my = clamp(p.input.moveY || 0, -1, 1);
        const mm = Math.hypot(mx, my);
        if (mm > 1) { mx /= mm; my /= mm; }

        let targetVx = mx * speed;
        let targetVy = my * speed;
        if (p.boostTimer > 0 && !p.downed) {
          targetVx += p.boostDirX * 140;
          targetVy += p.boostDirY * 140;
        }

        if (p.dashTimer > 0) {
          p.dashTimer = Math.max(0, p.dashTimer - dt);
          const dashSpeed = 165 / 0.18; // ~916 px/s
          p.vx = p.dashDirX * dashSpeed;
          p.vy = p.dashDirY * dashSpeed;
        } else {
          const blend = 1 - Math.exp(-12 * dt);
          p.vx += (targetVx - p.vx) * blend;
          p.vy += (targetVy - p.vy) * blend;
        }

        // Sub-stepped integration to avoid tunneling
        const stepSpeed = Math.hypot(p.vx, p.vy) * dt;
        const subSteps = Math.max(1, Math.ceil(stepSpeed / (PLAYER_RADIUS * 0.5)));
        const subDt = dt / subSteps;
        for (let s = 0; s < subSteps; s++) {
          p.x += p.vx * subDt;
          p.y += p.vy * subDt;
          this.clampAndResolvePlayer(p);
        }

        // Boost pads
        if (!p.downed) {
          for (let b = 0; b < BOOST_PADS.length; b++) {
            const pad = BOOST_PADS[b];
            if (distSq(p.x, p.y, pad.x, pad.y) <= (pad.r + PLAYER_RADIUS * 0.5) ** 2) {
              if (p.boostTimer < 0.8) {
                p.boostTimer = 1.6;
                p.boostDirX = pad.dirX;
                p.boostDirY = pad.dirY;
                this.emit({ type: 'boost', id: p.id, x: pad.x, y: pad.y, color: '#38bdf8' });
              }
            }
          }
        }
      }

      // Soft player-player separation (skip dashing players for smooth dash-through)
      for (let i = 0; i < players.length; i++) {
        const a = players[i];
        if (!a.alive || a.dashTimer > 0) continue;
        for (let j = i + 1; j < players.length; j++) {
          const b = players[j];
          if (!b.alive || b.dashTimer > 0) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          const minD = PLAYER_RADIUS * 2;
          if (d < minD && d > 1e-4) {
            const push = (minD - d) * 0.5;
            const nx = dx / d;
            const ny = dy / d;
            a.x -= nx * push;
            a.y -= ny * push;
            b.x += nx * push;
            b.y += ny * push;
            this.clampAndResolvePlayer(a);
            this.clampAndResolvePlayer(b);
          }
        }
      }

      // PHASE 4: Pulse Nova Ultimate (Q)
      for (let i = 0; i < players.length; i++) {
        const p = players[i];
        if (!p.alive || p.downed) { p.input.ult = false; continue; }
        if (p.input.ult && p.ult >= 100) {
          p.input.ult = false;
          this.triggerPulseNova(p, players);
        } else {
          p.input.ult = false;
        }
      }

      // PHASE 5: Firing & Projectiles (before revive so dead targets can't zombie-revive)
      for (let i = 0; i < players.length; i++) {
        const p = players[i];
        if (!p.alive || p.downed) continue;
        if (p.input.fire && p.fireCd <= 0) {
          this.fireProjectile(p);
        }
      }
      this.updateProjectiles(players, dt);

      // PHASE 6: Support Beam & Revive
      for (let i = 0; i < players.length; i++) {
        const p = players[i];
        p.reviveBy = null;
      }
      for (let i = 0; i < players.length; i++) {
        const p = players[i];
        if (!p.alive || p.downed || p.input.fire || !p.input.support) {
          this.clearBeam(p);
          continue;
        }
        this.updateSupportBeam(p, players, dt);
      }

      // PHASE 7: Bleedout & Round Transitions
      for (let i = 0; i < players.length; i++) {
        const p = players[i];
        if (p.alive && p.downed && p.bleedout <= 0) {
          this.eliminatePlayer(p, this.players.get(p.lastDamagedBy), false);
        }
      }

      // PHASE 8: Orbs / Energy Cores & Pickups
      this.updatePickupsAndOrbs(players, dt);

      // PHASE 9: Nexus Control Zone
      this.updateNexusZone(players, dt);

      // PHASE 10: Check Win Conditions
      this.checkRoundEnd(players);
    }

    fireProjectile(p) {
      const arch = ARCHETYPES[p.archetype];
      p.fireCd = arch.fireRate;
      const spreadOffset = (this.rng() - 0.5) * arch.spread;
      const angle = p.aimAngle + spreadOffset;
      const muzzleDist = PLAYER_RADIUS + 8;
      const sx = p.x + Math.cos(angle) * muzzleDist;
      const sy = p.y + Math.sin(angle) * muzzleDist;
      this.projectiles.push({
        id: this.nextId++,
        ownerId: p.id,
        team: p.team,
        pactEpochAtFire: p.pactEpoch,
        x: sx,
        y: sy,
        vx: Math.cos(angle) * arch.projSpeed,
        vy: Math.sin(angle) * arch.projSpeed,
        dmg: arch.dmg,
        distLeft: arch.range,
        maxDist: arch.range,
        color: p.color,
        radius: arch.projRadius
      });
      this.emit({ type: 'shoot', id: p.id, x: sx, y: sy, angle, color: p.color, archetype: p.archetype });
    }

    updateProjectiles(players, dt) {
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        const moveDist = Math.hypot(pr.vx, pr.vy) * dt;
        const steps = Math.max(1, Math.ceil(moveDist / 14));
        const sdt = dt / steps;
        let remove = false;

        for (let s = 0; s < steps && !remove; s++) {
          pr.x += pr.vx * sdt;
          pr.y += pr.vy * sdt;
          pr.distLeft -= moveDist / steps;

          if (pr.x < 10 || pr.x > WORLD_W - 10 || pr.y < 10 || pr.y > WORLD_H - 10 || pr.distLeft <= 0) {
            remove = true;
            break;
          }
          for (let o = 0; o < OBSTACLES.length; o++) {
            if (pointInRect(pr.x, pr.y, OBSTACLES[o], pr.radius * 0.5)) {
              this.emit({ type: 'wallHit', x: pr.x, y: pr.y, color: pr.color });
              remove = true;
              break;
            }
          }
          if (remove) break;

          // Check player collisions
          for (let j = 0; j < players.length; j++) {
            const t = players[j];
            if (!t.alive || t.id === pr.ownerId) continue;
            if (distSq(pr.x, pr.y, t.x, t.y) > (PLAYER_RADIUS + pr.radius) ** 2) continue;

            const owner = this.players.get(pr.ownerId);
            // Team friendly-fire ignored
            if (this.mode === 'team' && pr.team === t.team) continue;

            // FFA Pact guard (ignore pre-pact projectile, intentional double-hit betrays!)
            if (this.mode === 'ffa' && owner && this.areAllies(owner, t)) {
              if (pr.pactEpochAtFire !== owner.pactEpoch) {
                continue;
              }
              remove = true;
              if (t.warningHitBy === owner.id && this.time - t.warningHitAt >= 0.12 && this.time - t.warningHitAt <= 0.85) {
                this.breakPactSymmetric(owner, true, owner.id);
              } else {
                t.warningHitBy = owner.id;
                t.warningHitAt = this.time;
                this.emit({ type: 'pactWarn', attackerId: owner.id, victimId: t.id, x: t.x, y: t.y });
              }
              break;
            }

            // Skip invulnerable targets (consume projectile if enemy)
            if (t.invuln > 0) {
              remove = true;
              this.emit({ type: 'shieldDeflect', x: pr.x, y: pr.y, color: '#e2e8f0' });
              break;
            }

            this.applyDamage(owner, t, pr.dmg, {
              kx: (pr.vx / (Math.hypot(pr.vx, pr.vy) || 1)) * 75,
              ky: (pr.vy / (Math.hypot(pr.vx, pr.vy) || 1)) * 75
            });
            remove = true;
            break;
          }
        }

        if (remove) {
          this.projectiles.splice(i, 1);
        }
      }
    }

    applyDamage(attacker, target, amount, opts) {
      if (!target || !target.alive || amount <= 0) return;
      const options = opts || {};
      target.shieldDelay = 2.6;

      if (attacker) {
        attacker.dmgDone += amount;
        target.lastDamagedBy = attacker.id;
        target.lastDamagedAt = this.time;
        target.damageContributors[attacker.id] = (target.damageContributors[attacker.id] || 0) + amount;
        this.addUlt(attacker, amount * 0.25);
      }

      if (options.kx || options.ky) {
        this.applyKnockback(target, options.kx || 0, options.ky || 0);
      }

      if (target.downed) {
        target.finisherHp -= amount;
        this.emit({ type: 'hit', targetId: target.id, attackerId: attacker && attacker.id, x: target.x, y: target.y, amount: Math.round(amount), shield: false, downed: true });
        if (target.finisherHp <= 0) {
          this.eliminatePlayer(target, attacker, true);
        }
        return;
      }

      let rem = amount;
      let hitShield = false;
      if (target.tempShield > 0) {
        const absorb = Math.min(target.tempShield, rem);
        target.tempShield -= absorb;
        rem -= absorb;
        hitShield = true;
      }
      if (rem > 0 && target.shield > 0) {
        const absorb = Math.min(target.shield, rem);
        target.shield -= absorb;
        rem -= absorb;
        hitShield = true;
        if (target.shield <= 0) {
          this.emit({ type: 'shieldBreak', id: target.id, x: target.x, y: target.y, color: target.color });
        }
      }
      if (rem > 0) {
        target.hp -= rem;
      }

      this.emit({
        type: 'hit',
        targetId: target.id,
        attackerId: attacker && attacker.id,
        x: target.x,
        y: target.y,
        amount: Math.round(amount),
        shield: hitShield && rem === 0
      });

      if (target.hp <= 0) {
        target.hp = 0;
        target.downed = true;
        target.bleedout = 6.0;
        target.finisherHp = 80;
        target.reviveProgress = 0;
        target.reviveBy = null;
        target.reviveGrace = 0;
        this.clearBeam(target);
        this.emit({
          type: 'downed',
          targetId: target.id,
          targetName: target.name,
          attackerId: attacker && attacker.id,
          attackerName: attacker ? attacker.name : 'Đấu Trường',
          x: target.x,
          y: target.y,
          color: target.color
        });
      }
    }

    eliminatePlayer(victim, killer, isExecute) {
      if (!victim.alive) return;
      victim.alive = false;
      victim.downed = false;
      victim.respawnTimer = 3.2;
      victim.deaths++;
      this.clearBeam(victim);

      if (victim.pactPartnerId) {
        this.breakPactSymmetric(victim, false);
      }

      // Drop Energy Cores
      const dropCount = (victim.wantedTimer > 0 ? 6 : 3) + Math.min(4, Math.floor(victim.cores * 0.25));
      for (let i = 0; i < dropCount; i++) {
        const ang = (Math.PI * 2 * i) / dropCount + this.rng() * 0.5;
        const spd = 70 + this.rng() * 110;
        this.orbs.push({
          id: this.nextId++,
          kind: 'core',
          x: victim.x,
          y: victim.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          value: 4,
          life: 16
        });
      }

      if (killer && killer.id !== victim.id) {
        killer.kills++;
        const pts = isExecute ? 14 : 10;
        const bounty = victim.wantedTimer > 0 ? 12 : 0;
        this.addScore(killer, pts + bounty);
        killer.cores += 1 + (victim.wantedTimer > 0 ? 2 : 0);
        this.addUlt(killer, 12);

        // Credit pact partner assist bonus in FFA!
        if (this.mode === 'ffa' && killer.pactPartnerId) {
          const partner = this.players.get(killer.pactPartnerId);
          if (partner && partner.alive) {
            partner.assists++;
            this.addScore(partner, 5);
            partner.cores += 1;
          }
        }
      }

      // Credit recent damage/heal assists
      for (const cid in victim.damageContributors) {
        if (killer && cid === killer.id) continue;
        const c = this.players.get(cid);
        if (c && victim.damageContributors[cid] >= 25) {
          c.assists++;
          this.addScore(c, 4);
        }
      }

      victim.wantedTimer = 0;
      victim.damageContributors = {};

      this.emit({
        type: 'ko',
        victimId: victim.id,
        victimName: victim.name,
        killerId: killer && killer.id,
        killerName: killer ? killer.name : 'Hết Giờ',
        isExecute: !!isExecute,
        x: victim.x,
        y: victim.y,
        color: victim.color
      });
    }

    updateSupportBeam(p, players, dt) {
      const arch = ARCHETYPES[p.archetype];
      const maxRange = arch.healRange;
      const maxCone = 0.52; // ~30 deg forgiving aim cone

      let best = null;
      let bestScore = -1e9;
      for (let i = 0; i < players.length; i++) {
        const t = players[i];
        if (!t.alive || t.id === p.id) continue;
        const d = dist(p.x, p.y, t.x, t.y);
        if (d > maxRange) continue;
        const angTo = Math.atan2(t.y - p.y, t.x - p.x);
        const diff = Math.abs(normAngle(angTo - p.aimAngle));
        if (diff > maxCone) continue;
        if (!hasLineOfSight(p.x, p.y, t.x, t.y)) continue;

        const isAlly = this.areAllies(p, t);
        // Priority: downed ally > injured ally > downed anyone > truce/rival
        let prio = 0;
        if (t.downed && isAlly) prio += 1000;
        else if (isAlly && t.hp < t.maxHp) prio += 600 + (1 - t.hp / t.maxHp) * 200;
        else if (t.downed) prio += 450;
        else if (isAlly) prio += 300;
        else if (this.mode === 'ffa' && t.truceCooldown <= 0 && p.truceCooldown <= 0) prio += 180;
        else continue; // Don't beam enemies in Team mode!

        const score = prio - diff * 200 - d * 0.4;
        if (score > bestScore) {
          bestScore = score;
          best = t;
        }
      }

      if (!best) {
        this.clearBeam(p);
        return;
      }

      p.beamTargetId = best.id;
      p.beamActive = true;

      // Case 1: Reviving a downed player (ally OR rival in FFA!)
      if (best.downed) {
        p.beamKind = 'revive';
        best.reviveBy = p.id;
        best.reviveGrace = 0.4;
        const reviveSpeed = p.archetype === 'medic' ? 1 / 1.35 : 1 / 1.8;
        best.reviveProgress = Math.min(1, best.reviveProgress + reviveSpeed * dt);

        if (best.reviveProgress >= 1) {
          best.downed = false;
          best.bleedout = 0;
          best.reviveProgress = 0;
          best.reviveBy = null;
          best.hp = Math.round(best.maxHp * 0.5);
          best.shield = Math.round(best.maxShield * 0.3);
          best.invuln = 1.0;
          best.hasteTimer = 1.2;
          p.revives++;
          p.assists++;
          this.addScore(p, 12);
          this.addUlt(p, 10);
          p.cores += 1;

          // Reviving a stranger in FFA automatically forms a Pact!
          if (this.mode === 'ffa' && !this.areAllies(p, best) && !p.pactPartnerId && !best.pactPartnerId && p.truceCooldown <= 0 && best.truceCooldown <= 0) {
            this.formPact(p, best);
          }

          this.emit({
            type: 'revive',
            healerId: p.id,
            healerName: p.name,
            targetId: best.id,
            targetName: best.name,
            x: best.x,
            y: best.y
          });
        }
        return;
      }

      // Case 2: FFA Truce / Pact system when beaming a non-allied living player
      if (this.mode === 'ffa' && !this.areAllies(p, best)) {
        p.beamKind = 'truce';
        if (!p.pactPartnerId && !best.pactPartnerId && p.truceCooldown <= 0 && best.truceCooldown <= 0) {
          if (p.pendingTruceFrom === best.id && p.pendingTruceTimer > 0) {
            // Mutual heal! Form Pact!
            this.formPact(p, best);
          } else if (best.pendingTruceFrom !== p.id) {
            best.pendingTruceFrom = p.id;
            best.pendingTruceTimer = 6.0;
            this.emit({
              type: 'truceSent',
              fromId: p.id,
              fromName: p.name,
              toId: best.id,
              toName: best.name,
              x: best.x,
              y: best.y
            });
          }
        }
      } else {
        p.beamKind = 'heal';
      }

      // Apply Healing + Shield Regen + Haste
      best.hasteTimer = Math.max(best.hasteTimer, 0.35);
      const healAmt = arch.healPerSec * dt;
      let effective = 0;
      if (best.hp < best.maxHp) {
        const add = Math.min(best.maxHp - best.hp, healAmt);
        best.hp += add;
        effective += add;
      } else if (best.shield < best.maxShield) {
        const add = Math.min(best.maxShield - best.shield, healAmt * 0.75);
        best.shield += add;
        effective += add;
      }

      if (effective > 0) {
        p.healingDone += effective;
        best.lastHealedBy = p.id;
        best.lastHealedAt = this.time;
        this.addUlt(p, effective * 0.45);
        if (Math.floor((p.healingDone - effective) / 18) < Math.floor(p.healingDone / 18)) {
          this.addScore(p, 2);
          this.emit({ type: 'healTick', healerId: p.id, targetId: best.id, x: best.x, y: best.y, amount: 18 });
        }
      }
    }

    formPact(a, b) {
      if (a.pactPartnerId) this.breakPactSymmetric(a, false);
      if (b.pactPartnerId) this.breakPactSymmetric(b, false);
      const epoch = ++this.pactEpochCounter;
      a.pactPartnerId = b.id;
      b.pactPartnerId = a.id;
      a.pactEpoch = epoch;
      b.pactEpoch = epoch;
      a.pendingTruceFrom = null;
      b.pendingTruceFrom = null;
      a.pendingTruceTimer = 0;
      b.pendingTruceTimer = 0;
      this.addScore(a, 6);
      this.addScore(b, 6);
      this.emit({
        type: 'pactFormed',
        aId: a.id,
        aName: a.name,
        bId: b.id,
        bName: b.name,
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2
      });
    }

    triggerPulseNova(p, players) {
      const arch = ARCHETYPES[p.archetype];
      p.ult = 0;
      this.emit({
        type: 'nova',
        id: p.id,
        x: p.x,
        y: p.y,
        r: arch.novaRadius,
        color: p.color,
        archetype: p.archetype
      });

      // Self shield burst
      p.tempShield = Math.max(p.tempShield, arch.novaShield * 0.7);
      p.tempShieldTimer = 5.0;

      for (let i = 0; i < players.length; i++) {
        const t = players[i];
        if (!t.alive || t.id === p.id) continue;
        const d = dist(p.x, p.y, t.x, t.y);
        if (d > arch.novaRadius) continue;

        if (this.areAllies(p, t)) {
          if (t.downed) {
            t.downed = false;
            t.bleedout = 0;
            t.reviveProgress = 0;
            t.hp = Math.round(t.maxHp * 0.55);
            t.invuln = 1.0;
            p.revives++;
            this.addScore(p, 12);
            this.emit({ type: 'revive', healerId: p.id, healerName: p.name, targetId: t.id, targetName: t.name, x: t.x, y: t.y });
          } else {
            const heal = Math.min(t.maxHp - t.hp, arch.novaHeal);
            t.hp += heal;
            t.tempShield = Math.max(t.tempShield, arch.novaShield);
            t.tempShieldTimer = 5.0;
            t.hasteTimer = Math.max(t.hasteTimer, 2.5);
            p.healingDone += heal;
            this.addScore(p, 3);
            this.emit({ type: 'healTick', healerId: p.id, targetId: t.id, x: t.x, y: t.y, amount: Math.round(heal + arch.novaShield) });
          }
        } else if (t.invuln <= 0) {
          const dx = t.x - p.x;
          const dy = t.y - p.y;
          const len = Math.hypot(dx, dy) || 1;
          this.applyDamage(p, t, arch.novaDmg, {
            kx: (dx / len) * 340,
            ky: (dy / len) * 340
          });
        }
      }
    }

    updatePickupsAndOrbs(players, dt) {
      // Respawn map pickups
      for (let i = 0; i < PICKUP_SPAWNS.length; i++) {
        const sp = PICKUP_SPAWNS[i];
        const exists = this.orbs.some((o) => o.spawnIdx === i);
        if (exists) continue;
        this.pickupTimers[i] -= dt;
        if (this.pickupTimers[i] <= 0) {
          this.orbs.push({
            id: this.nextId++,
            spawnIdx: i,
            kind: sp.kind,
            x: sp.x,
            y: sp.y,
            vx: 0,
            vy: 0,
            value: sp.kind === 'core_big' ? 12 : 1,
            life: 999
          });
          this.pickupTimers[i] = sp.kind === 'core_big' ? 18 : 14;
        }
      }

      // Move & collect orbs
      for (let i = this.orbs.length - 1; i >= 0; i--) {
        const o = this.orbs[i];
        o.life -= dt;
        if (o.life <= 0) {
          this.orbs.splice(i, 1);
          continue;
        }
        o.vx *= Math.exp(-5 * dt);
        o.vy *= Math.exp(-5 * dt);
        o.x = clamp(o.x + o.vx * dt, 30, WORLD_W - 30);
        o.y = clamp(o.y + o.vy * dt, 30, WORLD_H - 30);
        for (let ob = 0; ob < OBSTACLES.length; ob++) {
          resolveCircleAABB(o, 10, OBSTACLES[ob]);
        }

        // Magnetize & collect by nearest living non-downed player
        let collector = null;
        let minD = 9999;
        for (let j = 0; j < players.length; j++) {
          const p = players[j];
          if (!p.alive || p.downed) continue;
          const d = dist(p.x, p.y, o.x, o.y);
          if (o.kind === 'core' && d < 120) {
            const dx = p.x - o.x;
            const dy = p.y - o.y;
            const pull = (1 - d / 120) * 420 * dt;
            o.x += (dx / (d || 1)) * pull;
            o.y += (dy / (d || 1)) * pull;
          }
          if (d < PLAYER_RADIUS + 16 && d < minD) {
            minD = d;
            collector = p;
          }
        }

        if (collector) {
          if (o.kind === 'core' || o.kind === 'core_big') {
            collector.cores += o.kind === 'core_big' ? 3 : 1;
            this.addScore(collector, o.value);
            this.addUlt(collector, o.kind === 'core_big' ? 16 : 6);
            this.emit({ type: 'coreCollect', id: collector.id, x: o.x, y: o.y, value: o.value });
          } else if (o.kind === 'med') {
            const heal = Math.min(collector.maxHp - collector.hp, 55);
            collector.hp += heal;
            collector.shield = Math.min(collector.maxShield, collector.shield + 25);
            this.emit({ type: 'pickup', id: collector.id, kind: 'med', x: o.x, y: o.y });
          } else if (o.kind === 'charge') {
            this.addUlt(collector, 28);
            collector.hasteTimer = Math.max(collector.hasteTimer, 2.5);
            this.emit({ type: 'pickup', id: collector.id, kind: 'charge', x: o.x, y: o.y });
          }
          this.orbs.splice(i, 1);
        }
      }
    }

    updateNexusZone(players, dt) {
      const occupants = [];
      for (let i = 0; i < players.length; i++) {
        const p = players[i];
        if (!p.alive || p.downed) continue;
        if (distSq(p.x, p.y, this.zone.x, this.zone.y) <= this.zone.r * this.zone.r) {
          occupants.push(p);
        }
      }

      if (occupants.length === 0) {
        this.zone.owner = null;
        this.zone.contested = false;
        this.zone.progress = Math.max(0, this.zone.progress - dt * 0.5);
        return;
      }

      if (this.mode === 'team') {
        let cyan = 0;
        let coral = 0;
        for (let i = 0; i < occupants.length; i++) {
          if (occupants[i].team === 'cyan') cyan++;
          else coral++;
        }
        if (cyan > 0 && coral > 0) {
          this.zone.contested = true;
          this.zone.owner = null;
        } else {
          this.zone.contested = false;
          this.zone.owner = cyan > 0 ? 'cyan' : 'coral';
          this.zone.progress = Math.min(1, this.zone.progress + dt * 0.8);
          this.zone.tickAccum += dt;
          if (this.zone.tickAccum >= 1.0) {
            this.zone.tickAccum -= 1.0;
            this.teamScores[this.zone.owner] += 4;
            for (let i = 0; i < occupants.length; i++) {
              occupants[i].score += 2;
              this.addUlt(occupants[i], 4);
            }
            this.emit({ type: 'zoneTick', owner: this.zone.owner, x: this.zone.x, y: this.zone.y });
          }
        }
      } else {
        // FFA: check if all occupants are in the same pact (solo or duo)
        let sameGroup = true;
        const first = occupants[0];
        for (let i = 1; i < occupants.length; i++) {
          if (!this.areAllies(first, occupants[i])) {
            sameGroup = false;
            break;
          }
        }
        if (!sameGroup) {
          this.zone.contested = true;
          this.zone.owner = null;
        } else {
          this.zone.contested = false;
          this.zone.owner = first.id;
          this.zone.progress = Math.min(1, this.zone.progress + dt * 0.8);
          this.zone.tickAccum += dt;
          if (this.zone.tickAccum >= 1.0) {
            this.zone.tickAccum -= 1.0;
            for (let i = 0; i < occupants.length; i++) {
              occupants[i].score += 3;
              this.addUlt(occupants[i], 4);
            }
            this.emit({ type: 'zoneTick', owner: first.id, x: this.zone.x, y: this.zone.y });
          }
        }
      }
    }

    checkRoundEnd(players) {
      let win = null;
      if (this.mode === 'team') {
        if (this.teamScores.cyan >= TEAM_SCORE_GOAL) win = { type: 'team', team: 'cyan', label: 'Đội Lam Chiến Thắng!' };
        else if (this.teamScores.coral >= TEAM_SCORE_GOAL) win = { type: 'team', team: 'coral', label: 'Đội Hồng Chiến Thắng!' };
        else if (this.roundTime <= 0) {
          if (this.teamScores.cyan > this.teamScores.coral) win = { type: 'team', team: 'cyan', label: 'Đội Lam Chiến Thắng!' };
          else if (this.teamScores.coral > this.teamScores.cyan) win = { type: 'team', team: 'coral', label: 'Đội Hồng Chiến Thắng!' };
          else win = { type: 'draw', label: 'Hòa Nhau Kịch Tính!' };
        }
      } else {
        const sorted = [...players].sort((a, b) => b.score - a.score);
        const top = sorted[0];
        if (top && (top.score >= FFA_SCORE_GOAL || this.roundTime <= 0)) {
          win = { type: 'player', id: top.id, label: `${top.name} Vô Địch!` };
        }
      }
      if (win) {
        this.phase = 'ended';
        this.winner = win;
        this.restartTimer = 9.0;
        this.emit({ type: 'roundEnd', winner: win });
      }
    }

    // Smart AI Bots that fight, dodge, heal, revive, capture Nexus, and form Pacts!
    updateBot(b, players, dt) {
      b.botMem.strafeTimer -= dt;
      if (b.botMem.strafeTimer <= 0) {
        b.botMem.strafeTimer = 0.8 + this.rng() * 1.4;
        b.botMem.strafeDir *= -1;
      }

      if (b.downed) {
        // Crawl slowly toward nearest ally
        let ally = null;
        let bestD = 9999;
        for (let i = 0; i < players.length; i++) {
          const t = players[i];
          if (t.id === b.id || !t.alive || t.downed) continue;
          if (this.areAllies(b, t) || this.mode === 'ffa') {
            const d = dist(b.x, b.y, t.x, t.y);
            if (d < bestD) { bestD = d; ally = t; }
          }
        }
        if (ally) {
          const dx = ally.x - b.x;
          const dy = ally.y - b.y;
          const len = Math.hypot(dx, dy) || 1;
          b.input.moveX = dx / len;
          b.input.moveY = dy / len;
        }
        b.input.fire = false;
        b.input.support = false;
        return;
      }

      const arch = ARCHETYPES[b.archetype];
      let nearestEnemy = null;
      let enemyD = 9999;
      let downedAlly = null;
      let downedD = 9999;
      let injuredAlly = null;
      let injuredRatio = 1;
      let truceCandidate = null;

      for (let i = 0; i < players.length; i++) {
        const t = players[i];
        if (t.id === b.id || !t.alive) continue;
        const d = dist(b.x, b.y, t.x, t.y);
        if (this.areAllies(b, t)) {
          if (t.downed && d < downedD) { downedD = d; downedAlly = t; }
          else if (!t.downed && t.hp / t.maxHp < 0.8 && d < 360 && t.hp / t.maxHp < injuredRatio) {
            injuredRatio = t.hp / t.maxHp;
            injuredAlly = t;
          }
        } else {
          if (this.mode === 'ffa' && !b.pactPartnerId && !t.pactPartnerId && t.pendingTruceFrom !== b.id && d < 280 && b.truceCooldown <= 0 && t.truceCooldown <= 0) {
            if (t.pendingTruceFrom === b.id || (b.pendingTruceFrom === t.id) || (b.archetype === 'medic' && this.rng() < 0.02)) {
              truceCandidate = t;
            }
          }
          if (d < enemyD) { enemyD = d; nearestEnemy = t; }
        }
      }

      // Reset inputs
      b.input.fire = false;
      b.input.support = false;
      b.input.dash = false;
      b.input.ult = false;
      let moveX = 0;
      let moveY = 0;

      // Priority 1: Revive nearby downed ally
      if (downedAlly && downedD < 480) {
        const dx = downedAlly.x - b.x;
        const dy = downedAlly.y - b.y;
        const len = Math.hypot(dx, dy) || 1;
        b.input.aimAngle = Math.atan2(dy, dx);
        if (downedD > arch.healRange * 0.7) {
          moveX = dx / len;
          moveY = dy / len;
        }
        if (downedD < arch.healRange && hasLineOfSight(b.x, b.y, downedAlly.x, downedAlly.y)) {
          b.input.support = true;
        } else if (nearestEnemy && enemyD < 280) {
          b.input.aimAngle = Math.atan2(nearestEnemy.y - b.y, nearestEnemy.x - b.x);
          b.input.fire = true;
        }
      }
      // Priority 2: Heal injured ally (especially as Medic)
      else if (injuredAlly && (b.archetype === 'medic' || injuredRatio < 0.5)) {
        const dx = injuredAlly.x - b.x;
        const dy = injuredAlly.y - b.y;
        const len = Math.hypot(dx, dy) || 1;
        b.input.aimAngle = Math.atan2(dy, dx);
        if (len > arch.healRange * 0.65) {
          moveX = dx / len;
          moveY = dy / len;
        } else {
          moveX = (-dy / len) * b.botMem.strafeDir * 0.6;
          moveY = (dx / len) * b.botMem.strafeDir * 0.6;
        }
        b.input.support = hasLineOfSight(b.x, b.y, injuredAlly.x, injuredAlly.y);
      }
      // Priority 3: Respond to incoming Truce Spark in FFA
      else if (truceCandidate && (b.pendingTruceFrom === truceCandidate.id)) {
        const dx = truceCandidate.x - b.x;
        const dy = truceCandidate.y - b.y;
        b.input.aimAngle = Math.atan2(dy, dx);
        b.input.support = true;
        const len = Math.hypot(dx, dy) || 1;
        if (len > arch.healRange * 0.8) { moveX = dx / len; moveY = dy / len; }
      }
      // Priority 4: Fight enemy or contest Nexus Zone
      else if (nearestEnemy && enemyD < 620) {
        const lead = Math.min(0.32, enemyD / arch.projSpeed);
        const tx = nearestEnemy.x + nearestEnemy.vx * lead * 0.5;
        const ty = nearestEnemy.y + nearestEnemy.vy * lead * 0.5;
        const dx = tx - b.x;
        const dy = ty - b.y;
        const len = Math.hypot(dx, dy) || 1;
        b.input.aimAngle = Math.atan2(dy, dx) + (this.rng() - 0.5) * 0.12;

        const los = hasLineOfSight(b.x, b.y, nearestEnemy.x, nearestEnemy.y);
        const idealRange = b.archetype === 'striker' ? 280 : b.archetype === 'medic' ? 320 : 240;

        if (b.hp / b.maxHp < 0.3) {
          // Backpedal when low
          moveX = -dx / len + (-dy / len) * b.botMem.strafeDir * 0.5;
          moveY = -dy / len + (dx / len) * b.botMem.strafeDir * 0.5;
          if (b.dashCd <= 0) b.input.dash = true;
        } else if (!los) {
          // Move toward Nexus or around target
          const zx = NEXUS_X - b.x;
          const zy = NEXUS_Y - b.y;
          const zl = Math.hypot(zx, zy) || 1;
          moveX = (zx / zl) * 0.5 + (dx / len) * 0.5;
          moveY = (zy / zl) * 0.5 + (dy / len) * 0.5;
        } else {
          const forward = enemyD > idealRange + 40 ? 0.65 : enemyD < idealRange - 60 ? -0.65 : 0;
          moveX = (dx / len) * forward + (-dy / len) * b.botMem.strafeDir * 0.75;
          moveY = (dy / len) * forward + (dx / len) * b.botMem.strafeDir * 0.75;
          b.input.fire = enemyD < arch.range * 1.05;
        }

        // Occasional Ult
        if (b.ult >= 100 && enemyD < arch.novaRadius * 0.85) {
          b.input.ult = true;
        }
        // Occasional offensive dash
        if (b.dashCd <= 0 && b.hp / b.maxHp > 0.6 && this.rng() < 0.008) {
          b.input.dash = true;
        }
      } else {
        // Contest Nexus Zone or grab nearby core
        let goalX = NEXUS_X + Math.cos(this.time * 0.6 + b.x * 0.01) * 70;
        let goalY = NEXUS_Y + Math.sin(this.time * 0.6 + b.y * 0.01) * 70;
        let bestOrbD = 260;
        for (let i = 0; i < this.orbs.length; i++) {
          const o = this.orbs[i];
          const d = dist(b.x, b.y, o.x, o.y);
          if (d < bestOrbD) { bestOrbD = d; goalX = o.x; goalY = o.y; }
        }
        const dx = goalX - b.x;
        const dy = goalY - b.y;
        const len = Math.hypot(dx, dy) || 1;
        if (len > 28) {
          moveX = dx / len;
          moveY = dy / len;
          b.input.aimAngle = Math.atan2(dy, dx);
        }
      }

      b.input.moveX = moveX;
      b.input.moveY = moveY;
    }

    getSnapshot() {
      const playersArr = this.getSortedPlayers().map((p) => ({
        id: p.id,
        name: p.name,
        arch: p.archetype,
        team: p.team,
        color: p.color,
        bot: p.isBot,
        x: Math.round(p.x * 10) / 10,
        y: Math.round(p.y * 10) / 10,
        vx: Math.round(p.vx),
        vy: Math.round(p.vy),
        a: Math.round(p.aimAngle * 100) / 100,
        hp: Math.round(p.hp),
        mhp: p.maxHp,
        sh: Math.round(p.shield),
        msh: p.maxShield,
        tsh: Math.round(p.tempShield),
        al: p.alive,
        dn: p.downed,
        bl: Math.round(p.bleedout * 10) / 10,
        rp: Math.round(p.reviveProgress * 100) / 100,
        rt: Math.round(p.respawnTimer * 10) / 10,
        inv: p.invuln > 0,
        hs: p.hasteTimer > 0 || p.boostTimer > 0,
        da: p.dashTimer > 0,
        dcd: Math.round(p.dashCd * 10) / 10,
        ult: Math.round(p.ult),
        bt: p.beamActive ? p.beamTargetId : null,
        bk: p.beamKind,
        pp: p.pactPartnerId,
        tr: p.pendingTruceFrom,
        wn: p.wantedTimer > 0,
        sc: p.score,
        co: p.cores,
        k: p.kills,
        d: p.deaths,
        as: p.assists,
        rv: p.revives,
        hl: Math.round(p.healingDone)
      }));

      return {
        t: Math.round(this.time * 100) / 100,
        rt: Math.round(this.roundTime * 10) / 10,
        ph: this.phase,
        win: this.winner,
        rs: Math.round(this.restartTimer * 10) / 10,
        md: this.mode,
        ts: this.teamScores,
        z: {
          o: this.zone.owner,
          c: this.zone.contested,
          p: Math.round(this.zone.progress * 100) / 100
        },
        pl: playersArr,
        pr: this.projectiles.map((pr) => ({
          id: pr.id,
          x: Math.round(pr.x),
          y: Math.round(pr.y),
          vx: Math.round(pr.vx),
          vy: Math.round(pr.vy),
          c: pr.color,
          r: pr.radius
        })),
        ob: this.orbs.map((o) => ({
          id: o.id,
          k: o.kind,
          x: Math.round(o.x),
          y: Math.round(o.y)
        }))
      };
    }
  }

  return {
    WORLD_W,
    WORLD_H,
    PLAYER_RADIUS,
    NEXUS_X,
    NEXUS_Y,
    NEXUS_RADIUS,
    FIXED_DT,
    ROUND_DURATION,
    TEAM_SCORE_GOAL,
    FFA_SCORE_GOAL,
    MAX_PLAYERS,
    ARCHETYPES,
    TEAM_COLORS,
    OBSTACLES,
    BOOST_PADS,
    sanitizeName,
    GameSimulation
  };
});
