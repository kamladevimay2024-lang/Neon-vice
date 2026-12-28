// main.js - Full replacement for Neon Vice Round 9
// Adds: Interactive Story Fixer NPC (missions only start after talking to NPC),
//       guaranteed visible boulevard traffic, radar NPC icon, dialogue modal.

(function () {
  const statusEl = document.getElementById('status');
  function setStatus(msg) {
    if (statusEl) statusEl.textContent = msg;
    console.log('[NeonVice]', msg);
  }

  if (typeof THREE === 'undefined') {
    setStatus('ERROR: Three.js failed to load.');
    return;
  }

  // --- Scene, Camera, Renderer ---
  const scene = new THREE.Scene();
  const skyDay = new THREE.Color(0x7cc6fe);
  const skyDusk = new THREE.Color(0xf4845f);
  const skyNight = new THREE.Color(0x0a0f24);

  scene.background = skyDay.clone();
  const fog = new THREE.FogExp2(0x7cc6fe, 0.0018);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 850);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.touchAction = 'none';
  document.body.appendChild(renderer.domElement);

  // --- Lighting & Sun/Moon ---
  const hemiLight = new THREE.HemisphereLight(0xdbeeff, 0x3b2f4f, 1.55);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff5e0, 1.9);
  sunLight.position.set(80, 140, 60);
  scene.add(sunLight);

  const sunOrb = new THREE.Mesh(
    new THREE.SphereGeometry(14, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xffe680 })
  );
  scene.add(sunOrb);

  // --- Load City ---
  let cityColliders = [];
  let cityBounds = { minX: -460, maxX: 460, minZ: -460, maxZ: 460 };
  let cityRoads = [];
  let cityWater = { x: 340, z: 0, w: 220, d: 880 };

  if (window.NeonViceCity && typeof window.NeonViceCity.init === 'function') {
    window.NeonViceCity.init(scene, THREE);
    cityColliders = window.NeonViceCity.colliders || [];
    cityBounds = window.NeonViceCity.bounds || cityBounds;
    cityRoads = window.NeonViceCity.roads || [];
    cityWater = window.NeonViceCity.water || cityWater;
  } else {
    const grid = new THREE.GridHelper(600, 60, 0x00f5d4, 0x2a2f4f);
    scene.add(grid);
  }

  function resolveCircleCollisions(pos, radius) {
    let hit = false;
    if (pos.x < cityBounds.minX + radius) { pos.x = cityBounds.minX + radius; hit = true; }
    if (pos.x > cityBounds.maxX - radius) { pos.x = cityBounds.maxX - radius; hit = true; }
    if (pos.z < cityBounds.minZ + radius) { pos.z = cityBounds.minZ + radius; hit = true; }
    if (pos.z > cityBounds.maxZ - radius) { pos.z = cityBounds.maxZ - radius; hit = true; }

    for (const c of cityColliders) {
      const closestX = Math.max(c.x - c.halfW, Math.min(pos.x, c.x + c.halfW));
      const closestZ = Math.max(c.z - c.halfD, Math.min(pos.z, c.z + c.halfD));
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        hit = true;
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          pos.x += radius;
        }
      }
    }
    return hit;
  }

  // --- Load Player ---
  let player;
  if (window.NeonVicePlayer && typeof window.NeonVicePlayer.init === 'function') {
    player = window.NeonVicePlayer.init(scene, THREE);
  } else {
    player = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 1.7, 0.6),
      new THREE.MeshStandardMaterial({ color: 0x00f5d4, roughness: 0.4 })
    );
    player.position.set(0, 0.85, 0);
    scene.add(player);
  }

  // --- Story Fixer NPC (Right beside spawn at X=4.8, Z=4.5) ---
  const npcPos = { x: 4.8, z: 4.5 };
  const npcGroup = new THREE.Group();
  const npcBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 1.75, 0.55),
    new THREE.MeshStandardMaterial({ color: 0xffbe0b, roughness: 0.45 })
  );
  npcBody.position.y = 0.87;
  npcGroup.add(npcBody);

  const npcHalo = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.25, 24),
    new THREE.MeshBasicMaterial({ color: 0xffbe0b, side: THREE.DoubleSide })
  );
  npcHalo.rotation.x = -Math.PI * 0.5;
  npcHalo.position.y = 0.08;
  npcGroup.add(npcHalo);

  const npcMarker = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.45, 0),
    new THREE.MeshBasicMaterial({ color: 0x00f5d4 })
  );
  npcMarker.position.y = 2.55;
  npcGroup.add(npcMarker);

  npcGroup.position.set(npcPos.x, 0, npcPos.z);
  scene.add(npcGroup);

  // --- Load Cars ---
  let carsReady = false;
  if (window.NeonViceCars && typeof window.NeonViceCars.init === 'function') {
    window.NeonViceCars.init(scene, THREE);
    carsReady = true;
  }

  // --- Load AI Traffic ---
  let trafficReady = false;
  if (window.NeonViceTraffic && typeof window.NeonViceTraffic.init === 'function') {
    window.NeonViceTraffic.init(scene, THREE);
    trafficReady = true;
  }

  // --- Story Missions ---
  const STORY_MISSIONS = [
    { id: 1, title: 'Act I: Neon Pickup', line: 'V, grab the Vice Coupe and drop a package up north on the boulevard.', brief: 'North boulevard drop', reward: 1500, timeLimit: 75, radius: 11, points: [{ x: 0, z: -150 }] },
    { id: 2, title: 'Act II: Beachfront Dash', line: 'Cops are sniffing around. Cut east to the beach strip fast.', brief: 'Beachfront strip drop', reward: 2500, timeLimit: 65, radius: 12, points: [{ x: 150, z: 0 }] },
    { id: 3, title: 'Act III: Grid Run', line: 'Hit both avenue checkpoints across west and south Vice.', brief: '2 avenue checkpoints', reward: 4000, timeLimit: 95, radius: 12, points: [{ x: -300, z: -150 }, { x: -150, z: 300 }] },
    { id: 4, title: 'Act IV: Bay Escape', line: 'Final run—reach the Ocean Cruiser bay and disappear.', brief: 'Ocean Cruiser bay', reward: 7500, timeLimit: 80, radius: 16, points: [{ x: 245, z: 22 }] }
  ];

  // 3D Beacon (only visible while a mission is active)
  const beaconGroup = new THREE.Group();
  const beaconRing = new THREE.Mesh(
    new THREE.RingGeometry(7.2, 9.6, 32),
    new THREE.MeshBasicMaterial({ color: 0xffbe0b, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  beaconRing.rotation.x = -Math.PI * 0.5;
  beaconRing.position.y = 0.25;
  beaconGroup.add(beaconRing);

  const beaconPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.1, 65, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.16, side: THREE.DoubleSide })
  );
  beaconPillar.position.y = 32.5;
  beaconGroup.add(beaconPillar);
  beaconGroup.visible = false;
  scene.add(beaconGroup);

  // --- State ---
  let activeCar = null;
  let exitCooldown = 0;
  let fullMapOpen = false;
  let dialogueOpen = false;
  const enterRadius = 4.8;
  const talkRadius = 5.5;
  const walkSpeed = 9.0;

  let missionIndex = 0;
  let pointIndex = 0;
  let missionActive = false; // Starts FALSE — must talk to NPC!
  let missionTimer = STORY_MISSIONS[0].timeLimit;
  let cash = 0;
  let heat = 0;
  let heatDecayTimer = 0;
  let storyComplete = false;
  let bannerTimeout = null;

  let timeOfDay = 15.5;
  let timePaused = false;
  const daySpeedHoursPerSec = 0.32;

  let camYaw = 0;
  let camPitch = 0.28;
  let camDist = 7.5;

  const input = { moveX: 0, moveY: 0, brake: false };

  // --- UI Styles ---
  const uiStyle = document.createElement('style');
  uiStyle.textContent = `
    #nv-clock-btn {
      position: fixed; top: 46px; left: 10px; z-index: 35;
      padding: 5px 10px; border-radius: 8px;
      border: 1px solid rgba(255, 230, 128, 0.7);
      background: rgba(10, 14, 26, 0.78); color: #ffe680;
      font: bold 12px monospace; cursor: pointer; touch-action: manipulation;
    }
    #nv-heat {
      position: fixed; top: 46px; left: 158px; z-index: 35;
      padding: 5px 9px; border-radius: 8px;
      border: 1px solid rgba(255, 42, 133, 0.65);
      background: rgba(18, 10, 24, 0.8); color: #ff2a85;
      font: bold 12px monospace; pointer-events: none;
    }
    #nv-mission-card {
      position: fixed; top: 82px; left: 10px; max-width: 228px; z-index: 32;
      padding: 8px 11px; border-radius: 10px;
      border: 1px solid rgba(0, 245, 212, 0.55);
      background: rgba(10, 14, 26, 0.82); color: #f8fafc;
      font: 12px/1.35 sans-serif; pointer-events: none;
    }
    #nv-mission-title { color: #00f5d4; font-weight: bold; font-size: 12px; margin-bottom: 2px; }
    #nv-mission-meta { display: flex; justify-content: space-between; gap: 8px; margin-top: 5px; font: bold 11px monospace; color: #ffbe0b; }
    #nv-talk-btn {
      position: fixed; left: 50%; bottom: 38px; transform: translateX(-50%);
      padding: 12px 22px; border-radius: 12px; border: 2px solid #ffbe0b;
      background: rgba(18, 14, 30, 0.92); color: #ffe680; font: bold 14px sans-serif;
      z-index: 36; display: none; touch-action: manipulation;
    }
    #nv-talk-btn.visible { display: block; }
    #nv-dialogue {
      position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%);
      width: min(86vw, 360px); z-index: 65; padding: 16px; border-radius: 14px;
      border: 2px solid #00f5d4; background: rgba(11, 15, 29, 0.96); color: #f8fafc;
      font: 14px/1.45 sans-serif; display: none;
    }
    #nv-dialogue.open { display: block; }
    #nv-dialogue-name { color: #ffbe0b; font-weight: bold; font-size: 13px; margin-bottom: 4px; }
    #nv-dialogue-btns { display: flex; gap: 10px; margin-top: 14px; justify-content: flex-end; }
    #nv-dialogue-accept {
      padding: 10px 16px; border-radius: 10px; border: none;
      background: #00f5d4; color: #09101d; font: bold 13px sans-serif;
    }
    #nv-dialogue-close {
      padding: 10px 14px; border-radius: 10px; border: 1px solid #64748b;
      background: transparent; color: #e2e8f0; font: bold 13px sans-serif;
    }
    #nv-banner {
      position: fixed; left: 50%; top: 22%; transform: translate(-50%, -50%); z-index: 50;
      padding: 12px 20px; border-radius: 12px; border: 2px solid #ffbe0b;
      background: rgba(13, 16, 32, 0.92); color: #ffe680; font: bold 15px sans-serif;
      text-align: center; pointer-events: none; opacity: 0; transition: opacity 0.25s ease;
    }
    #nv-banner.show { opacity: 1; }
    #nv-replay-btn {
      position: fixed; left: 50%; top: 32%; transform: translate(-50%, -50%); z-index: 55;
      padding: 11px 22px; border-radius: 10px; border: 2px solid #00f5d4;
      background: #10182b; color: #00f5d4; font: bold 13px sans-serif;
      display: none; touch-action: manipulation;
    }
    #nv-replay-btn.visible { display: block; }
    #nv-joy-base {
      position: fixed; left: 22px; bottom: 26px; width: 118px; height: 118px;
      border-radius: 50%; background: rgba(255, 255, 255, 0.12);
      border: 2px solid rgba(0, 245, 212, 0.75); touch-action: none; z-index: 20;
    }
    #nv-joy-knob {
      position: absolute; left: 50%; top: 50%; width: 48px; height: 48px;
      margin-left: -24px; margin-top: -24px; border-radius: 50%;
      background: rgba(0, 245, 212, 0.85); box-shadow: 0 0 12px rgba(0, 245, 212, 0.6); pointer-events: none;
    }
    #nv-car-btn {
      position: fixed; right: 20px; bottom: 34px; padding: 14px 20px; border-radius: 12px;
      border: 2px solid #ff2a85; background: rgba(18, 12, 32, 0.88); color: #ffffff;
      font: bold 14px sans-serif; letter-spacing: 0.5px; z-index: 20; touch-action: manipulation; display: none;
    }
    #nv-car-btn.visible { display: block; }
    #nv-brake-btn {
      position: fixed; right: 20px; bottom: 92px; padding: 12px 18px; border-radius: 12px;
      border: 2px solid #ffbe0b; background: rgba(30, 18, 10, 0.85); color: #ffbe0b;
      font: bold 13px sans-serif; z-index: 20; touch-action: none; display: none;
    }
    #nv-brake-btn.visible { display: block; }
    #nv-brake-btn.active { background: #ffbe0b; color: #120c20; }
    #nv-speedo {
      position: fixed; right: 22px; bottom: 148px; color: #00f5d4; font: bold 16px monospace;
      background: rgba(10, 14, 26, 0.78); border: 1px solid rgba(0, 245, 212, 0.55);
      padding: 5px 10px; border-radius: 8px; z-index: 20; pointer-events: none; display: none;
    }
    #nv-speedo.visible { display: block; }
    #nv-minimap {
      position: fixed; top: 12px; right: 12px; width: 112px; height: 112px; border-radius: 50%;
      border: 2px solid rgba(0, 245, 212, 0.85); background: rgba(11, 14, 26, 0.85);
      z-index: 35; cursor: pointer; touch-action: manipulation; box-shadow: 0 0 12px rgba(0, 245, 212, 0.35);
    }
    #nv-fullmap-overlay {
      position: fixed; inset: 0; background: rgba(6, 9, 18, 0.92); z-index: 60;
      display: none; flex-direction: column; align-items: center; justify-content: center; gap: 12px; touch-action: none;
    }
    #nv-fullmap-overlay.open { display: flex; }
    #nv-fullmap-canvas {
      width: min(88vw, 420px); height: min(72vh, 420px); border-radius: 16px;
      border: 2px solid #00f5d4; background: #0d1222;
    }
    #nv-fullmap-close {
      padding: 12px 28px; border-radius: 12px; border: 2px solid #ff2a85;
      background: #181028; color: #fff; font: bold 15px sans-serif; touch-action: manipulation;
    }
    #nv-fullmap-legend { color: #cbd5e1; font: 12px monospace; text-align: center; }
  `;
  document.head.appendChild(uiStyle);

  const heatEl = document.createElement('div');
  heatEl.id = 'nv-heat';
  document.body.appendChild(heatEl);

  const missionCard = document.createElement('div');
  missionCard.id = 'nv-mission-card';
  missionCard.innerHTML = `<div id="nv-mission-title"></div><div id="nv-mission-brief"></div><div id="nv-mission-meta"><span id="nv-mission-timer">--</span><span id="nv-mission-cash">$0</span></div>`;
  document.body.appendChild(missionCard);
  const mTitleEl = document.getElementById('nv-mission-title');
  const mBriefEl = document.getElementById('nv-mission-brief');
  const mTimerEl = document.getElementById('nv-mission-timer');
  const mCashEl = document.getElementById('nv-mission-cash');

  const talkBtn = document.createElement('button');
  talkBtn.id = 'nv-talk-btn';
  talkBtn.textContent = 'TALK TO FIXER';
  document.body.appendChild(talkBtn);

  const dialogueBox = document.createElement('div');
  dialogueBox.id = 'nv-dialogue';
  dialogueBox.innerHTML = `
    <div id="nv-dialogue-name">RICO (VICE FIXER)</div>
    <div id="nv-dialogue-title" style="font-weight:bold;color:#00f5d4;margin-bottom:6px;"></div>
    <div id="nv-dialogue-line"></div>
    <div id="nv-dialogue-btns">
      <button id="nv-dialogue-close">LATER</button>
      <button id="nv-dialogue-accept">START MISSION</button>
    </div>
  `;
  document.body.appendChild(dialogueBox);
  const dTitleEl = document.getElementById('nv-dialogue-title');
  const dLineEl = document.getElementById('nv-dialogue-line');
  const dAcceptBtn = document.getElementById('nv-dialogue-accept');
  const dCloseBtn = document.getElementById('nv-dialogue-close');

  const bannerEl = document.createElement('div');
  bannerEl.id = 'nv-banner';
  document.body.appendChild(bannerEl);

  const replayBtn = document.createElement('button');
  replayBtn.id = 'nv-replay-btn';
  replayBtn.textContent = 'REPLAY STORY';
  document.body.appendChild(replayBtn);

  function updateHeatHUD() {
    heatEl.textContent = `HEAT ${'★'.repeat(heat)}${'○'.repeat(Math.max(0, 3 - heat))}`;
  }

  function showBanner(text, duration = 2200) {
    bannerEl.textContent = text;
    bannerEl.classList.add('show');
    clearTimeout(bannerTimeout);
    bannerTimeout = setTimeout(() => bannerEl.classList.remove('show'), duration);
  }

  function getActiveMission() { return STORY_MISSIONS[missionIndex] || null; }
  function getCurrentTarget() {
    const m = getActiveMission();
    if (!m || !missionActive || storyComplete) return null;
    return m.points[pointIndex] || null;
  }

  function syncMissionHUD() {
    if (storyComplete) {
      mTitleEl.textContent = 'Story Complete!';
      mBriefEl.textContent = 'Free-roam or tap Replay.';
      mTimerEl.textContent = 'DONE';
      replayBtn.classList.add('visible');
    } else if (!missionActive) {
      const m = getActiveMission();
      mTitleEl.textContent = 'Free Roam';
      mBriefEl.textContent = `Talk to Rico (gold NPC) to start ${m.title}.`;
      mTimerEl.textContent = 'IDLE';
      replayBtn.classList.remove('visible');
    } else {
      const m = getActiveMission();
      const stepLabel = m.points.length > 1 ? ` (${pointIndex + 1}/${m.points.length})` : '';
      mTitleEl.textContent = `${m.title}${stepLabel}`;
      mBriefEl.textContent = m.brief;
      mTimerEl.textContent = `${Math.max(0, Math.ceil(missionTimer))}s`;
      replayBtn.classList.remove('visible');
    }
    mCashEl.textContent = `$${cash.toLocaleString()}`;
  }

  function openDialogue() {
    if (activeCar || storyComplete) return;
    const m = getActiveMission();
    if (!m) return;
    dialogueOpen = true;
    resetJoystick();
    dTitleEl.textContent = `${m.title} — Reward $${m.reward.toLocaleString()}`;
    dLineEl.textContent = m.line;
    dAcceptBtn.textContent = missionActive ? 'CONTINUE' : 'START MISSION';
    dialogueBox.classList.add('open');
  }

  function closeDialogue() {
    dialogueOpen = false;
    dialogueBox.classList.remove('open');
  }

  dCloseBtn.addEventListener('click', closeDialogue);
  dAcceptBtn.addEventListener('click', () => {
    const m = getActiveMission();
    if (!missionActive && m) {
      missionActive = true;
      pointIndex = 0;
      missionTimer = m.timeLimit;
      showBanner(`${m.title} STARTED!`);
    }
    closeDialogue();
    syncMissionHUD();
  });

  talkBtn.addEventListener('click', (e) => { e.preventDefault(); openDialogue(); });

  function resetStory() {
    missionIndex = 0; pointIndex = 0; missionActive = false;
    missionTimer = STORY_MISSIONS[0].timeLimit;
    cash = 0; heat = 0; storyComplete = false;
    updateHeatHUD(); syncMissionHUD();
    showBanner('Story reset — talk to Rico to start Act I');
  }
  replayBtn.addEventListener('click', resetStory);

  const clockBtn = document.createElement('button');
  clockBtn.id = 'nv-clock-btn';
  clockBtn.textContent = '15:30 DAY';
  document.body.appendChild(clockBtn);

  let cycleMode = 0;
  function cycleClockMode() {
    cycleMode = (cycleMode + 1) % 4;
    if (cycleMode === 1) { timeOfDay = 12.5; timePaused = true; }
    else if (cycleMode === 2) { timeOfDay = 18.4; timePaused = true; }
    else if (cycleMode === 3) { timeOfDay = 0.5; timePaused = true; }
    else { timePaused = false; }
  }
  clockBtn.addEventListener('click', (e) => { e.stopPropagation(); cycleClockMode(); });

  const joyBase = document.createElement('div');
  joyBase.id = 'nv-joy-base';
  const joyKnob = document.createElement('div');
  joyKnob.id = 'nv-joy-knob';
  joyBase.appendChild(joyKnob);
  document.body.appendChild(joyBase);

  const carBtn = document.createElement('button');
  carBtn.id = 'nv-car-btn';
  carBtn.textContent = 'ENTER';
  document.body.appendChild(carBtn);

  const brakeBtn = document.createElement('button');
  brakeBtn.id = 'nv-brake-btn';
  brakeBtn.textContent = 'BRAKE / DRIFT';
  document.body.appendChild(brakeBtn);

  const speedoEl = document.createElement('div');
  speedoEl.id = 'nv-speedo';
  speedoEl.textContent = '0 KM/H';
  document.body.appendChild(speedoEl);

  const minimap = document.createElement('canvas');
  minimap.id = 'nv-minimap'; minimap.width = 112; minimap.height = 112;
  document.body.appendChild(minimap);
  const mctx = minimap.getContext('2d');

  const fullMapOverlay = document.createElement('div');
  fullMapOverlay.id = 'nv-fullmap-overlay';
  const fullMapCanvas = document.createElement('canvas');
  fullMapCanvas.id = 'nv-fullmap-canvas'; fullMapCanvas.width = 420; fullMapCanvas.height = 420;
  const fullMapLegend = document.createElement('div');
  fullMapLegend.id = 'nv-fullmap-legend';
  fullMapLegend.textContent = 'CYAN: You  |  YELLOW: Rico NPC  |  PINK: Vice Coupe  |  ORANGE: Traffic';
  const fullMapClose = document.createElement('button');
  fullMapClose.id = 'nv-fullmap-close'; fullMapClose.textContent = 'CLOSE MAP';
  fullMapOverlay.appendChild(fullMapCanvas); fullMapOverlay.appendChild(fullMapLegend); fullMapOverlay.appendChild(fullMapClose);
  document.body.appendChild(fullMapOverlay);
  const fctx = fullMapCanvas.getContext('2d');

  function openFullMap() { fullMapOpen = true; fullMapOverlay.classList.add('open'); resetJoystick(); setBrake(false); drawFullMap(); }
  function closeFullMap() { fullMapOpen = false; fullMapOverlay.classList.remove('open'); }
  minimap.addEventListener('click', (e) => { e.stopPropagation(); openFullMap(); });
  minimap.addEventListener('touchend', (e) => { e.preventDefault(); e.stopPropagation(); openFullMap(); }, { passive: false });
  fullMapClose.addEventListener('click', closeFullMap);
  fullMapOverlay.addEventListener('click', (e) => { if (e.target === fullMapOverlay) closeFullMap(); });

  function setBrake(state) { input.brake = state; brakeBtn.classList.toggle('active', state); }
  brakeBtn.addEventListener('touchstart', (e) => { e.preventDefault(); setBrake(true); }, { passive: false });
  brakeBtn.addEventListener('touchend', () => setBrake(false));
  brakeBtn.addEventListener('touchcancel', () => setBrake(false));
  brakeBtn.addEventListener('mousedown', () => setBrake(true));
  window.addEventListener('mouseup', () => setBrake(false));

  let joyTouchId = null;
  const maxJoyRadius = 42;
  function resetJoystick() { joyTouchId = null; input.moveX = 0; input.moveY = 0; joyKnob.style.transform = 'translate(0px, 0px)'; }
  function updateJoystickFromTouch(touch) {
    const rect = joyBase.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5, cy = rect.top + rect.height * 0.5;
    let dx = touch.clientX - cx, dy = touch.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxJoyRadius) { dx = (dx / dist) * maxJoyRadius; dy = (dy / dist) * maxJoyRadius; }
    joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    input.moveX = dx / maxJoyRadius; input.moveY = -dy / maxJoyRadius;
  }

  joyBase.addEventListener('touchstart', (e) => { e.preventDefault(); if (fullMapOpen || dialogueOpen || joyTouchId !== null) return; const t = e.changedTouches[0]; joyTouchId = t.identifier; updateJoystickFromTouch(t); }, { passive: false });
  joyBase.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) { if (t.identifier === joyTouchId) { updateJoystickFromTouch(t); break; } } }, { passive: false });
  joyBase.addEventListener('touchend', (e) => { for (const t of e.changedTouches) { if (t.identifier === joyTouchId) resetJoystick(); } });
  joyBase.addEventListener('touchcancel', resetJoystick);

  let orbitTouchId = null, lastOrbitX = 0, lastOrbitY = 0;
  renderer.domElement.addEventListener('touchstart', (e) => { if (fullMapOpen || dialogueOpen) return; for (const t of e.changedTouches) { if (orbitTouchId === null && t.identifier !== joyTouchId) { orbitTouchId = t.identifier; lastOrbitX = t.clientX; lastOrbitY = t.clientY; } } }, { passive: true });
  renderer.domElement.addEventListener('touchmove', (e) => { if (fullMapOpen || dialogueOpen) return; for (const t of e.changedTouches) { if (t.identifier === orbitTouchId) { const dx = t.clientX - lastOrbitX, dy = t.clientY - lastOrbitY; lastOrbitX = t.clientX; lastOrbitY = t.clientY; camYaw -= dx * 0.0065; camPitch = Math.max(0.08, Math.min(0.85, camPitch + dy * 0.004)); } } }, { passive: true });
  renderer.domElement.addEventListener('touchend', (e) => { for (const t of e.changedTouches) { if (t.identifier === orbitTouchId) orbitTouchId = null; } });

  function findNearestCar() {
    if (!carsReady || !window.NeonViceCars.list) return { car: null, dist: Infinity };
    let best = null, bestDist = Infinity;
    for (const car of window.NeonViceCars.list) { const d = player.position.distanceTo(car.mesh.position); if (d < bestDist) { bestDist = d; best = car; } }
    return { car: best, dist: bestDist };
  }

  function toggleCar() {
    if (exitCooldown > 0 || dialogueOpen) return;
    if (activeCar) {
      const exitPos = window.NeonViceCars.getExitPosition(activeCar, THREE);
      player.position.set(exitPos.x, 0, exitPos.z);
      resolveCircleCollisions(player.position, 0.55);
      player.visible = true; activeCar = null; exitCooldown = 0.45; setBrake(false); resetJoystick();
    } else {
      const { car, dist } = findNearestCar();
      if (car && dist <= enterRadius) { activeCar = car; player.visible = false; exitCooldown = 0.45; resetJoystick(); }
    }
  }
  carBtn.addEventListener('click', (e) => { e.preventDefault(); toggleCar(); });

  const keys = {};
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'KeyF' || e.code === 'KeyE') {
      const nearNpc = Math.hypot(player.position.x - npcPos.x, player.position.z - npcPos.z) <= talkRadius;
      if (!activeCar && nearNpc && !dialogueOpen) openDialogue();
      else toggleCar();
    }
    if (e.code === 'KeyM') (fullMapOpen ? closeFullMap() : openFullMap());
    if (e.code === 'KeyT') cycleClockMode();
    if (e.code === 'Space') setBrake(true);
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; if (e.code === 'Space') setBrake(false); });

  function readCombinedInput() {
    if (fullMapOpen || dialogueOpen) return { moveX: 0, moveY: 0, brake: false };
    let mx = input.moveX, my = input.moveY;
    if (keys['KeyW'] || keys['ArrowUp']) my = 1;
    if (keys['KeyS'] || keys['ArrowDown']) my = -1;
    if (keys['KeyA'] || keys['ArrowLeft']) mx = -1;
    if (keys['KeyD'] || keys['ArrowRight']) mx = 1;
    return { moveX: mx, moveY: my, brake: input.brake };
  }

  function updateMission(dt) {
    const target = getCurrentTarget(), mission = getActiveMission();
    if (!target || !mission || !missionActive || storyComplete) {
      beaconGroup.visible = false;
      syncMissionHUD();
      return;
    }
    beaconGroup.visible = true;
    beaconGroup.position.set(target.x, 0, target.z);
    beaconRing.rotation.z += dt * 1.4;

    missionTimer -= dt;
    if (missionTimer <= 0) {
      pointIndex = 0;
      missionTimer = mission.timeLimit;
      showBanner(`Time up! Talk to Rico to retry ${mission.title}`);
      missionActive = false;
      syncMissionHUD();
      return;
    }

    const pos = activeCar ? activeCar.mesh.position : player.position;
    if (Math.hypot(pos.x - target.x, pos.z - target.z) <= mission.radius) {
      if (pointIndex + 1 < mission.points.length) {
        pointIndex += 1;
        showBanner(`Checkpoint ${pointIndex + 1}/${mission.points.length} cleared!`);
      } else {
        cash += mission.reward;
        missionActive = false;
        if (missionIndex + 1 < STORY_MISSIONS.length) {
          missionIndex += 1; pointIndex = 0; missionTimer = STORY_MISSIONS[missionIndex].timeLimit;
          showBanner(`${mission.title} Done! +$${mission.reward} — Talk to Rico for next act.`);
        } else {
          storyComplete = true;
          showBanner(`STORY COMPLETE! Cash: $${cash.toLocaleString()}`, 4500);
        }
      }
    }
    syncMissionHUD();
  }

  function updateDayNight(dt) {
    if (!timePaused) timeOfDay = (timeOfDay + dt * daySpeedHoursPerSec) % 24;
    const angle = ((timeOfDay - 6) / 24) * Math.PI * 2;
    const radius = 360, sx = Math.cos(angle) * radius, sy = Math.sin(angle) * radius;
    sunLight.position.set(sx, Math.max(-60, sy), 80);
    const anchorX = activeCar ? activeCar.mesh.position.x : player.position.x;
    const anchorZ = activeCar ? activeCar.mesh.position.z : player.position.z;
    sunOrb.position.set(anchorX + sx * 0.9, Math.max(-80, sy * 0.9), anchorZ + 90);

    const daylight = Math.max(0, Math.min(1, (Math.sin(angle) + 0.25) / 0.85));
    const dusk = Math.exp(-Math.pow((Math.sin(angle)) / 0.38, 2)) * (1 - daylight * 0.55);
    const night = Math.max(0, 1 - daylight);
    const skyCol = skyNight.clone().lerp(skyDay, daylight).lerp(skyDusk, dusk * 0.65);
    scene.background.copy(skyCol); fog.color.copy(skyCol); fog.density = 0.0014 + night * 0.0018;
    hemiLight.intensity = 0.55 + daylight * 1.15 + dusk * 0.25;
    sunLight.intensity = 0.25 + daylight * 1.85 + dusk * 0.55;
    sunLight.color.setHex(dusk > 0.35 ? 0xffa06a : 0xfff5e0);
    sunOrb.material.color.setHex(night > 0.65 ? 0xdbeafe : dusk > 0.35 ? 0xff8c61 : 0xffe680);
    if (carsReady && typeof window.NeonViceCars.setNightFactor === 'function') window.NeonViceCars.setNightFactor(night);
    const hh = String(Math.floor(timeOfDay)).padStart(2, '0'), mm = String(Math.floor((timeOfDay % 1) * 60)).padStart(2, '0');
    clockBtn.textContent = `${hh}:${mm} ${night > 0.62 ? 'NIGHT' : dusk > 0.35 ? 'DUSK' : 'DAY'}${timePaused ? ' [LOCK]' : ''}`;
  }

  function renderMapScene(ctx, w, h, centerX, centerZ, scale, circular) {
    ctx.clearRect(0, 0, w, h); ctx.save();
    if (circular) { const r = w * 0.5; ctx.beginPath(); ctx.arc(r, r, r - 2, 0, Math.PI * 2); ctx.clip(); }
    ctx.fillStyle = '#0e1324'; ctx.fillRect(0, 0, w, h);
    const toMap = (wx, wz) => [w * 0.5 + (wx - centerX) * scale, h * 0.5 + (wz - centerZ) * scale];

    ctx.fillStyle = '#0a4f78';
    const [wx, wz] = toMap(cityWater.x - cityWater.w * 0.5, cityWater.z - cityWater.d * 0.5);
    ctx.fillRect(wx, wz, cityWater.w * scale, cityWater.d * scale);

    ctx.fillStyle = '#252b3f';
    for (const r of cityRoads) { const [rx, rz] = toMap(r.x - r.w * 0.5, r.z - r.d * 0.5); ctx.fillRect(rx, rz, r.w * scale, r.d * scale); }

    ctx.fillStyle = '#47306b';
    for (const c of cityColliders) { const [bx, bz] = toMap(c.x - c.halfW, c.z - c.halfD); ctx.fillRect(bx, bz, Math.max(1.5, c.w * scale), Math.max(1.5, c.d * scale)); }

    if (trafficReady) {
      ctx.fillStyle = '#fb8500';
      for (const ai of window.NeonViceTraffic.list) {
        const [ax, az] = toMap(ai.mesh.position.x, ai.mesh.position.z);
        ctx.fillRect(ax - 1.8, az - 1.8, 3.6, 3.6);
      }
    }

    // Rico NPC marker
    if (!storyComplete) {
      const [nx, nz] = toMap(npcPos.x, npcPos.z);
      ctx.fillStyle = '#ffe680';
      ctx.beginPath(); ctx.arc(nx, nz, circular ? 3.8 : 6.5, 0, Math.PI * 2); ctx.fill();
    }

    if (carsReady && window.NeonViceCars.list) {
      for (const car of window.NeonViceCars.list) {
        const [mx, mz] = toMap(car.mesh.position.x, car.mesh.position.z);
        ctx.fillStyle = car.id === 'vice_coupe' ? '#ff2a85' : '#ffbe0b';
        ctx.beginPath(); ctx.arc(mx, mz, circular ? 3.5 : 6, 0, Math.PI * 2); ctx.fill();
      }
    }

    const target = getCurrentTarget(), px = activeCar ? activeCar.mesh.position.x : player.position.x, pz = activeCar ? activeCar.mesh.position.z : player.position.z;
    if (target) {
      const [tx, tz] = toMap(target.x, target.z);
      ctx.strokeStyle = '#ffbe0b'; ctx.lineWidth = circular ? 2 : 3;
      ctx.beginPath(); ctx.arc(tx, tz, circular ? 6 : 11, 0, Math.PI * 2); ctx.stroke();
      if (circular) {
        const ang = Math.atan2(target.z - pz, target.x - px), rad = w * 0.5 - 9;
        ctx.fillStyle = '#ffbe0b'; ctx.beginPath(); ctx.arc(w * 0.5 + Math.cos(ang) * rad, h * 0.5 + Math.sin(ang) * rad, 3.2, 0, Math.PI * 2); ctx.fill();
      }
    }

    const [arrowX, arrowY] = toMap(px, pz), yaw = activeCar ? activeCar.mesh.rotation.y : player.rotation.y;
    ctx.save(); ctx.translate(arrowX, arrowY); ctx.rotate(-yaw + Math.PI); ctx.fillStyle = '#00f5d4';
    ctx.beginPath(); if (circular) { ctx.moveTo(0, -6); ctx.lineTo(4.5, 5); ctx.lineTo(-4.5, 5); } else { ctx.moveTo(0, -9); ctx.lineTo(6.5, 8); ctx.lineTo(-6.5, 8); }
    ctx.closePath(); ctx.fill(); ctx.restore(); ctx.restore();
  }

  function drawMinimap() { renderMapScene(mctx, minimap.width, minimap.height, activeCar ? activeCar.mesh.position.x : player.position.x, activeCar ? activeCar.mesh.position.z : player.position.z, 0.36, true); }
  function drawFullMap() { renderMapScene(fctx, fullMapCanvas.width, fullMapCanvas.height, 0, 0, 0.43, false); }

  window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });

  const clock = new THREE.Clock();
  updateHeatHUD();
  syncMissionHUD();
  setStatus('Round 9: Talk to Rico (gold NPC) to start.');

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (exitCooldown > 0) exitCooldown -= dt;

    // Bob NPC diamond marker
    npcMarker.position.y = 2.55 + Math.sin(clock.elapsedTime * 3.5) * 0.22;
    npcMarker.rotation.y += dt * 1.8;

    if (heat > 0) {
      heatDecayTimer += dt;
      if (heatDecayTimer > 14) { heat -= 1; heatDecayTimer = 0; updateHeatHUD(); }
    }

    updateDayNight(dt);
    updateMission(dt);

    const currentInput = readCombinedInput();

    if (activeCar) {
      talkBtn.classList.remove('visible');
      if (carsReady) window.NeonViceCars.update(dt, currentInput, activeCar, resolveCircleCollisions);
      if (trafficReady) {
        window.NeonViceTraffic.update(dt, activeCar, resolveCircleCollisions, () => {
          heat = Math.min(3, heat + 1); heatDecayTimer = 0; updateHeatHUD();
          showBanner(`Traffic crash! Heat ${'★'.repeat(heat)}`);
        });
      }
      player.position.copy(activeCar.mesh.position);
      carBtn.textContent = 'EXIT'; carBtn.classList.add('visible'); brakeBtn.classList.add('visible'); speedoEl.classList.add('visible');
      speedoEl.textContent = `${Math.round(Math.abs(activeCar.speed) * 3.6)} KM/H`;

      const carYaw = activeCar.mesh.rotation.y;
      camera.position.lerp(new THREE.Vector3(activeCar.mesh.position.x - Math.sin(carYaw) * 9.5, activeCar.mesh.position.y + 4.2, activeCar.mesh.position.z - Math.cos(carYaw) * 9.5), 0.12);
      camera.lookAt(activeCar.mesh.position.x, activeCar.mesh.position.y + 1.2, activeCar.mesh.position.z);
    } else {
      if (carsReady) window.NeonViceCars.update(dt, { moveX: 0, moveY: 0, brake: false }, null, resolveCircleCollisions);
      if (trafficReady) window.NeonViceTraffic.update(dt, null, resolveCircleCollisions, null);
      brakeBtn.classList.remove('visible'); speedoEl.classList.remove('visible');

      const forwardX = -Math.sin(camYaw), forwardZ = -Math.cos(camYaw), rightX = Math.cos(camYaw), rightZ = -Math.sin(camYaw);
      const moveVecX = forwardX * currentInput.moveY + rightX * currentInput.moveX;
      const moveVecZ = forwardZ * currentInput.moveY + rightZ * currentInput.moveX;
      const mag = Math.hypot(moveVecX, moveVecZ);
      if (mag > 0.05) {
        player.position.x += (moveVecX / Math.max(1, mag)) * walkSpeed * dt;
        player.position.z += (moveVecZ / Math.max(1, mag)) * walkSpeed * dt;
        resolveCircleCollisions(player.position, 0.55);
        player.rotation.y = Math.atan2(moveVecX, moveVecZ);
      }

      const npcDist = Math.hypot(player.position.x - npcPos.x, player.position.z - npcPos.z);
      if (npcDist <= talkRadius && !storyComplete) {
        talkBtn.textContent = missionActive ? 'TALK TO RICO' : 'START STORY (RICO)';
        talkBtn.classList.add('visible');
      } else {
        talkBtn.classList.remove('visible');
      }

      const { car, dist } = findNearestCar();
      if (car && dist <= enterRadius) { carBtn.textContent = `ENTER ${car.name.toUpperCase()}`; carBtn.classList.add('visible'); }
      else { carBtn.classList.remove('visible'); }

      camera.position.lerp(new THREE.Vector3(player.position.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist, player.position.y + Math.sin(camPitch) * camDist + 1.6, player.position.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist), 0.18);
      camera.lookAt(player.position.x, player.position.y + 1.2, player.position.z);
    }

    drawMinimap();
    if (fullMapOpen) drawFullMap();
    renderer.render(scene, camera);
  }

  animate();
})();
