/*
 * NEXUS PULSE - Main Client Controller
 * Handles Online Socket.IO Multiplayer + Seamless Automatic Offline/Static Bot Fallback!
 */
(function () {
  'use strict';

  const Engine = window.NexusEngine;
  const sfx = new window.SoundFX();

  const canvas = document.getElementById('gameCanvas');
  const minimapCanvas = document.getElementById('minimapCanvas');
  const renderer = new window.ArenaRenderer(canvas, minimapCanvas);

  // DOM References
  const lobbyOverlay = document.getElementById('lobbyOverlay');
  const serverBadge = document.getElementById('serverBadge');
  const playerNameInput = document.getElementById('playerNameInput');
  const roomCodeInput = document.getElementById('roomCodeInput');
  const quickMatchBtn = document.getElementById('quickMatchBtn');
  const createRoomBtn = document.getElementById('createRoomBtn');
  const joinRoomBtn = document.getElementById('joinRoomBtn');
  const offlinePlayBtn = document.getElementById('offlinePlayBtn');
  const refreshRoomsBtn = document.getElementById('refreshRoomsBtn');
  const roomsList = document.getElementById('roomsList');
  const lobbyError = document.getElementById('lobbyError');

  const hud = document.getElementById('hud');
  const roomPill = document.getElementById('roomPill');
  const hudRoomCode = document.getElementById('hudRoomCode');
  const pingPill = document.getElementById('pingPill');
  const scoreBoardTop = document.getElementById('scoreBoardTop');
  const ffaScoreTop = document.getElementById('ffaScoreTop');
  const cyanScore = document.getElementById('cyanScore');
  const coralScore = document.getElementById('coralScore');
  const roundTimer = document.getElementById('roundTimer');
  const roundTimerFfa = document.getElementById('roundTimerFfa');
  const zoneStatus = document.getElementById('zoneStatus');
  const zoneStatusFfa = document.getElementById('zoneStatusFfa');
  const ffaLeaderText = document.getElementById('ffaLeaderText');
  const ffaMyScore = document.getElementById('ffaMyScore');
  const killFeed = document.getElementById('killFeed');
  const toastBanner = document.getElementById('toastBanner');
  const pactStatusChip = document.getElementById('pactStatusChip');
  const pactPartnerName = document.getElementById('pactPartnerName');
  const hudPlayerName = document.getElementById('hudPlayerName');
  const hudHpText = document.getElementById('hudHpText');
  const shieldBar = document.getElementById('shieldBar');
  const hpBar = document.getElementById('hpBar');
  const downedNotice = document.getElementById('downedNotice');
  const skillBeam = document.getElementById('skillBeam');
  const skillUlt = document.getElementById('skillUlt');
  const dashCdText = document.getElementById('dashCdText');
  const dashCdOverlay = document.getElementById('dashCdOverlay');
  const ultPctText = document.getElementById('ultPctText');
  const ultFillOverlay = document.getElementById('ultFillOverlay');
  const respawnOverlay = document.getElementById('respawnOverlay');
  const respawnSec = document.getElementById('respawnSec');

  const scoreboardModal = document.getElementById('scoreboardModal');
  const scoreboardToggleBtn = document.getElementById('scoreboardToggleBtn');
  const closeBoardBtn = document.getElementById('closeBoardBtn');
  const scoreTableBody = document.getElementById('scoreTableBody');
  const teamSwitchGroup = document.getElementById('teamSwitchGroup');
  const hostControlsRow = document.getElementById('hostControlsRow');
  const hostModeTeam = document.getElementById('hostModeTeam');
  const hostModeFfa = document.getElementById('hostModeFfa');
  const hostBotCount = document.getElementById('hostBotCount');
  const hostRestartBtn = document.getElementById('hostRestartBtn');

  const muteBtn = document.getElementById('muteBtn');
  const leaveBtn = document.getElementById('leaveBtn');
  const roundEndOverlay = document.getElementById('roundEndOverlay');
  const endWinnerLabel = document.getElementById('endWinnerLabel');
  const endCountdown = document.getElementById('endCountdown');
  const endAwards = document.getElementById('endAwards');
  const endRestartBtn = document.getElementById('endRestartBtn');
  const endLobbyBtn = document.getElementById('endLobbyBtn');

  // Touch Controls
  const touchControls = document.getElementById('touchControls');
  const moveStick = document.getElementById('moveStick');
  const aimStick = document.getElementById('aimStick');
  const touchSupportBtn = document.getElementById('touchSupportBtn');
  const touchDashBtn = document.getElementById('touchDashBtn');
  const touchUltBtn = document.getElementById('touchUltBtn');

  // State
  const urlParams = new URLSearchParams(window.location.search);
  const paramServer = (urlParams.get('server') || '').trim();
  if (paramServer) {
    localStorage.setItem('np_server_url', paramServer);
  }
  const configServer = (window.NEXUS_SERVER_URL || '').trim();
  const savedServer = (localStorage.getItem('np_server_url') || '').trim();
  let customServerUrl = paramServer || configServer || savedServer || '';
  const initialRoomParam = (urlParams.get('room') || '').toUpperCase().trim();
  if (initialRoomParam) roomCodeInput.value = initialRoomParam;

  const savedName = localStorage.getItem('np_name') || '';
  playerNameInput.value = savedName || `ChiếnBinh${Math.floor(10 + Math.random() * 89)}`;

  let selectedArch = 'vanguard';
  let selectedMode = 'team';
  let socket = null;
  let serverOnline = false;

  // Match mode: 'lobby' | 'online' | 'offline'
  let playState = 'lobby';
  let localSim = new Engine.GameSimulation({ mode: 'team', botCount: 6 }); // Also powers live lobby showcase!
  localSim.syncBots(6);
  let myId = null;
  let currentRoomCode = null;
  let hostId = null;
  let latestSnapshot = localSim.getSnapshot();
  let lastRoundPhase = 'playing';
  let boardOpen = false;
  let toastTimer = null;
  let pingMs = 0;

  // Input state
  const keys = {};
  const mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2, left: false, right: false, touch: false };
  const touchState = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, firing: false, support: false };
  let queuedDash = false;
  let queuedUlt = false;
  let queuedBreakPact = false;

  // Toast helper
  function showToast(msg, durationMs) {
    toastBanner.textContent = msg;
    toastBanner.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastBanner.hidden = true; }, durationMs || 2600);
  }

  function showLobbyError(msg) {
    if (!msg) { lobbyError.hidden = true; return; }
    lobbyError.textContent = msg;
    lobbyError.hidden = false;
  }

  function pushFeed(text, kind) {
    const el = document.createElement('div');
    el.className = `feed-item ${kind || ''}`;
    el.textContent = text;
    killFeed.prepend(el);
    while (killFeed.children.length > 5) {
      killFeed.removeChild(killFeed.lastChild);
    }
    setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 6500);
  }

  function handleFeedEvents(events) {
    if (!events) return;
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (ev.type === 'ko') {
        pushFeed(`${ev.killerName} ${ev.isExecute ? 'kết liễu' : 'hạ gục'} ${ev.victimName}`, '');
      } else if (ev.type === 'revive') {
        pushFeed(`💚 ${ev.healerName} đã cứu sống ${ev.targetName}!`, 'revive');
      } else if (ev.type === 'pactFormed') {
        pushFeed(`🤝 ${ev.aName} & ${ev.bName} lập liên minh!`, 'pact');
      } else if (ev.type === 'betrayal') {
        pushFeed(`⚔ ${ev.betrayerName} phản bội ${ev.victimName}! (+Truy nã)`, 'betray');
      } else if (ev.type === 'truceSent' && ev.toId === myId) {
        showToast(`🤝 ${ev.fromName} gửi tín hiệu liên minh! Bấm E/chuột phải vào họ để đồng ý!`, 3500);
      }
    }
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function renderPublicRooms(list) {
    if (!list || !list.length) {
      roomsList.innerHTML = '<div class="rooms-empty">Chưa có phòng online nào — bấm Tạo Phòng hoặc Chơi Ngay!</div>';
      return;
    }
    roomsList.innerHTML = '';
    list.forEach((r) => {
      const row = document.createElement('div');
      row.className = 'room-item';
      row.innerHTML = `<span><strong>${r.code}</strong> • ${r.mode === 'ffa' ? 'Loạn Đấu Pact' : 'Đội Đấu'}</span><span>${r.humans}/${r.max} người • Bấm vào</span>`;
      row.addEventListener('click', () => {
        roomCodeInput.value = r.code;
        joinRoomOnline(r.code);
      });
      roomsList.appendChild(row);
    });
  }

  // Probe /health first so static hosts like Netlify switch cleanly to Bot mode without errors
  let socketScriptLoaded = false;
  async function tryConnectSocket() {
    const baseUrl = customServerUrl ? customServerUrl.replace(/\/$/, '') : '';
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      const resp = await fetch(`${baseUrl}/health`, { signal: controller.signal, cache: 'no-store' });
      clearTimeout(timer);
      if (!resp.ok) { setOfflineBadge(); return; }
      const ctype = resp.headers.get('content-type') || '';
      if (!ctype.includes('application/json')) { setOfflineBadge(); return; }
      const data = await resp.json();
      if (!data || !data.ok || data.service !== 'nexus-pulse') { setOfflineBadge(); return; }
    } catch (_err) {
      setOfflineBadge();
      return;
    }

    const bindSocket = () => {
      if (typeof window.io !== 'function') {
        setOfflineBadge();
        return;
      }
      if (socket) {
        try { socket.disconnect(); } catch (_e) {}
        socket = null;
      }
      socket = baseUrl ? window.io(baseUrl, { transports: ['websocket', 'polling'] }) : window.io();

      socket.on('connect', () => {
        serverOnline = true;
        serverBadge.className = 'status-pill online';
        serverBadge.textContent = '● Online sẵn sàng';
        quickMatchBtn.disabled = false;
        createRoomBtn.disabled = false;
        joinRoomBtn.disabled = false;
        if (initialRoomParam && playState === 'lobby') {
          showToast(`Sẵn sàng vào phòng ${initialRoomParam}! Bấm Vào Phòng.`);
        }
      });

      socket.on('connect_error', () => {
        setOfflineBadge();
      });

      socket.on('disconnect', () => {
        if (playState === 'online') {
          showToast('Mất kết nối máy chủ — đang chuyển về sảnh...', 3000);
          returnToLobby();
        }
        setOfflineBadge();
      });

      socket.on('serverInfo', (info) => {
        renderPublicRooms(info && info.rooms);
      });

      socket.on('joined', (data) => {
        playState = 'online';
        myId = data.playerId;
        currentRoomCode = data.code;
        hostId = data.hostId;
        latestSnapshot = data.snapshot;
        lastRoundPhase = 'playing';
        enterGameUI();
        showToast(`Đã vào phòng ${data.code}! Bấm góc trên trái để mời bạn bè.`, 3200);
      });

      socket.on('roomMeta', (meta) => {
        hostId = meta.hostId;
        currentRoomCode = meta.code;
        hudRoomCode.textContent = meta.code;
        hostBotCount.value = String(meta.botCount);
      });

      socket.on('joinError', (err) => {
        showLobbyError((err && err.error) || 'Không thể vào phòng.');
      });

      socket.on('state', (pkt) => {
        if (playState !== 'online' || !pkt) return;
        latestSnapshot = pkt.s;
        renderer.processEvents(pkt.e, myId, sfx);
        handleFeedEvents(pkt.e);
      });

      socket.on('emote', (data) => {
        if (data && data.playerId && data.text) {
          renderer.addEmote(data.playerId, data.text);
        }
      });

      if (!window.__npPingLoop) {
        window.__npPingLoop = setInterval(() => {
          if (socket && socket.connected) {
            const t0 = performance.now();
            socket.emit('pingCheck', t0, (sentAt) => {
              pingMs = Math.round(performance.now() - sentAt);
              pingPill.textContent = `${pingMs} ms`;
            });
          }
        }, 2500);
      }
    };

    if (socketScriptLoaded && typeof window.io === 'function') {
      bindSocket();
      return;
    }

    const script = document.createElement('script');
    script.src = `${baseUrl}/socket.io/socket.io.js`;
    script.onload = () => {
      socketScriptLoaded = true;
      bindSocket();
    };
    script.onerror = () => {
      setOfflineBadge();
    };
    document.head.appendChild(script);
  }

  serverBadge.addEventListener('click', () => {
    const next = window.prompt(
      'Nhập URL máy chủ Online Multiplayer (VD: https://nexus-pulse-xxx.onrender.com).\nĐể trống để dùng chế độ Bot/Static:',
      customServerUrl
    );
    if (next === null) return;
    customServerUrl = next.trim();
    if (customServerUrl) localStorage.setItem('np_server_url', customServerUrl);
    else localStorage.removeItem('np_server_url');
    serverBadge.className = 'status-pill checking';
    serverBadge.textContent = 'Đang kết nối...';
    if (!customServerUrl && socket) {
      try { socket.disconnect(); } catch (_e) {}
      socket = null;
    }
    tryConnectSocket();
  });

  function setOfflineBadge() {
    serverOnline = false;
    serverBadge.className = 'status-pill offline';
    serverBadge.textContent = 'Chế độ Bot / Static';
    quickMatchBtn.disabled = false;
  }

  // Room Actions
  function getPlayerName() {
    const clean = Engine.sanitizeName(playerNameInput.value);
    localStorage.setItem('np_name', clean);
    playerNameInput.value = clean;
    return clean;
  }

  function startOfflineMatch() {
    sfx.unlock();
    showLobbyError('');
    playState = 'offline';
    localSim = new Engine.GameSimulation({ mode: selectedMode, botCount: 6 });
    const me = localSim.addPlayer({ name: getPlayerName(), archetype: selectedArch, isBot: false });
    myId = me.id;
    hostId = me.id;
    currentRoomCode = 'BOT';
    localSim.syncBots(Engine.MAX_PLAYERS);
    latestSnapshot = localSim.getSnapshot();
    lastRoundPhase = 'playing';
    enterGameUI();
    showToast('Chế độ đấu với Bot thông minh — rủ thêm bạn bằng bản Online!', 3000);
  }

  function quickMatchOnline() {
    sfx.unlock();
    showLobbyError('');
    if (!serverOnline || !socket) {
      startOfflineMatch();
      return;
    }
    socket.emit('quickMatch', {
      name: getPlayerName(),
      archetype: selectedArch,
      mode: selectedMode
    });
  }

  function createRoomOnline() {
    sfx.unlock();
    showLobbyError('');
    if (!serverOnline || !socket) {
      showLobbyError('Máy chủ online chưa chạy. Hãy bấm "Đấu Với Bot" hoặc chạy lệnh npm start!');
      return;
    }
    socket.emit('createRoom', {
      name: getPlayerName(),
      archetype: selectedArch,
      mode: selectedMode,
      botCount: 5
    });
  }

  function joinRoomOnline(codeArg) {
    sfx.unlock();
    showLobbyError('');
    const code = (codeArg || roomCodeInput.value || '').toUpperCase().trim();
    if (!code) {
      showLobbyError('Hãy nhập mã phòng (VD: A4K9)!');
      return;
    }
    if (!serverOnline || !socket) {
      showLobbyError('Chưa kết nối được máy chủ online để vào phòng.');
      return;
    }
    socket.emit('joinRoom', {
      code,
      name: getPlayerName(),
      archetype: selectedArch
    });
  }

  function enterGameUI() {
    lobbyOverlay.hidden = true;
    hud.hidden = false;
    roundEndOverlay.hidden = true;
    scoreboardModal.hidden = true;
    boardOpen = false;
    killFeed.innerHTML = '';
    hudRoomCode.textContent = currentRoomCode || 'BOT';
    pingPill.textContent = playState === 'online' ? `${pingMs} ms` : 'LOCAL';
    const isTouch = 'ontouchstart' in window && navigator.maxTouchPoints > 0;
    touchControls.hidden = !isTouch;
  }

  function returnToLobby() {
    if (playState === 'online' && socket && socket.connected) {
      socket.emit('leaveRoom');
    }
    playState = 'lobby';
    myId = null;
    hostId = null;
    currentRoomCode = null;
    boardOpen = false;
    hud.hidden = true;
    scoreboardModal.hidden = true;
    roundEndOverlay.hidden = true;
    touchControls.hidden = true;
    lobbyOverlay.hidden = false;
    localSim = new Engine.GameSimulation({ mode: selectedMode, botCount: 6 });
    localSim.syncBots(6);
    if (socket && socket.connected) {
      socket.emit('listRooms', (res) => renderPublicRooms(res && res.rooms));
    }
  }

  // UI Event Bindings
  document.querySelectorAll('.arch-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.arch-card').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedArch = btn.dataset.arch;
    });
  });

  document.querySelectorAll('.mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedMode = btn.dataset.mode;
    });
  });

  quickMatchBtn.addEventListener('click', quickMatchOnline);
  createRoomBtn.addEventListener('click', createRoomOnline);
  joinRoomBtn.addEventListener('click', () => joinRoomOnline());
  offlinePlayBtn.addEventListener('click', startOfflineMatch);
  refreshRoomsBtn.addEventListener('click', () => {
    if (socket && socket.connected) {
      socket.emit('listRooms', (res) => renderPublicRooms(res && res.rooms));
    }
  });

  roomPill.addEventListener('click', () => {
    if (playState !== 'online' || !currentRoomCode) {
      showToast('Chế độ Bot cục bộ — deploy lên mạng để chia sẻ link phòng!');
      return;
    }
    const serverSuffix = customServerUrl ? `&server=${encodeURIComponent(customServerUrl.replace(/\/$/, ''))}` : '';
    const shareUrl = `${window.location.origin}${window.location.pathname}?room=${currentRoomCode}${serverSuffix}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shareUrl).then(() => {
        showToast(`Đã sao chép link mời phòng ${currentRoomCode}!`);
      }).catch(() => {
        showToast(`Mã phòng: ${currentRoomCode}`);
      });
    } else {
      showToast(`Mã phòng: ${currentRoomCode}`);
    }
  });

  muteBtn.addEventListener('click', () => {
    sfx.unlock();
    const next = !sfx.muted;
    sfx.setMuted(next);
    muteBtn.textContent = next ? '🔇' : '🔊';
  });

  leaveBtn.addEventListener('click', returnToLobby);
  endLobbyBtn.addEventListener('click', returnToLobby);

  function toggleBoard(force) {
    boardOpen = typeof force === 'boolean' ? force : !boardOpen;
    scoreboardModal.hidden = !boardOpen;
  }

  scoreboardToggleBtn.addEventListener('click', () => toggleBoard());
  closeBoardBtn.addEventListener('click', () => toggleBoard(false));

  document.querySelectorAll('[data-switch-arch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const arch = btn.dataset.switchArch;
      if (playState === 'online' && socket) socket.emit('changeArchetype', arch);
      else if (playState === 'offline' && myId) localSim.setPlayerArchetype(myId, arch);
      toggleBoard(false);
    });
  });

  document.querySelectorAll('[data-switch-team]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const team = btn.dataset.switchTeam;
      if (playState === 'online' && socket) socket.emit('changeTeam', team);
      else if (playState === 'offline' && myId) localSim.setPlayerTeam(myId, team);
      toggleBoard(false);
    });
  });

  hostModeTeam.addEventListener('click', () => {
    if (playState === 'online' && socket) socket.emit('changeMode', 'team');
    else if (playState === 'offline') { localSim.resetMatch('team'); localSim.syncBots(Engine.MAX_PLAYERS); }
  });

  hostModeFfa.addEventListener('click', () => {
    if (playState === 'online' && socket) socket.emit('changeMode', 'ffa');
    else if (playState === 'offline') { localSim.resetMatch('ffa'); localSim.syncBots(Engine.MAX_PLAYERS); }
  });

  hostBotCount.addEventListener('change', () => {
    const cnt = Number(hostBotCount.value);
    if (playState === 'online' && socket) socket.emit('changeBotCount', cnt);
    else if (playState === 'offline') { localSim.botCountTarget = cnt; localSim.syncBots(Engine.MAX_PLAYERS); }
  });

  function triggerRestart() {
    if (playState === 'online' && socket) socket.emit('restartMatch');
    else if (playState === 'offline') localSim.resetMatch(localSim.mode);
    roundEndOverlay.hidden = true;
    toggleBoard(false);
  }
  hostRestartBtn.addEventListener('click', triggerRestart);
  endRestartBtn.addEventListener('click', triggerRestart);

  // Quick emotes
  function sendEmote(text) {
    if (playState === 'lobby' || !myId) return;
    if (playState === 'online' && socket) {
      socket.emit('emote', text);
    } else {
      renderer.addEmote(myId, text);
    }
  }

  document.querySelectorAll('#emotesBar button').forEach((btn) => {
    btn.addEventListener('click', () => sendEmote(btn.dataset.emote));
  });

  // Keyboard & Mouse Input
  window.addEventListener('resize', () => renderer.resize());

  window.addEventListener('keydown', (e) => {
    if (document.activeElement === playerNameInput || document.activeElement === roomCodeInput) return;
    sfx.unlock();
    const k = e.code;
    keys[k] = true;
    if (playState === 'lobby') return;

    if (k === 'Space' || k === 'ShiftLeft' || k === 'ShiftRight') {
      e.preventDefault();
      queuedDash = true;
    } else if (k === 'KeyQ') {
      queuedUlt = true;
    } else if (k === 'KeyB') {
      queuedBreakPact = true;
    } else if (k === 'Tab') {
      e.preventDefault();
      toggleBoard(true);
    } else if (k === 'Escape' && boardOpen) {
      toggleBoard(false);
    } else if (k === 'Digit1') sendEmote('🆘 Cứu tôi!');
    else if (k === 'Digit2') sendEmote('🤝 Lập liên minh!');
    else if (k === 'Digit3') sendEmote('⚔️ Tấn công!');
    else if (k === 'Digit4') sendEmote('🛡️ Giữ khu trung tâm!');
    else if (k === 'Digit5') sendEmote('🔥 Tuyệt vời!');
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    if (e.code === 'Tab' && playState !== 'lobby') {
      toggleBoard(false);
    }
  });

  window.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.touch = false;
  });

  canvas.addEventListener('mousedown', (e) => {
    sfx.unlock();
    if (e.button === 0) mouse.left = true;
    if (e.button === 2) mouse.right = true;
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouse.left = false;
    if (e.button === 2) mouse.right = false;
  });

  window.addEventListener('contextmenu', (e) => {
    if (playState !== 'lobby') e.preventDefault();
  });

  // Mobile Touch Sticks
  function setupStick(el, onMove, onEnd) {
    let tid = null;
    const knob = el.querySelector('.stick-knob');
    el.addEventListener('touchstart', (e) => {
      e.preventDefault();
      sfx.unlock();
      const t = e.changedTouches[0];
      tid = t.identifier;
      mouse.touch = true;
      update(t);
    }, { passive: false });
    el.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === tid) update(t);
      }
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === tid) {
          tid = null;
          knob.style.transform = '';
          onEnd();
        }
      }
    };
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);

    function update(t) {
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const maxR = r.width * 0.38;
      let dx = t.clientX - cx;
      let dy = t.clientY - cy;
      const d = Math.hypot(dx, dy);
      if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      onMove(dx / maxR, dy / maxR);
    }
  }

  setupStick(
    moveStick,
    (x, y) => { touchState.moveX = x; touchState.moveY = y; },
    () => { touchState.moveX = 0; touchState.moveY = 0; }
  );
  setupStick(
    aimStick,
    (x, y) => {
      touchState.aimX = x;
      touchState.aimY = y;
      touchState.firing = Math.hypot(x, y) > 0.28;
    },
    () => { touchState.firing = false; }
  );

  touchSupportBtn.addEventListener('touchstart', (e) => { e.preventDefault(); touchState.support = true; });
  touchSupportBtn.addEventListener('touchend', () => { touchState.support = false; });
  touchDashBtn.addEventListener('touchstart', (e) => { e.preventDefault(); queuedDash = true; });
  touchUltBtn.addEventListener('touchstart', (e) => { e.preventDefault(); queuedUlt = true; });

  function collectInput(me) {
    let mx = touchState.moveX;
    let my = touchState.moveY;
    if (keys.KeyW || keys.ArrowUp) my -= 1;
    if (keys.KeyS || keys.ArrowDown) my += 1;
    if (keys.KeyA || keys.ArrowLeft) mx -= 1;
    if (keys.KeyD || keys.ArrowRight) mx += 1;
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }

    let aimAngle = me ? me.a : 0;
    if (touchState.firing || Math.hypot(touchState.aimX, touchState.aimY) > 0.2) {
      aimAngle = Math.atan2(touchState.aimY, touchState.aimX);
    } else if (me) {
      const worldMouse = renderer.screenToWorld(mouse.x, mouse.y);
      aimAngle = Math.atan2(worldMouse.y - me.y, worldMouse.x - me.x);
    }

    const input = {
      mx: Math.round(mx * 100) / 100,
      my: Math.round(my * 100) / 100,
      a: Math.round(aimAngle * 100) / 100,
      f: mouse.left || touchState.firing,
      s: mouse.right || !!keys.KeyE || touchState.support,
      d: queuedDash,
      u: queuedUlt,
      bp: queuedBreakPact
    };
    queuedDash = false;
    queuedUlt = false;
    queuedBreakPact = false;
    return input;
  }

  function updateHUD(snap) {
    if (!snap || playState === 'lobby') return;
    const isTeam = snap.md === 'team';
    scoreBoardTop.hidden = !isTeam;
    ffaScoreTop.hidden = isTeam;
    teamSwitchGroup.hidden = !isTeam;

    if (isTeam) {
      cyanScore.textContent = snap.ts.cyan;
      coralScore.textContent = snap.ts.coral;
      roundTimer.textContent = formatTime(snap.rt);
      if (snap.z.c) zoneStatus.textContent = 'Đang tranh chấp!';
      else if (snap.z.o === 'cyan') zoneStatus.textContent = 'Lam giữ trung tâm';
      else if (snap.z.o === 'coral') zoneStatus.textContent = 'Hồng giữ trung tâm';
      else zoneStatus.textContent = 'Khu Trung Tâm';
    } else {
      roundTimerFfa.textContent = formatTime(snap.rt);
      const sorted = [...snap.pl].sort((a, b) => b.sc - a.sc);
      const top = sorted[0];
      ffaLeaderText.textContent = top ? `${top.name} (${top.sc})` : '—';
      zoneStatusFfa.textContent = snap.z.c ? 'Tranh chấp Nexus' : 'Loạn Đấu Pact';
    }

    const me = snap.pl.find((p) => p.id === myId);
    if (me) {
      if (!isTeam) ffaMyScore.textContent = me.sc;
      hudPlayerName.textContent = `${me.name} • ${Engine.ARCHETYPES[me.arch].name}`;
      hudHpText.textContent = `${Math.max(0, me.hp)}/${me.mhp}${me.sh + me.tsh > 0 ? ` (+${me.sh + me.tsh})` : ''}`;
      const hpPct = Math.max(0, Math.min(100, (me.hp / Math.max(1, me.mhp)) * 100));
      const shPct = Math.max(0, Math.min(100, ((me.sh + me.tsh) / Math.max(1, me.msh)) * 100));
      hpBar.style.width = `${hpPct}%`;
      hpBar.classList.toggle('low', hpPct < 35);
      shieldBar.style.width = `${shPct}%`;
      downedNotice.hidden = !me.dn;

      // Dash cooldown
      const dashMax = Engine.ARCHETYPES[me.arch].dashCd;
      if (me.dcd > 0) {
        dashCdText.textContent = `${me.dcd.toFixed(1)}s`;
        dashCdOverlay.style.transform = `scaleY(${Math.min(1, me.dcd / dashMax)})`;
      } else {
        dashCdText.textContent = 'Sẵn sàng';
        dashCdOverlay.style.transform = 'scaleY(0)';
      }

      // Ult charge
      ultPctText.textContent = me.ult >= 100 ? 'SẴN SÀNG!' : `${me.ult}%`;
      ultFillOverlay.style.height = `${me.ult}%`;
      skillUlt.classList.toggle('ready', me.ult >= 100);
      skillBeam.classList.toggle('active-beam', !!me.bt);

      // Pact chip
      if (me.pp) {
        const partner = snap.pl.find((p) => p.id === me.pp);
        pactPartnerName.textContent = `Liên minh: ${partner ? partner.name : 'Đồng minh'}`;
        pactStatusChip.hidden = false;
      } else {
        pactStatusChip.hidden = true;
      }

      // Respawn overlay
      if (!me.al) {
        respawnOverlay.hidden = false;
        respawnSec.textContent = Math.max(1, Math.ceil(me.rt));
      } else {
        respawnOverlay.hidden = true;
      }
    }

    // Host controls
    hostControlsRow.hidden = !(hostId === myId || playState === 'offline');

    // Scoreboard rows
    if (boardOpen) {
      const sorted = [...snap.pl].sort((a, b) => b.sc - a.sc);
      scoreTableBody.innerHTML = sorted.map((p) => `
        <tr class="${p.id === myId ? 'me' : ''}">
          <td><span style="color:${p.color};font-weight:800;">●</span> ${p.name}${p.bot ? ' <small style="color:#64748b">(Bot)</small>' : ''}</td>
          <td>${Engine.ARCHETYPES[p.arch].name}</td>
          <td><strong>${p.sc}</strong></td>
          <td>${p.k}</td>
          <td>${p.d}</td>
          <td>${p.as}</td>
          <td>${p.rv}</td>
          <td>${p.hl}</td>
        </tr>
      `).join('');
    }

    // Round end overlay
    if (snap.ph === 'ended') {
      if (lastRoundPhase !== 'ended') {
        lastRoundPhase = 'ended';
        endWinnerLabel.textContent = (snap.win && snap.win.label) || 'Trận đấu kết thúc!';
        const sorted = [...snap.pl];
        const mvp = [...sorted].sort((a, b) => b.sc - a.sc)[0];
        const killer = [...sorted].sort((a, b) => b.k - a.k)[0];
        const support = [...sorted].sort((a, b) => (b.hl + b.rv * 120) - (a.hl + a.rv * 120))[0];
        endAwards.innerHTML = `
          <div class="award-box">
            <div class="award-label">👑 MVP Trận Đấu</div>
            <div class="award-name">${mvp ? mvp.name : '—'}</div>
            <div class="award-val">${mvp ? mvp.sc + ' điểm' : ''}</div>
          </div>
          <div class="award-box">
            <div class="award-label">⚔️ Sát Thủ</div>
            <div class="award-name" style="color:#fb7185">${killer ? killer.name : '—'}</div>
            <div class="award-val">${killer ? killer.k + ' hạ gục' : ''}</div>
          </div>
          <div class="award-box">
            <div class="award-label">💚 Thiên Thần Hộ Vệ</div>
            <div class="award-name" style="color:#34d399">${support ? support.name : '—'}</div>
            <div class="award-val">${support ? `${support.rv} cứu • ${support.hl} hồi` : ''}</div>
          </div>
        `;
      }
      endCountdown.textContent = Math.max(0, Math.ceil(snap.rs));
      roundEndOverlay.hidden = false;
    } else if (lastRoundPhase === 'ended') {
      lastRoundPhase = 'playing';
      roundEndOverlay.hidden = true;
    }
  }

  // Main Animation Loop
  let lastFrame = performance.now();
  let simAccum = 0;
  let netSendAccum = 0;
  let hudAccum = 0;

  function loop(now) {
    const dt = Math.min((now - lastFrame) / 1000, 0.05);
    lastFrame = now;

    if (playState === 'lobby' || playState === 'offline') {
      if (playState === 'offline' && myId) {
        const meSnap = latestSnapshot.pl.find((p) => p.id === myId);
        const inp = collectInput(meSnap);
        const me = localSim.players.get(myId);
        if (me) {
          me.input.moveX = inp.mx;
          me.input.moveY = inp.my;
          me.input.aimAngle = inp.a;
          me.input.fire = inp.f;
          me.input.support = inp.s;
          if (inp.d) me.input.dash = true;
          if (inp.u) me.input.ult = true;
          if (inp.bp) me.input.breakPact = true;
        }
      }

      simAccum += dt;
      while (simAccum >= Engine.FIXED_DT) {
        localSim.step(Engine.FIXED_DT);
        simAccum -= Engine.FIXED_DT;
        const evts = localSim.drainEvents();
        if (evts.length) {
          renderer.processEvents(evts, playState === 'offline' ? myId : null, playState === 'offline' ? sfx : null);
          if (playState === 'offline') handleFeedEvents(evts);
        }
      }
      latestSnapshot = localSim.getSnapshot();
    } else if (playState === 'online' && socket && socket.connected) {
      netSendAccum += dt;
      if (netSendAccum >= 1 / 30 || queuedDash || queuedUlt || queuedBreakPact) {
        netSendAccum = 0;
        const meSnap = latestSnapshot ? latestSnapshot.pl.find((p) => p.id === myId) : null;
        socket.emit('input', collectInput(meSnap));
      }
    }

    renderer.updateFX(dt);
    renderer.render(latestSnapshot, myId, mouse, playState === 'lobby');

    hudAccum += dt;
    if (hudAccum >= 0.08) {
      hudAccum = 0;
      updateHUD(latestSnapshot);
    }

    requestAnimationFrame(loop);
  }

  // Boot
  tryConnectSocket();
  requestAnimationFrame(loop);
})();
