/*
 * NEXUS PULSE - Modern Neon-Glass Canvas 2D Renderer
 */
(function (root) {
  'use strict';

  const Engine = root.NexusEngine;

  class ArenaRenderer {
    constructor(canvas, minimapCanvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.minimap = minimapCanvas;
      this.mctx = minimapCanvas ? minimapCanvas.getContext('2d') : null;

      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.camX = Engine.NEXUS_X;
      this.camY = Engine.NEXUS_Y;
      this.shake = 0;
      this.hitstop = 0;
      this.time = 0;

      // Visual FX pools
      this.particles = [];
      this.rings = [];
      this.texts = [];
      this.afterimages = [];
      this.emotes = new Map(); // playerId -> { text, timer }
      this.ambient = Array.from({ length: 46 }, () => ({
        x: Math.random() * Engine.WORLD_W,
        y: Math.random() * Engine.WORLD_H,
        r: 1.2 + Math.random() * 2.2,
        vx: (Math.random() - 0.5) * 18,
        vy: (Math.random() - 0.5) * 18,
        a: 0.12 + Math.random() * 0.25,
        c: Math.random() > 0.5 ? '#38bdf8' : '#34d399'
      }));

      this.resize();
    }

    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    addShake(amount) {
      this.shake = Math.min(22, Math.max(this.shake, amount));
    }

    addBurst(x, y, color, count, speed, size, life) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (0.35 + Math.random() * 0.85) * speed;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          c: color,
          r: (0.6 + Math.random() * 0.6) * size,
          life: life * (0.7 + Math.random() * 0.4),
          maxLife: life
        });
      }
    }

    addRing(x, y, rMax, color, width, life) {
      this.rings.push({ x, y, r: 8, rMax, c: color, w: width || 4, life: life || 0.4, maxLife: life || 0.4 });
    }

    addFloatText(x, y, text, color, scale) {
      this.texts.push({
        x: x + (Math.random() - 0.5) * 16,
        y: y - 18,
        vy: -56,
        text,
        c: color || '#f8fafc',
        scale: scale || 1,
        life: 0.9,
        maxLife: 0.9
      });
    }

    addEmote(playerId, text) {
      this.emotes.set(playerId, { text, timer: 2.8 });
    }

    processEvents(events, myId, sfx) {
      if (!events || !events.length) return;
      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        const dScale = myId ? Math.max(0.15, 1 - Math.hypot((ev.x || 0) - this.camX, (ev.y || 0) - this.camY) / 950) : 0.25;
        switch (ev.type) {
          case 'shoot':
            this.addBurst(ev.x, ev.y, ev.color, 3, 95, 2.6, 0.14);
            if (sfx) sfx.shoot(ev.archetype, ev.id === myId ? 1 : dScale * 0.55);
            break;
          case 'wallHit':
            this.addBurst(ev.x, ev.y, ev.color, 5, 130, 2.6, 0.22);
            break;
          case 'shieldDeflect':
            this.addBurst(ev.x, ev.y, '#e2e8f0', 4, 140, 2.5, 0.2);
            break;
          case 'hit':
            this.addBurst(ev.x, ev.y, ev.shield ? '#38bdf8' : '#fb7185', 6, 155, 3, 0.24);
            this.addFloatText(ev.x, ev.y, `-${ev.amount}`, ev.shield ? '#7dd3fc' : '#fda4af', ev.downed ? 0.95 : 1);
            if (ev.targetId === myId) this.addShake(5);
            if (ev.attackerId === myId && sfx) sfx.hit(ev.shield);
            break;
          case 'shieldBreak':
            this.addRing(ev.x, ev.y, 68, '#38bdf8', 5, 0.32);
            this.addBurst(ev.x, ev.y, '#38bdf8', 14, 210, 3.6, 0.38);
            if (ev.id === myId) {
              this.addShake(9);
              if (sfx) sfx.shieldBreak();
            }
            break;
          case 'healTick':
            this.addFloatText(ev.x, ev.y, `+${ev.amount}`, '#34d399', 0.95);
            this.addBurst(ev.x, ev.y, '#34d399', 5, 80, 3, 0.35);
            if ((ev.healerId === myId || ev.targetId === myId) && sfx) sfx.heal();
            break;
          case 'dash':
            this.addBurst(ev.x, ev.y, ev.color, 9, 140, 3.2, 0.26);
            if (ev.id === myId && sfx) sfx.dash();
            break;
          case 'boost':
            this.addRing(ev.x, ev.y, 58, '#38bdf8', 3, 0.3);
            break;
          case 'nova':
            this.addRing(ev.x, ev.y, ev.r, ev.color, 8, 0.55);
            this.addRing(ev.x, ev.y, ev.r * 0.72, '#fef08a', 4, 0.42);
            this.addBurst(ev.x, ev.y, ev.color, 26, 300, 4.4, 0.55);
            this.addShake(ev.id === myId ? 15 : 8 * dScale);
            if (sfx) sfx.nova();
            break;
          case 'downed':
            this.addRing(ev.x, ev.y, 64, '#f43f5e', 5, 0.45);
            this.addFloatText(ev.x, ev.y - 12, 'GỤC NGÃ!', '#fda4af', 1.15);
            if (ev.targetId === myId || ev.attackerId === myId) this.addShake(9);
            break;
          case 'ko':
            this.addRing(ev.x, ev.y, 92, ev.color, 7, 0.5);
            this.addBurst(ev.x, ev.y, ev.color, 22, 260, 4.2, 0.52);
            this.addFloatText(ev.x, ev.y - 14, ev.isExecute ? 'KẾT LIỄU!' : 'K.O.!', '#fbbf24', 1.3);
            this.addShake(ev.killerId === myId || ev.victimId === myId ? 13 : 6 * dScale);
            if ((ev.killerId === myId || ev.victimId === myId) && sfx) sfx.ko();
            break;
          case 'revive':
            this.addRing(ev.x, ev.y, 85, '#34d399', 6, 0.5);
            this.addBurst(ev.x, ev.y, '#34d399', 18, 180, 3.8, 0.48);
            this.addFloatText(ev.x, ev.y - 14, 'HỒI SINH!', '#6ee7b7', 1.25);
            if (sfx && (ev.healerId === myId || ev.targetId === myId || dScale > 0.4)) sfx.revive();
            break;
          case 'pactFormed':
            this.addRing(ev.x, ev.y, 120, '#fbbf24', 5, 0.55);
            this.addFloatText(ev.x, ev.y - 16, '🤝 LIÊN MINH!', '#fde68a', 1.35);
            if (sfx) sfx.pactFormed();
            break;
          case 'truceSent':
            this.addFloatText(ev.x, ev.y - 20, 'TÍN HIỆU HÒA BÌNH', '#fde68a', 0.9);
            break;
          case 'pactWarn':
            this.addFloatText(ev.x, ev.y - 16, '⚠ ĐỪNG BẮN ĐỒNG MINH!', '#fbbf24', 1.0);
            break;
          case 'betrayal':
            this.addRing(ev.x, ev.y, 180, '#f43f5e', 7, 0.55);
            this.addBurst(ev.x, ev.y, '#f43f5e', 24, 280, 4.2, 0.5);
            this.addFloatText(ev.x, ev.y - 20, '⚔ PHẢN BỘI!', '#fb7185', 1.45);
            this.addShake(12);
            if (sfx) sfx.betrayal();
            break;
          case 'coreCollect':
            this.addBurst(ev.x, ev.y, '#fbbf24', 6, 110, 2.8, 0.25);
            if (ev.id === myId && sfx) sfx.pickup();
            break;
          case 'pickup':
            this.addRing(ev.x, ev.y, 50, ev.kind === 'med' ? '#34d399' : '#a78bfa', 4, 0.3);
            this.addFloatText(ev.x, ev.y, ev.kind === 'med' ? '+HP/GIÁP' : '+NĂNG LƯỢNG', ev.kind === 'med' ? '#6ee7b7' : '#c4b5fd', 0.95);
            if (ev.id === myId && sfx) sfx.pickup();
            break;
          case 'respawn':
            this.addRing(ev.x, ev.y, 58, ev.color, 4, 0.4);
            break;
          case 'roundEnd':
            if (sfx) sfx.victory();
            break;
        }
      }
    }

    updateFX(dt) {
      this.time += dt;
      this.shake = Math.max(0, this.shake - dt * 36);

      for (let i = 0; i < this.ambient.length; i++) {
        const a = this.ambient[i];
        a.x = (a.x + a.vx * dt + Engine.WORLD_W) % Engine.WORLD_W;
        a.y = (a.y + a.vy * dt + Engine.WORLD_H) % Engine.WORLD_H;
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) { this.particles.splice(i, 1); continue; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.exp(-5 * dt);
        p.vy *= Math.exp(-5 * dt);
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life -= dt;
        if (r.life <= 0) { this.rings.splice(i, 1); continue; }
        const prog = 1 - r.life / r.maxLife;
        r.r = r.rMax * (1 - (1 - prog) * (1 - prog));
      }

      for (let i = this.texts.length - 1; i >= 0; i--) {
        const t = this.texts[i];
        t.life -= dt;
        if (t.life <= 0) { this.texts.splice(i, 1); continue; }
        t.y += t.vy * dt;
        t.vy *= Math.exp(-3 * dt);
      }

      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        const g = this.afterimages[i];
        g.life -= dt;
        if (g.life <= 0) this.afterimages.splice(i, 1);
      }

      for (const [id, em] of this.emotes.entries()) {
        em.timer -= dt;
        if (em.timer <= 0) this.emotes.delete(id);
      }
    }

    screenToWorld(sx, sy) {
      return {
        x: this.camX + (sx - this.width / 2),
        y: this.camY + (sy - this.height / 2)
      };
    }

    render(snapshot, myId, mouseScreen, inLobby) {
      const ctx = this.ctx;
      if (!snapshot) return;

      const me = myId ? snapshot.pl.find((p) => p.id === myId) : null;
      let targetX = Engine.NEXUS_X;
      let targetY = Engine.NEXUS_Y;

      if (inLobby) {
        // Gentle orbital showcase camera in lobby background
        targetX = Engine.NEXUS_X + Math.cos(this.time * 0.22) * 160;
        targetY = Engine.NEXUS_Y + Math.sin(this.time * 0.18) * 100;
      } else if (me) {
        // Look-ahead toward cursor for modern tactical feel
        const lookX = mouseScreen ? (mouseScreen.x - this.width / 2) * 0.16 : 0;
        const lookY = mouseScreen ? (mouseScreen.y - this.height / 2) * 0.16 : 0;
        targetX = me.x + Math.max(-130, Math.min(130, lookX));
        targetY = me.y + Math.max(-90, Math.min(90, lookY));
      }

      const camSmooth = 1 - Math.exp(-9 * 0.016);
      this.camX += (targetX - this.camX) * camSmooth;
      this.camY += (targetY - this.camY) * camSmooth;

      // Clamp camera softly within bounds when viewport is smaller than world
      if (this.width < Engine.WORLD_W) {
        const halfW = this.width / 2 - 40;
        this.camX = Math.max(halfW, Math.min(Engine.WORLD_W - halfW, this.camX));
      } else {
        this.camX = Engine.WORLD_W / 2;
      }
      if (this.height < Engine.WORLD_H) {
        const halfH = this.height / 2 - 40;
        this.camY = Math.max(halfH, Math.min(Engine.WORLD_H - halfH, this.camY));
      } else {
        this.camY = Engine.WORLD_H / 2;
      }

      // Clear background
      ctx.fillStyle = '#060a14';
      ctx.fillRect(0, 0, this.width, this.height);

      const shakeX = this.shake > 0.2 ? (Math.random() - 0.5) * this.shake : 0;
      const shakeY = this.shake > 0.2 ? (Math.random() - 0.5) * this.shake : 0;

      ctx.save();
      ctx.translate(
        Math.round(this.width / 2 - this.camX + shakeX),
        Math.round(this.height / 2 - this.camY + shakeY)
      );

      this.drawArenaFloor(ctx, snapshot);
      this.drawBoostPads(ctx);
      this.drawNexusZone(ctx, snapshot);
      this.drawPactTethers(ctx, snapshot);
      this.drawOrbs(ctx, snapshot);
      this.drawObstacles(ctx);
      this.drawAfterimages(ctx);
      this.drawBeams(ctx, snapshot);
      this.drawPlayers(ctx, snapshot, myId);
      this.drawProjectiles(ctx, snapshot);
      this.drawRings(ctx);
      this.drawParticles(ctx);
      this.drawTexts(ctx);
      this.drawEmotes(ctx, snapshot);

      ctx.restore();

      // Dynamic Reticle
      if (!inLobby && mouseScreen && !('ontouchstart' in window && navigator.maxTouchPoints > 0 && mouseScreen.touch)) {
        this.drawReticle(ctx, mouseScreen.x, mouseScreen.y, me);
      }

      // Minimap
      if (!inLobby && this.mctx) {
        this.drawMinimap(snapshot, myId);
      }
    }

    drawArenaFloor(ctx, snapshot) {
      // Base arena fill with subtle radial glow
      const grad = ctx.createRadialGradient(
        Engine.NEXUS_X, Engine.NEXUS_Y, 60,
        Engine.NEXUS_X, Engine.NEXUS_Y, 1050
      );
      grad.addColorStop(0, '#101d35');
      grad.addColorStop(0.55, '#0b1324');
      grad.addColorStop(1, '#070c17');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, Engine.WORLD_W, Engine.WORLD_H);

      // Tactical grid
      const step = 60;
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.055)';
      ctx.beginPath();
      for (let x = step; x < Engine.WORLD_W; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, Engine.WORLD_H);
      }
      for (let y = step; y < Engine.WORLD_H; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(Engine.WORLD_W, y);
      }
      ctx.stroke();

      // Accent team lines in Team mode
      if (snapshot.md === 'team') {
        ctx.fillStyle = 'rgba(34, 211, 238, 0.035)';
        ctx.fillRect(0, 0, 220, Engine.WORLD_H);
        ctx.fillStyle = 'rgba(251, 113, 133, 0.035)';
        ctx.fillRect(Engine.WORLD_W - 220, 0, 220, Engine.WORLD_H);
      }

      // Ambient drifting motes
      for (let i = 0; i < this.ambient.length; i++) {
        const a = this.ambient[i];
        ctx.globalAlpha = a.a;
        ctx.fillStyle = a.c;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Glowing arena border
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 4;
      ctx.strokeRect(10, 10, Engine.WORLD_W - 20, Engine.WORLD_H - 20);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = 14;
      ctx.strokeRect(4, 4, Engine.WORLD_W - 8, Engine.WORLD_H - 8);
    }

    drawBoostPads(ctx) {
      for (let i = 0; i < Engine.BOOST_PADS.length; i++) {
        const pad = Engine.BOOST_PADS[i];
        const ang = Math.atan2(pad.dirY, pad.dirX);
        ctx.save();
        ctx.translate(pad.x, pad.y);
        ctx.rotate(ang);

        ctx.fillStyle = 'rgba(34, 211, 238, 0.09)';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, pad.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Animated chevrons
        const phase = (this.time * 2.4) % 1;
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 3;
        for (let c = -1; c <= 1; c++) {
          const ox = (c + phase) * 12 - 4;
          ctx.globalAlpha = 1 - Math.abs(ox) / 28;
          ctx.beginPath();
          ctx.moveTo(ox - 7, -10);
          ctx.lineTo(ox + 5, 0);
          ctx.lineTo(ox - 7, 10);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    drawNexusZone(ctx, snapshot) {
      const z = snapshot.z;
      let color = '#64748b';
      if (z.c) color = '#fbbf24';
      else if (z.o === 'cyan') color = '#22d3ee';
      else if (z.o === 'coral') color = '#fb7185';
      else if (z.o) {
        const owner = snapshot.pl.find((p) => p.id === z.o);
        if (owner) color = owner.color;
      }

      const pulse = 1 + Math.sin(this.time * 3.2) * 0.035;
      ctx.save();
      ctx.translate(Engine.NEXUS_X, Engine.NEXUS_Y);

      // Soft zone glow
      const g = ctx.createRadialGradient(0, 0, 10, 0, 0, Engine.NEXUS_RADIUS * pulse);
      g.addColorStop(0, color + '30');
      g.addColorStop(1, color + '06');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, Engine.NEXUS_RADIUS, 0, Math.PI * 2);
      ctx.fill();

      // Rotating dashed ring
      ctx.rotate(this.time * 0.35);
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.68;
      ctx.lineWidth = 3.5;
      ctx.setLineDash([18, 12]);
      ctx.beginPath();
      ctx.arc(0, 0, Engine.NEXUS_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Inner hexagon emblem
      ctx.rotate(-this.time * 0.7);
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6;
        const hx = Math.cos(a) * 38;
        const hy = Math.sin(a) * 38;
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.stroke();

      ctx.restore();
      ctx.globalAlpha = 1;
    }

    drawObstacles(ctx) {
      for (let i = 0; i < Engine.OBSTACLES.length; i++) {
        const o = Engine.OBSTACLES[i];
        // Drop shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
        ctx.beginPath();
        ctx.roundRect(o.x + 6, o.y + 8, o.w, o.h, 8);
        ctx.fill();

        // Body
        const grad = ctx.createLinearGradient(o.x, o.y, o.x, o.y + o.h);
        grad.addColorStop(0, '#1e293b');
        grad.addColorStop(1, '#0f172a');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(o.x, o.y, o.w, o.h, 8);
        ctx.fill();

        // Neon glass edge bevel
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.36)';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Top highlight strip
        ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.fillRect(o.x + 6, o.y + 3, o.w - 12, 3);
      }
    }

    drawOrbs(ctx, snapshot) {
      for (let i = 0; i < snapshot.ob.length; i++) {
        const o = snapshot.ob[i];
        const bob = Math.sin(this.time * 4.2 + o.id) * 3;
        ctx.save();
        ctx.translate(o.x, o.y + bob);

        if (o.k === 'core' || o.k === 'core_big') {
          const rad = o.k === 'core_big' ? 14 : 8;
          ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
          ctx.beginPath();
          ctx.arc(0, 0, rad * 1.9, 0, Math.PI * 2);
          ctx.fill();

          ctx.rotate(this.time * 2.5 + o.id);
          ctx.fillStyle = '#fbbf24';
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, -rad);
          ctx.lineTo(rad * 0.8, 0);
          ctx.lineTo(0, rad);
          ctx.lineTo(-rad * 0.8, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (o.k === 'med') {
          ctx.fillStyle = 'rgba(52, 211, 153, 0.22)';
          ctx.beginPath();
          ctx.arc(0, 0, 22, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#064e3b';
          ctx.strokeStyle = '#34d399';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#6ee7b7';
          ctx.fillRect(-2.5, -7, 5, 14);
          ctx.fillRect(-7, -2.5, 14, 5);
        } else if (o.k === 'charge') {
          ctx.fillStyle = 'rgba(167, 139, 250, 0.24)';
          ctx.beginPath();
          ctx.arc(0, 0, 22, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#2e1065';
          ctx.strokeStyle = '#a78bfa';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#e9d5ff';
          ctx.font = 'bold 14px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('⚡', 0, 1);
        }
        ctx.restore();
      }
    }

    drawPactTethers(ctx, snapshot) {
      const drawn = new Set();
      for (let i = 0; i < snapshot.pl.length; i++) {
        const a = snapshot.pl[i];
        if (!a.al || !a.pp) continue;
        const key = a.id < a.pp ? `${a.id}_${a.pp}` : `${a.pp}_${a.id}`;
        if (drawn.has(key)) continue;
        drawn.add(key);
        const b = snapshot.pl.find((p) => p.id === a.pp && p.al);
        if (!b) continue;

        ctx.save();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 8]);
        ctx.lineDashOffset = -this.time * 42;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    drawBeams(ctx, snapshot) {
      for (let i = 0; i < snapshot.pl.length; i++) {
        const p = snapshot.pl[i];
        if (!p.al || !p.bt) continue;
        const t = snapshot.pl.find((x) => x.id === p.bt && x.al);
        if (!t) continue;

        const isRevive = p.bk === 'revive';
        const isTruce = p.bk === 'truce';
        const baseColor = isRevive ? '#6ee7b7' : isTruce ? '#fbbf24' : '#34d399';
        const glowColor = isRevive ? 'rgba(52,211,153,0.45)' : isTruce ? 'rgba(251,191,36,0.45)' : 'rgba(52,211,153,0.35)';

        // Curved wavy beam
        const dx = t.x - p.x;
        const dy = t.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        const nx = -dy / d;
        const ny = dx / d;
        const wave = Math.sin(this.time * 12) * 10;
        const mx = (p.x + t.x) / 2 + nx * wave;
        const my = (p.y + t.y) / 2 + ny * wave;

        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = glowColor;
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.quadraticCurveTo(mx, my, t.x, t.y);
        ctx.stroke();

        ctx.strokeStyle = baseColor;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.quadraticCurveTo(mx, my, t.x, t.y);
        ctx.stroke();

        // Traveling energy beads
        for (let b = 0; b < 3; b++) {
          const u = (this.time * 2.2 + b / 3) % 1;
          const inv = 1 - u;
          const bx = inv * inv * p.x + 2 * inv * u * mx + u * u * t.x;
          const by = inv * inv * p.y + 2 * inv * u * my + u * u * t.y;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(bx, by, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    drawAfterimages(ctx) {
      for (let i = 0; i < this.afterimages.length; i++) {
        const g = this.afterimages[i];
        ctx.globalAlpha = (g.life / g.maxLife) * 0.4;
        ctx.fillStyle = g.c;
        ctx.beginPath();
        ctx.arc(g.x, g.y, Engine.PLAYER_RADIUS, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    drawPlayers(ctx, snapshot, myId) {
      for (let i = 0; i < snapshot.pl.length; i++) {
        const p = snapshot.pl[i];
        if (!p.al) continue;
        const isMe = p.id === myId;

        if (p.da) {
          this.afterimages.push({ x: p.x, y: p.y, c: p.color, life: 0.22, maxLife: 0.22 });
        }

        ctx.save();
        ctx.translate(p.x, p.y);

        // Downed SOS ring + revive progress arc
        if (p.dn) {
          const pulse = 28 + Math.sin(this.time * 9) * 8;
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.72)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, pulse, 0, Math.PI * 2);
          ctx.stroke();

          if (p.rp > 0) {
            ctx.strokeStyle = '#34d399';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.arc(0, 0, 32, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.rp);
            ctx.stroke();
          }
        }

        // Wanted bounty ring (betrayer!)
        if (p.wn) {
          ctx.strokeStyle = '#f43f5e';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([6, 5]);
          ctx.beginPath();
          ctx.arc(0, 0, 31, this.time * 2, this.time * 2 + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Pending truce spark halo
        if (p.tr && !p.pp) {
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, 29 + Math.sin(this.time * 6) * 3, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Ground shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
        ctx.beginPath();
        ctx.ellipse(0, 8, Engine.PLAYER_RADIUS * 0.95, Engine.PLAYER_RADIUS * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();

        // Haste aura
        if (p.hs && !p.dn) {
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, Engine.PLAYER_RADIUS + 6, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Invuln shimmer bubble
        if (p.inv) {
          ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, Engine.PLAYER_RADIUS + 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Body oriented to aim angle
        ctx.save();
        ctx.rotate(p.a);
        if (p.dn) ctx.globalAlpha = 0.65;

        // Dual-Mode Energy Gauntlet barrel
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(10, -5, 18, 10, 4);
        ctx.fill();
        ctx.stroke();
        // Glowing barrel tip
        ctx.fillStyle = p.bt ? '#34d399' : '#e0f2fe';
        ctx.beginPath();
        ctx.arc(27, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();

        // Archetype silhouette
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = p.color;
        ctx.lineWidth = isMe ? 3.5 : 2.6;
        if (p.arch === 'striker') {
          // Sleek dart wings
          ctx.beginPath();
          ctx.moveTo(20, 0);
          ctx.lineTo(-14, -18);
          ctx.lineTo(-8, 0);
          ctx.lineTo(-14, 18);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (p.arch === 'vanguard') {
          // Sturdy octagonal hull
          ctx.beginPath();
          ctx.arc(0, 0, Engine.PLAYER_RADIUS, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Front shoulder plates
          ctx.fillStyle = p.color;
          ctx.fillRect(-4, -19, 10, 5);
          ctx.fillRect(-4, 14, 10, 5);
        } else {
          // Medic circle + cross glow
          ctx.beginPath();
          ctx.arc(0, 0, Engine.PLAYER_RADIUS - 1, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#34d399';
          ctx.fillRect(-3, -9, 6, 18);
          ctx.fillRect(-9, -3, 18, 6);
        }

        // Core visor glow
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(7, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        // Subtle support range aura for local player while using support beam
        if (isMe && p.bt) {
          const arch = Engine.ARCHETYPES[p.arch];
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.16)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([8, 8]);
          ctx.beginPath();
          ctx.arc(0, 0, arch ? arch.healRange : 230, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Shield arc ring around body
        if (p.sh + p.tsh > 0 && !p.dn) {
          const shRatio = Math.min(1, (p.sh + p.tsh) / Math.max(1, p.msh));
          ctx.strokeStyle = p.tsh > 0 ? '#fde047' : 'rgba(56, 189, 248, 0.72)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, Engine.PLAYER_RADIUS + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * shRatio);
          ctx.stroke();
        }

        // Nameplate & mini HP bar
        const label = p.wn ? `☠ ${p.name}` : p.name;
        ctx.font = '700 11px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = isMe ? '#f8fafc' : p.wn ? '#fda4af' : '#cbd5e1';
        ctx.fillText(label, 0, -34);

        const bw = 42;
        ctx.fillStyle = 'rgba(2, 6, 16, 0.8)';
        ctx.fillRect(-bw / 2, -29, bw, 5);
        if (p.dn) {
          ctx.fillStyle = '#f43f5e';
          ctx.fillRect(-bw / 2, -29, bw * Math.max(0, p.bl / 6), 5);
          ctx.fillStyle = '#fecdd3';
          ctx.font = '800 10px "Be Vietnam Pro", sans-serif';
          ctx.fillText('CỨU [E]', 0, 36);
        } else {
          const hpRatio = Math.max(0, p.hp / Math.max(1, p.mhp));
          ctx.fillStyle = hpRatio > 0.35 ? '#34d399' : '#fb7185';
          ctx.fillRect(-bw / 2, -29, bw * hpRatio, 5);
        }

        if (p.ult >= 100 && !p.dn) {
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, Engine.PLAYER_RADIUS + 10 + Math.sin(this.time * 8) * 2, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.restore();
      }
    }

    drawProjectiles(ctx, snapshot) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < snapshot.pr.length; i++) {
        const pr = snapshot.pr[i];
        const ang = Math.atan2(pr.vy, pr.vx);
        const tailLen = 20;
        const tx = pr.x - Math.cos(ang) * tailLen;
        const ty = pr.y - Math.sin(ang) * tailLen;

        // Outer glow trail
        ctx.strokeStyle = pr.c + '66';
        ctx.lineWidth = pr.r * 2.2;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(pr.x, pr.y);
        ctx.stroke();

        // Bright core bolt
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = pr.r * 0.9;
        ctx.beginPath();
        ctx.moveTo(pr.x - Math.cos(ang) * 9, pr.y - Math.sin(ang) * 9);
        ctx.lineTo(pr.x, pr.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawRings(ctx) {
      for (let i = 0; i < this.rings.length; i++) {
        const r = this.rings[i];
        const alpha = r.life / r.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = r.c;
        ctx.lineWidth = r.w * alpha;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawParticles(ctx) {
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        ctx.globalAlpha = p.life / p.maxLife;
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    drawTexts(ctx) {
      ctx.save();
      ctx.textAlign = 'center';
      for (let i = 0; i < this.texts.length; i++) {
        const t = this.texts[i];
        const alpha = Math.min(1, (t.life / t.maxLife) * 1.4);
        ctx.globalAlpha = alpha;
        ctx.font = `800 ${Math.round(14 * t.scale)}px "Space Grotesk", "Be Vietnam Pro", sans-serif`;
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillText(t.text, t.x + 1, t.y + 1);
        ctx.fillStyle = t.c;
        ctx.fillText(t.text, t.x, t.y);
      }
      ctx.restore();
    }

    drawEmotes(ctx, snapshot) {
      for (const [id, em] of this.emotes.entries()) {
        const p = snapshot.pl.find((x) => x.id === id && x.al);
        if (!p) continue;
        const alpha = Math.min(1, em.timer * 1.5);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = '700 12px "Be Vietnam Pro", sans-serif';
        const tw = ctx.measureText(em.text).width + 18;
        const bx = p.x - tw / 2;
        const by = p.y - 68;
        ctx.fillStyle = 'rgba(11, 18, 34, 0.9)';
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(bx, by, tw, 24, 12);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fef3c7';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(em.text, p.x, by + 12);
        ctx.restore();
      }
    }

    drawReticle(ctx, x, y, me) {
      ctx.save();
      ctx.translate(x, y);
      const color = me && me.ult >= 100 ? '#fbbf24' : '#e2e8f0';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-16, 0); ctx.lineTo(-7, 0);
      ctx.moveTo(7, 0); ctx.lineTo(16, 0);
      ctx.moveTo(0, -16); ctx.lineTo(0, -7);
      ctx.moveTo(0, 7); ctx.lineTo(0, 16);
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, 0, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawMinimap(snapshot, myId) {
      const mctx = this.mctx;
      const mw = this.minimap.width;
      const mh = this.minimap.height;
      const sx = mw / Engine.WORLD_W;
      const sy = mh / Engine.WORLD_H;

      mctx.clearRect(0, 0, mw, mh);
      mctx.fillStyle = 'rgba(7, 12, 24, 0.85)';
      mctx.fillRect(0, 0, mw, mh);

      // Nexus zone
      mctx.strokeStyle = snapshot.z.c ? '#fbbf24' : 'rgba(56, 189, 248, 0.45)';
      mctx.lineWidth = 1.5;
      mctx.beginPath();
      mctx.arc(Engine.NEXUS_X * sx, Engine.NEXUS_Y * sy, Engine.NEXUS_RADIUS * sx, 0, Math.PI * 2);
      mctx.stroke();

      // Obstacles
      mctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
      for (let i = 0; i < Engine.OBSTACLES.length; i++) {
        const o = Engine.OBSTACLES[i];
        mctx.fillRect(o.x * sx, o.y * sy, o.w * sx, o.h * sy);
      }

      // Orbs
      for (let i = 0; i < snapshot.ob.length; i++) {
        const o = snapshot.ob[i];
        mctx.fillStyle = o.k === 'med' ? '#34d399' : o.k === 'charge' ? '#a78bfa' : '#fbbf24';
        mctx.fillRect(o.x * sx - 1.5, o.y * sy - 1.5, 3, 3);
      }

      // Players
      for (let i = 0; i < snapshot.pl.length; i++) {
        const p = snapshot.pl[i];
        if (!p.al) continue;
        mctx.fillStyle = p.id === myId ? '#ffffff' : p.wn ? '#f43f5e' : p.color;
        mctx.beginPath();
        mctx.arc(p.x * sx, p.y * sy, p.id === myId ? 4 : p.dn ? 2.5 : 3, 0, Math.PI * 2);
        mctx.fill();
      }
    }
  }

  root.ArenaRenderer = ArenaRenderer;
})(window);
