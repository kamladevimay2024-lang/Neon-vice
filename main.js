// main.js - Full replacement for Neon Vice Round 19
// Adds: Seated player model on bikes, 3D building/roof collision checks for aircraft,
//       curved ring-road rendering on minimap & full map.
// Preserves: Weapon equip/switch, crosshair, tracer bolts, reload, missions, zero shadows.

(function () {
  const statusEl = document.getElementById('status');
  if (statusEl) statusEl.style.display = 'none';
  if (typeof THREE === 'undefined') return;

  const scene = new THREE.Scene();
  const skyDay = new THREE.Color(0x7cc6fe), skyDusk = new THREE.Color(0xf4845f), skyNight = new THREE.Color(0x0a0f24);
  scene.background = skyDay.clone();
  const fog = new THREE.FogExp2(0x7cc6fe, 0.0018); scene.fog = fog;

  const baseFov = 65;
  const camera = new THREE.PerspectiveCamera(baseFov, window.innerWidth / window.innerHeight, 0.1, 1100);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = false;
  renderer.domElement.style.display = 'block'; renderer.domElement.style.touchAction = 'none';
  document.body.appendChild(renderer.domElement);

  const hemiLight = new THREE.HemisphereLight(0xdbeeff, 0x3b2f4f, 1.55); scene.add(hemiLight);
  const sunLight = new THREE.DirectionalLight(0xfff5e0, 1.9); sunLight.position.set(80, 140, 60); scene.add(sunLight);
  const sunOrb = new THREE.Mesh(new THREE.SphereGeometry(14, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffe680 })); scene.add(sunOrb);

  let cityColliders = [], cityBounds = { minX: -460, maxX: 460, minZ: -460, maxZ: 460 }, cityRoads = [], cityCurvedRoads = [];
  let cityWater = { x: 340, z: 0, w: 220, d: 880 };
  let npcPos = { x: -11.2, z: 12 };
  let gunShop = { x: -34, z: 42, counterX: -39, counterZ: 42 };
  let policeStation = { x: -64, z: -72, doorX: -46, doorZ: -72 };

  const cityReady = !!(window.NeonViceCity && typeof window.NeonViceCity.init === 'function');
  if (cityReady) {
    try {
      window.NeonViceCity.init(scene, THREE);
      cityColliders = window.NeonViceCity.colliders || [];
      cityBounds = window.NeonViceCity.bounds || cityBounds;
      cityRoads = window.NeonViceCity.roads || [];
      cityCurvedRoads = window.NeonViceCity.curvedRoads || [];
      cityWater = window.NeonViceCity.water || cityWater;
      if (window.NeonViceCity.npcCurbSpawn) npcPos = { ...window.NeonViceCity.npcCurbSpawn };
      if (window.NeonViceCity.gunShop) gunShop = window.NeonViceCity.gunShop;
      if (window.NeonViceCity.policeStation) policeStation = window.NeonViceCity.policeStation;
    } catch (e) { console.warn('city init fallback:', e); }
  }

  function resolveCircleCollisions(pos, radius, height) {
    if (cityReady && typeof window.NeonViceCity.resolve3DCollisions === 'function') {
      return window.NeonViceCity.resolve3DCollisions(pos, radius, height || 2.0);
    }
    let hit = false;
    if (pos.x < cityBounds.minX + radius) { pos.x = cityBounds.minX + radius; hit = true; }
    if (pos.x > cityBounds.maxX - radius) { pos.x = cityBounds.maxX - radius; hit = true; }
    if (pos.z < cityBounds.minZ + radius) { pos.z = cityBounds.minZ + radius; hit = true; }
    if (pos.z > cityBounds.maxZ - radius) { pos.z = cityBounds.maxZ - radius; hit = true; }
    for (const c of cityColliders) {
      const closestX = Math.max(c.x - c.halfW, Math.min(pos.x, c.x + c.halfW));
      const closestZ = Math.max(c.z - c.halfD, Math.min(pos.z, c.z + c.halfD));
      const dx = pos.x - closestX, dz = pos.z - closestZ, distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        hit = true;
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) { pos.x += (dx / dist) * (radius - dist); pos.z += (dz / dist) * (radius - dist); }
        else pos.x += radius;
      }
    }
    return hit;
  }

  let player = (window.NeonVicePlayer && typeof window.NeonVicePlayer.init === 'function')
    ? window.NeonVicePlayer.init(scene, THREE)
    : scene.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.7, 0.6), new THREE.MeshStandardMaterial({ color: 0x00f5d4 }))));

  const handGun = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.16, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x00f5d4, emissiveIntensity: 0.4, metalness: 0.8 })
  );
  handGun.position.set(0, -0.46, 0.25);
  handGun.visible = false;
  if (player.userData && player.userData.rig && player.userData.rig.rightArmPivot) {
    player.userData.rig.rightArmPivot.add(handGun);
  }

  const npcGroup = new THREE.Group();
  if (window.NeonViceTraffic && typeof window.NeonViceTraffic.createHumanRig === 'function') {
    const ricoRig = window.NeonViceTraffic.createHumanRig(THREE, 0xffbe0b, 0x1e293b, 0xd99b66, 0x00f5d4);
    ricoRig.root.position.y = 0.12; npcGroup.add(ricoRig.root);
  }
  const npcMarker = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), new THREE.MeshBasicMaterial({ color: 0xffbe0b }));
  npcMarker.position.y = 2.45; npcGroup.add(npcMarker);
  npcGroup.position.set(npcPos.x, 0, npcPos.z); npcGroup.rotation.y = Math.PI * 0.5;
  scene.add(npcGroup);

  let carsReady = false;
  try { carsReady = !!(window.NeonViceCars && typeof window.NeonViceCars.init === 'function' && window.NeonViceCars.init(scene, THREE)); } catch (e) {}

  let trafficReady = false;
  try { trafficReady = !!(window.NeonViceTraffic && typeof window.NeonViceTraffic.init === 'function' && window.NeonViceTraffic.init(scene, THREE)); } catch (e) {}

  const STORY_MISSIONS = [
    { id: 1, title: 'Act I: Neon Pickup', brief: 'North drop', reward: 1500, timeLimit: 85, radius: 11, points: [{ x: 0, z: -150 }], dialogue: ['Rico: Glad you made it out of the lot. Traffic is thick tonight.', 'Rico: Bikes, coupes, and cruisers are lined up—grab what fits the run.', 'Rico: A courier left a crate up north on the main boulevard.', 'Rico: Hit the gold beacon before the clock burns out. Easy cash.'] },
    { id: 2, title: 'Act II: Beachfront Dash', brief: 'Beach strip', reward: 2500, timeLimit: 75, radius: 12, points: [{ x: 150, z: 0 }], dialogue: ['Rico: Clean pickup. Bad news—NVPD already flagged your plate.', 'Rico: Don’t linger near the police station; cut east toward the sand.', 'Rico: Watch for cross-traffic at the intersections and brake hard.', 'Rico: Drop the heat at the beachfront strip and check back in.', 'Rico: Move before the cruisers roll out.'] },
    { id: 3, title: 'Act III: Grid Run', brief: '2 checkpoints', reward: 4000, timeLimit: 105, radius: 12, points: [{ x: -300, z: -150 }, { x: -150, z: 300 }], dialogue: ['Rico: Syndicate wants two dead drops across the west and south grid.', 'Rico: First stop is out by West 300—use drift turns or choppers to keep speed.', 'Rico: Second drop sits way down south near Avenue 300.', 'Rico: Finish both and you’re set for the finale.'] },
    { id: 4, title: 'Act IV: Bay Escape', brief: 'Cruiser bay', reward: 7500, timeLimit: 90, radius: 16, points: [{ x: 245, z: 22 }], dialogue: ['Rico: This is it. Everyone in Neon Vice knows your name now.', 'Rico: Take the speedboat from the bay, fly in, or blast straight through.', 'Rico: Walk inside the Gun Shop down the block if you want gear first.', 'Rico: Reach the bay beacon and the city is yours.'] }
  ];

  const beaconGroup = new THREE.Group();
  const beaconRing = new THREE.Mesh(new THREE.RingGeometry(7.2, 9.6, 32), new THREE.MeshBasicMaterial({ color: 0xffbe0b, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
  beaconRing.rotation.x = -Math.PI * 0.5; beaconRing.position.y = 0.25; beaconGroup.add(beaconRing);
  const beaconPillar = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 65, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.16, side: THREE.DoubleSide }));
  beaconPillar.position.y = 32.5; beaconGroup.add(beaconPillar);
  beaconGroup.visible = false; scene.add(beaconGroup);

  const bullets = [];
  const bulletGeo = new THREE.BoxGeometry(0.14, 0.14, 0.9);
  const bulletMat = new THREE.MeshBasicMaterial({ color: 0xffe680 });

  let activeCar = null, exitCooldown = 0, fullMapOpen = false, dialogueOpen = false, shopOpen = false;
  let shopMode = null, playerVelY = 0, playerGrounded = true;
  let weaponTier = 0, equippedSlot = 0, ammo = 0, maxAmmo = 0, reloadTimer = 0, fireCooldown = 0;
  let firingHeld = false, chaseCamYaw = 0, camShake = 0;

  let missionIndex = 0, pointIndex = 0, missionActive = false, missionTimer = STORY_MISSIONS[0].timeLimit;
  let cash = 2000, heat = 0, heatDecayTimer = 0, storyComplete = false;
  let timeOfDay = 15.5, timePaused = false, camYaw = 0, camPitch = 0.28, camDist = 7.5;
  const enterRadius = 5.8, talkRadius = 6.0, walkSpeed = 9.0, sprintSpeed = 15.5, daySpeedHoursPerSec = 0.09;
  const input = { moveX: 0, moveY: 0, brake: false, sprint: false };

  const uiStyle = document.createElement('style');
  uiStyle.textContent = `
    #nv-hud { position: fixed; top: 10px; left: 10px; z-index: 35; min-width: 204px; max-width: 238px; padding: 7px 10px; border-radius: 10px; border: 1px solid rgba(0,245,212,0.55); background: rgba(10,14,26,0.84); color: #f8fafc; font: 11px/1.35 monospace; }
    #nv-hud-top { display: flex; justify-content: space-between; gap: 6px; color: #ffe680; font-weight: bold; }
    #nv-hud-mission { color: #00f5d4; margin-top: 3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    #nv-hud-sub { display: flex; justify-content: space-between; color: #cbd5e1; margin-top: 2px; }
    #nv-clock-btn { all: unset; cursor: pointer; color: #ffe680; touch-action: manipulation; }
    #nv-wep-pill { margin-top: 4px; padding: 3px 7px; border-radius: 6px; border: 1px solid #38bdf8; background: rgba(15,23,42,0.9); color: #38bdf8; font: bold 10px monospace; display: none; touch-action: manipulation; }
    #nv-wep-pill.visible { display: inline-block; }
    #nv-crosshair { position: fixed; left: 50%; top: 50%; width: 18px; height: 18px; transform: translate(-50%,-50%); pointer-events: none; z-index: 15; display: none; }
    #nv-crosshair.visible { display: block; }
    #nv-crosshair::before, #nv-crosshair::after { content: ''; position: absolute; background: rgba(0,245,212,0.9); }
    #nv-crosshair::before { left: 8px; top: 0; width: 2px; height: 18px; }
    #nv-crosshair::after { left: 0; top: 8px; width: 18px; height: 2px; }
    #nv-replay-inline { margin-top: 5px; padding: 4px 8px; border-radius: 6px; border: 1px solid #00f5d4; background: #10182b; color: #00f5d4; font: bold 10px monospace; display: none; }
    #nv-replay-inline.visible { display: inline-block; }
    #nv-talk-btn { position: fixed; left: 50%; bottom: 36px; transform: translateX(-50%); padding: 11px 18px; border-radius: 12px; border: 2px solid #ffbe0b; background: rgba(18,14,30,0.92); color: #ffe680; font: bold 12px sans-serif; z-index: 36; display: none; touch-action: manipulation; }
    #nv-talk-btn.visible { display: block; }
    .nv-modal { position: fixed; left: 50%; top: 50%; transform: translate(-50%,-50%); width: min(88vw,360px); z-index: 65; padding: 15px; border-radius: 14px; border: 2px solid #00f5d4; background: rgba(11,15,29,0.96); color: #f8fafc; font: 13px/1.45 sans-serif; display: none; }
    .nv-modal.open { display: block; }
    .nv-modal-btns { display: flex; gap: 10px; margin-top: 12px; justify-content: flex-end; flex-wrap: wrap; }
    .nv-btn-primary { padding: 9px 14px; border-radius: 9px; border: none; background: #00f5d4; color: #09101d; font: bold 12px sans-serif; }
    .nv-btn-ghost { padding: 9px 12px; border-radius: 9px; border: 1px solid #64748b; background: transparent; color: #e2e8f0; font: bold 12px sans-serif; }
    #nv-joy-base { position: fixed; left: 22px; bottom: 26px; width: 114px; height: 114px; border-radius: 50%; background: rgba(255,255,255,0.12); border: 2px solid rgba(0,245,212,0.75); touch-action: none; z-index: 20; }
    #nv-joy-knob { position: absolute; left: 50%; top: 50%; width: 46px; height: 46px; margin-left: -23px; margin-top: -23px; border-radius: 50%; background: rgba(0,245,212,0.85); pointer-events: none; }
    .nv-foot-btn { position: fixed; right: 18px; padding: 10px 13px; border-radius: 11px; font: bold 12px sans-serif; z-index: 20; touch-action: none; display: none; }
    .nv-foot-btn.visible { display: block; }
    #nv-jump-btn { bottom: 88px; border: 2px solid #00f5d4; background: rgba(10,24,34,0.88); color: #00f5d4; }
    #nv-sprint-btn { bottom: 134px; border: 2px solid #ffbe0b; background: rgba(30,22,10,0.88); color: #ffbe0b; }
    #nv-sprint-btn.active { background: #ffbe0b; color: #120c20; }
    #nv-fire-btn { position: fixed; right: 92px; bottom: 88px; padding: 12px 15px; border-radius: 11px; border: 2px solid #ff2a4b; background: rgba(45,10,18,0.9); color: #ff2a4b; font: bold 12px sans-serif; z-index: 20; touch-action: none; display: none; }
    #nv-fire-btn.visible { display: block; }
    #nv-fire-btn.active { background: #ff2a4b; color: #fff; }
    #nv-reload-btn { position: fixed; right: 92px; bottom: 136px; padding: 9px 12px; border-radius: 10px; border: 2px solid #38bdf8; background: rgba(10,22,38,0.88); color: #38bdf8; font: bold 11px sans-serif; z-index: 20; touch-action: manipulation; display: none; }
    #nv-reload-btn.visible { display: block; }
    #nv-car-btn { position: fixed; right: 18px; bottom: 32px; padding: 12px 16px; border-radius: 12px; border: 2px solid #ff2a85; background: rgba(18,12,32,0.88); color: #fff; font: bold 12px sans-serif; z-index: 20; touch-action: manipulation; display: none; }
    #nv-car-btn.visible { display: block; }
    #nv-brake-btn { position: fixed; right: 18px; bottom: 86px; padding: 11px 16px; border-radius: 12px; border: 2px solid #ffbe0b; background: rgba(30,18,10,0.85); color: #ffbe0b; font: bold 12px sans-serif; z-index: 20; touch-action: none; display: none; }
    #nv-brake-btn.visible { display: block; }
    #nv-brake-btn.active { background: #ffbe0b; color: #120c20; }
    #nv-speedo { position: fixed; right: 20px; bottom: 136px; color: #00f5d4; font: bold 14px monospace; background: rgba(10,14,26,0.8); border: 1px solid rgba(0,245,212,0.5); padding: 4px 9px; border-radius: 8px; z-index: 20; pointer-events: none; display: none; }
    #nv-speedo.visible { display: block; }
    #nv-minimap { position: fixed; top: 10px; right: 10px; width: 104px; height: 104px; border-radius: 50%; border: 2px solid rgba(0,245,212,0.85); background: rgba(11,14,26,0.85); z-index: 35; cursor: pointer; touch-action: manipulation; }
    #nv-fullmap-overlay { position: fixed; inset: 0; background: rgba(6,9,18,0.92); z-index: 60; display: none; flex-direction: column; align-items: center; justify-content: center; gap: 12px; }
    #nv-fullmap-overlay.open { display: flex; }
    #nv-fullmap-canvas { width: min(88vw,420px); height: min(72vh,420px); border-radius: 16px; border: 2px solid #00f5d4; }
    #nv-fullmap-close { padding: 11px 24px; border-radius: 12px; border: 2px solid #ff2a85; background: #181028; color: #fff; font: bold 14px sans-serif; }
    #nv-fullmap-legend { color: #cbd5e1; font: 11px monospace; text-align: center; }
  `;
  document.head.appendChild(uiStyle);

  const hud = document.createElement('div'); hud.id = 'nv-hud';
  hud.innerHTML = `<div id="nv-hud-top"><button id="nv-clock-btn">15:30 DAY</button><span id="nv-hud-heat">○○○</span></div><div id="nv-hud-mission">Free Roam</div><div id="nv-hud-sub"><span id="nv-hud-timer">IDLE</span><span id="nv-hud-cash">$2,000</span></div><button id="nv-wep-pill">FIST</button><button id="nv-replay-inline">REPLAY</button>`;
  document.body.appendChild(hud);
  const clockBtn = document.getElementById('nv-clock-btn'), hudHeatEl = document.getElementById('nv-hud-heat'), hudMissionEl = document.getElementById('nv-hud-mission'), hudTimerEl = document.getElementById('nv-hud-timer'), hudCashEl = document.getElementById('nv-hud-cash'), wepPill = document.getElementById('nv-wep-pill'), replayInlineBtn = document.getElementById('nv-replay-inline');

  const crosshair = document.createElement('div'); crosshair.id = 'nv-crosshair'; document.body.appendChild(crosshair);
  const talkBtn = document.createElement('button'); talkBtn.id = 'nv-talk-btn'; talkBtn.textContent = 'TALK TO RICO'; document.body.appendChild(talkBtn);

  const dialogueBox = document.createElement('div'); dialogueBox.className = 'nv-modal';
  dialogueBox.innerHTML = `<div id="nv-d-step" style="color:#94a3b8;font:11px monospace;margin-bottom:4px;"></div><div id="nv-d-title" style="font-weight:bold;color:#00f5d4;margin-bottom:6px;"></div><div id="nv-d-line"></div><div class="nv-modal-btns"><button id="nv-d-close" class="nv-btn-ghost">CLOSE</button><button id="nv-d-next" class="nv-btn-primary">NEXT</button></div>`;
  document.body.appendChild(dialogueBox);

  const shopBox = document.createElement('div'); shopBox.className = 'nv-modal';
  shopBox.innerHTML = `<div id="nv-s-title" style="font-weight:bold;color:#ffbe0b;margin-bottom:6px;"></div><div id="nv-s-desc" style="margin-bottom:10px;"></div><div class="nv-modal-btns"><button id="nv-s-close" class="nv-btn-ghost">LEAVE</button><button id="nv-s-action" class="nv-btn-primary">BUY</button></div>`;
  document.body.appendChild(shopBox);

  function equipWeapon(slot) {
    equippedSlot = slot;
    if (slot === 1) { maxAmmo = 12; ammo = 12; handGun.visible = true; handGun.scale.set(1, 1, 1); handGun.material.color.setHex(0x38bdf8); }
    else if (slot === 2) { maxAmmo = 24; ammo = 24; handGun.visible = true; handGun.scale.set(1.25, 1.15, 1.45); handGun.material.color.setHex(0xff2a4b); }
    else { maxAmmo = 0; ammo = 0; handGun.visible = false; }
    reloadTimer = 0; syncHUD();
  }

  function startReload() {
    if (equippedSlot === 0 || reloadTimer > 0 || ammo >= maxAmmo) return;
    reloadTimer = equippedSlot === 1 ? 1.1 : 1.4; syncHUD();
  }

  function fireWeapon() {
    if (activeCar || dialogueOpen || shopOpen || equippedSlot === 0 || reloadTimer > 0 || fireCooldown > 0) return;
    if (ammo <= 0) { startReload(); return; }
    ammo -= 1; fireCooldown = equippedSlot === 1 ? 0.28 : 0.12;
    const aimDir = new THREE.Vector3(-Math.sin(camYaw), -Math.sin(camPitch) * 0.35, -Math.cos(camYaw)).normalize();
    player.rotation.y = Math.atan2(aimDir.x, aimDir.z);
    const mesh = new THREE.Mesh(bulletGeo, bulletMat);
    const origin = new THREE.Vector3(player.position.x, player.position.y + 1.35, player.position.z).addScaledVector(aimDir, 0.9);
    mesh.position.copy(origin); mesh.rotation.y = Math.atan2(aimDir.x, aimDir.z);
    scene.add(mesh);
    bullets.push({ mesh, vel: aimDir.clone().multiplyScalar(82), life: 1.2 });
    if (ammo === 0) startReload();
    syncHUD();
  }

  wepPill.addEventListener('click', (e) => { e.stopPropagation(); if (weaponTier > 0) equipWeapon((equippedSlot + 1) % (weaponTier + 1)); });

  function getActiveMission() { return STORY_MISSIONS[missionIndex] || null; }
  function getCurrentTarget() { const m = getActiveMission(); return (!m || !missionActive || storyComplete) ? null : (m.points[pointIndex] || null); }

  function syncHUD() {
    hudHeatEl.textContent = `${'★'.repeat(heat)}${'○'.repeat(Math.max(0, 3 - heat))}`;
    hudCashEl.textContent = `$${cash.toLocaleString()}`;
    if (weaponTier > 0) {
      wepPill.classList.add('visible');
      if (equippedSlot === 0) wepPill.textContent = 'EQUIPPED: FIST (tap to switch)';
      else if (reloadTimer > 0) wepPill.textContent = `${equippedSlot === 1 ? 'PISTOL' : 'SMG'} RELOADING...`;
      else wepPill.textContent = `${equippedSlot === 1 ? 'PISTOL' : 'SMG'} ${ammo}/${maxAmmo}`;
    } else wepPill.classList.remove('visible');
    if (storyComplete) { hudMissionEl.textContent = 'Story Complete'; hudTimerEl.textContent = 'DONE'; replayInlineBtn.classList.add('visible'); }
    else if (!missionActive) { hudMissionEl.textContent = `Rico: ${getActiveMission().title}`; hudTimerEl.textContent = 'IDLE'; replayInlineBtn.classList.remove('visible'); }
    else { const m = getActiveMission(), step = m.points.length > 1 ? ` (${pointIndex + 1}/${m.points.length})` : ''; hudMissionEl.textContent = `${m.title}${step}`; hudTimerEl.textContent = `${Math.max(0, Math.ceil(missionTimer))}s`; replayInlineBtn.classList.remove('visible'); }
  }

  let dIndex = 0, dOverride = null;
  function renderDialogue() {
    const m = getActiveMission(); if (!m) return;
    if (dOverride) { document.getElementById('nv-d-step').textContent = 'BRIEFING'; document.getElementById('nv-d-title').textContent = dOverride.title; document.getElementById('nv-d-line').textContent = dOverride.line; document.getElementById('nv-d-next').textContent = 'OK'; return; }
    const idx = Math.min(dIndex, m.dialogue.length - 1);
    document.getElementById('nv-d-step').textContent = `LINE ${idx + 1} / ${m.dialogue.length}`;
    document.getElementById('nv-d-title').textContent = `${m.title} (+$${m.reward.toLocaleString()})`;
    document.getElementById('nv-d-line').textContent = m.dialogue[idx];
    document.getElementById('nv-d-next').textContent = idx < m.dialogue.length - 1 ? 'NEXT' : (missionActive ? 'OK' : 'START');
  }
  function openDialogue(overrideObj) { if (activeCar || storyComplete) return; dOverride = overrideObj || null; dIndex = 0; dialogueOpen = true; resetJoystick(); renderDialogue(); dialogueBox.classList.add('open'); }
  function closeDialogue() { dialogueOpen = false; dOverride = null; dialogueBox.classList.remove('open'); }
  document.getElementById('nv-d-close').addEventListener('click', closeDialogue);
  document.getElementById('nv-d-next').addEventListener('click', () => {
    if (dOverride) { closeDialogue(); return; }
    const m = getActiveMission();
    if (dIndex + 1 < m.dialogue.length) { dIndex += 1; renderDialogue(); }
    else { if (!missionActive) { missionActive = true; pointIndex = 0; missionTimer = m.timeLimit; } closeDialogue(); syncHUD(); }
  });

  function openShop(mode) {
    if (activeCar || shopOpen) return;
    shopMode = mode; shopOpen = true; resetJoystick();
    if (mode === 'gun') {
      document.getElementById('nv-s-title').textContent = 'GUN SHOP COUNTER';
      if (weaponTier === 0) { document.getElementById('nv-s-desc').textContent = 'Neon Pistol — $800. Auto-equips when bought.'; document.getElementById('nv-s-action').textContent = 'BUY PISTOL ($800)'; }
      else if (weaponTier === 1) { document.getElementById('nv-s-desc').textContent = 'Pulse SMG — $1,500. High fire rate upgrade.'; document.getElementById('nv-s-action').textContent = 'BUY SMG ($1,500)'; }
      else { document.getElementById('nv-s-desc').textContent = 'Full Armory Unlocked (Tap weapon badge to switch).'; document.getElementById('nv-s-action').textContent = 'OK'; }
    } else {
      document.getElementById('nv-s-title').textContent = 'NVPD STATION';
      document.getElementById('nv-s-desc').textContent = heat > 0 ? `Pay $500 fine to clear Heat (${heat}★).` : 'No active warrant. Cop cars are parked outside.';
      document.getElementById('nv-s-action').textContent = heat > 0 ? 'PAY ($500)' : 'OK';
    }
    shopBox.classList.add('open');
  }
  function closeShop() { shopOpen = false; shopMode = null; shopBox.classList.remove('open'); }
  document.getElementById('nv-s-close').addEventListener('click', closeShop);
  document.getElementById('nv-s-action').addEventListener('click', () => {
    if (shopMode === 'gun') {
      if (weaponTier === 0 && cash >= 800) { cash -= 800; weaponTier = 1; equipWeapon(1); }
      else if (weaponTier === 1 && cash >= 1500) { cash -= 1500; weaponTier = 2; equipWeapon(2); }
    } else if (shopMode === 'pd' && heat > 0 && cash >= 500) { cash -= 500; heat = 0; syncHUD(); }
    closeShop();
  });

  talkBtn.addEventListener('click', (e) => {
    e.preventDefault();
    const dCounter = Math.hypot(player.position.x - gunShop.counterX, player.position.z - gunShop.counterZ);
    const dPd = Math.hypot(player.position.x - policeStation.doorX, player.position.z - policeStation.doorZ);
    if (dCounter <= 4.5) openShop('gun'); else if (dPd <= 5.5) openShop('pd'); else openDialogue();
  });

  replayInlineBtn.addEventListener('click', () => { missionIndex = 0; pointIndex = 0; missionActive = false; missionTimer = STORY_MISSIONS[0].timeLimit; cash = 2000; heat = 0; storyComplete = false; syncHUD(); });

  let cycleMode = 0;
  clockBtn.addEventListener('click', (e) => {
    e.stopPropagation(); cycleMode = (cycleMode + 1) % 4;
    if (cycleMode === 1) { timeOfDay = 12.5; timePaused = true; } else if (cycleMode === 2) { timeOfDay = 18.5; timePaused = true; } else if (cycleMode === 3) { timeOfDay = 0.5; timePaused = true; } else timePaused = false;
  });

  const joyBase = document.createElement('div'); joyBase.id = 'nv-joy-base';
  const joyKnob = document.createElement('div'); joyKnob.id = 'nv-joy-knob'; joyBase.appendChild(joyKnob); document.body.appendChild(joyBase);
  const jumpBtn = document.createElement('button'); jumpBtn.id = 'nv-jump-btn'; jumpBtn.className = 'nv-foot-btn'; jumpBtn.textContent = 'JUMP'; document.body.appendChild(jumpBtn);
  const sprintBtn = document.createElement('button'); sprintBtn.id = 'nv-sprint-btn'; sprintBtn.className = 'nv-foot-btn'; sprintBtn.textContent = 'SPRINT'; document.body.appendChild(sprintBtn);
  const fireBtn = document.createElement('button'); fireBtn.id = 'nv-fire-btn'; fireBtn.textContent = 'FIRE'; document.body.appendChild(fireBtn);
  const reloadBtn = document.createElement('button'); reloadBtn.id = 'nv-reload-btn'; reloadBtn.textContent = 'RELOAD'; document.body.appendChild(reloadBtn);
  const carBtn = document.createElement('button'); carBtn.id = 'nv-car-btn'; carBtn.textContent = 'ENTER'; document.body.appendChild(carBtn);
  const brakeBtn = document.createElement('button'); brakeBtn.id = 'nv-brake-btn'; brakeBtn.textContent = 'BRAKE'; document.body.appendChild(brakeBtn);
  const speedoEl = document.createElement('div'); speedoEl.id = 'nv-speedo'; speedoEl.textContent = '0 KM/H'; document.body.appendChild(speedoEl);

  const minimap = document.createElement('canvas'); minimap.id = 'nv-minimap'; minimap.width = 104; minimap.height = 104; document.body.appendChild(minimap);
  const mctx = minimap.getContext('2d');
  const fullMapOverlay = document.createElement('div'); fullMapOverlay.id = 'nv-fullmap-overlay';
  const fullMapCanvas = document.createElement('canvas'); fullMapCanvas.id = 'nv-fullmap-canvas'; fullMapCanvas.width = 420; fullMapCanvas.height = 420;
  const fullMapLegend = document.createElement('div'); fullMapLegend.id = 'nv-fullmap-legend'; fullMapLegend.textContent = 'BLUE: NVPD  |  RED: Gun Shop  |  YELLOW: Rico  |  PINK: Coupe';
  const fullMapClose = document.createElement('button'); fullMapClose.id = 'nv-fullmap-close'; fullMapClose.textContent = 'CLOSE MAP';
  fullMapOverlay.appendChild(fullMapCanvas); fullMapOverlay.appendChild(fullMapLegend); fullMapOverlay.appendChild(fullMapClose); document.body.appendChild(fullMapOverlay);
  const fctx = fullMapCanvas.getContext('2d');

  function openFullMap() { fullMapOpen = true; fullMapOverlay.classList.add('open'); resetJoystick(); setBrake(false); setSprint(false); firingHeld = false; drawFullMap(); }
  function closeFullMap() { fullMapOpen = false; fullMapOverlay.classList.remove('open'); }
  minimap.addEventListener('click', (e) => { e.stopPropagation(); openFullMap(); });
  minimap.addEventListener('touchend', (e) => { e.preventDefault(); e.stopPropagation(); openFullMap(); }, { passive: false });
  fullMapClose.addEventListener('click', closeFullMap);
  fullMapOverlay.addEventListener('click', (e) => { if (e.target === fullMapOverlay) closeFullMap(); });

  function triggerJump() { if (!activeCar && !dialogueOpen && !shopOpen && playerGrounded) { playerVelY = 9.2; playerGrounded = false; } }
  jumpBtn.addEventListener('touchstart', (e) => { e.preventDefault(); triggerJump(); }, { passive: false }); jumpBtn.addEventListener('mousedown', triggerJump);
  function setSprint(s) { input.sprint = s; sprintBtn.classList.toggle('active', s); }
  sprintBtn.addEventListener('touchstart', (e) => { e.preventDefault(); setSprint(true); }, { passive: false }); sprintBtn.addEventListener('touchend', () => setSprint(false)); sprintBtn.addEventListener('touchcancel', () => setSprint(false)); sprintBtn.addEventListener('mousedown', () => setSprint(true));
  function setBrake(b) { input.brake = b; brakeBtn.classList.toggle('active', b); }
  brakeBtn.addEventListener('touchstart', (e) => { e.preventDefault(); setBrake(true); }, { passive: false }); brakeBtn.addEventListener('touchend', () => setBrake(false)); brakeBtn.addEventListener('touchcancel', () => setBrake(false)); brakeBtn.addEventListener('mousedown', () => setBrake(true));
  fireBtn.addEventListener('touchstart', (e) => { e.preventDefault(); firingHeld = true; fireBtn.classList.add('active'); fireWeapon(); }, { passive: false });
  fireBtn.addEventListener('touchend', () => { firingHeld = false; fireBtn.classList.remove('active'); });
  fireBtn.addEventListener('touchcancel', () => { firingHeld = false; fireBtn.classList.remove('active'); });
  fireBtn.addEventListener('mousedown', () => { firingHeld = true; fireBtn.classList.add('active'); fireWeapon(); });
  reloadBtn.addEventListener('click', (e) => { e.preventDefault(); startReload(); });
  window.addEventListener('mouseup', () => { setBrake(false); setSprint(false); firingHeld = false; fireBtn.classList.remove('active'); });

  let joyTouchId = null; const maxJoyRadius = 40;
  function resetJoystick() { joyTouchId = null; input.moveX = 0; input.moveY = 0; joyKnob.style.transform = 'translate(0px,0px)'; }
  function updateJoystickFromTouch(touch) {
    const rect = joyBase.getBoundingClientRect();
    let dx = touch.clientX - (rect.left + rect.width * 0.5), dy = touch.clientY - (rect.top + rect.height * 0.5);
    const dist = Math.hypot(dx, dy); if (dist > maxJoyRadius) { dx = (dx / dist) * maxJoyRadius; dy = (dy / dist) * maxJoyRadius; }
    joyKnob.style.transform = `translate(${dx}px,${dy}px)`; input.moveX = dx / maxJoyRadius; input.moveY = -dy / maxJoyRadius;
  }
  joyBase.addEventListener('touchstart', (e) => { e.preventDefault(); if (fullMapOpen || dialogueOpen || shopOpen || joyTouchId !== null) return; const t = e.changedTouches[0]; joyTouchId = t.identifier; updateJoystickFromTouch(t); }, { passive: false });
  joyBase.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === joyTouchId) { updateJoystickFromTouch(t); break; } }, { passive: false });
  joyBase.addEventListener('touchend', (e) => { for (const t of e.changedTouches) if (t.identifier === joyTouchId) resetJoystick(); });
  joyBase.addEventListener('touchcancel', resetJoystick);

  let orbitTouchId = null, lastOrbitX = 0, lastOrbitY = 0;
  renderer.domElement.addEventListener('touchstart', (e) => { if (fullMapOpen || dialogueOpen || shopOpen) return; for (const t of e.changedTouches) if (orbitTouchId === null && t.identifier !== joyTouchId) { orbitTouchId = t.identifier; lastOrbitX = t.clientX; lastOrbitY = t.clientY; } }, { passive: true });
  renderer.domElement.addEventListener('touchmove', (e) => { if (fullMapOpen || dialogueOpen || shopOpen) return; for (const t of e.changedTouches) if (t.identifier === orbitTouchId) { camYaw -= (t.clientX - lastOrbitX) * 0.0065; camPitch = Math.max(0.08, Math.min(0.85, camPitch + (t.clientY - lastOrbitY) * 0.004)); lastOrbitX = t.clientX; lastOrbitY = t.clientY; } }, { passive: true });
  renderer.domElement.addEventListener('touchend', (e) => { for (const t of e.changedTouches) if (t.identifier === orbitTouchId) orbitTouchId = null; });

  function findNearestCar() {
    if (!carsReady || !window.NeonViceCars.list) return { car: null, dist: Infinity };
    let best = null, bestDist = Infinity;
    for (const car of window.NeonViceCars.list) { const d = player.position.distanceTo(car.mesh.position); if (d < bestDist) { bestDist = d; best = car; } }
    return { car: best, dist: bestDist };
  }

  function toggleCar() {
    if (exitCooldown > 0 || dialogueOpen || shopOpen) return;
    if (activeCar) {
      const exitPos = window.NeonViceCars.getExitPosition(activeCar, THREE);
      player.position.set(exitPos.x, 0, exitPos.z);
      player.rotation.z = 0;
      resolveCircleCollisions(player.position, 0.55, 1.8);
      player.visible = true; activeCar = null; exitCooldown = 0.45; setBrake(false); resetJoystick();
    } else {
      const { car, dist } = findNearestCar();
      if (car && dist <= enterRadius) {
        activeCar = car; chaseCamYaw = car.mesh.rotation.y;
        player.visible = car.type === 'bike';
        exitCooldown = 0.45; firingHeld = false; resetJoystick();
      }
    }
  }
  carBtn.addEventListener('click', (e) => { e.preventDefault(); toggleCar(); });

  const keys = {};
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'KeyF' || e.code === 'KeyE') {
      if (!activeCar && Math.hypot(player.position.x - gunShop.counterX, player.position.z - gunShop.counterZ) <= 4.5) openShop('gun');
      else if (!activeCar && Math.hypot(player.position.x - policeStation.doorX, player.position.z - policeStation.doorZ) <= 5.5) openShop('pd');
      else if (!activeCar && Math.hypot(player.position.x - npcPos.x, player.position.z - npcPos.z) <= talkRadius && !dialogueOpen) openDialogue();
      else toggleCar();
    }
    if (e.code === 'KeyR') startReload();
    if (e.code === 'KeyM') (fullMapOpen ? closeFullMap() : openFullMap());
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') setSprint(true);
    if (e.code === 'Space') { if (activeCar) setBrake(true); else triggerJump(); }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; if (e.code === 'Space') setBrake(false); if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') setSprint(false); });

  function readCombinedInput() {
    if (fullMapOpen || dialogueOpen || shopOpen) return { moveX: 0, moveY: 0, brake: false, sprint: false };
    let mx = input.moveX, my = input.moveY;
    if (keys['KeyW'] || keys['ArrowUp']) my = 1; if (keys['KeyS'] || keys['ArrowDown']) my = -1;
    if (keys['KeyA'] || keys['ArrowLeft']) mx = -1; if (keys['KeyD'] || keys['ArrowRight']) mx = 1;
    return { moveX: mx, moveY: my, brake: input.brake, sprint: input.sprint };
  }

  function updateBullets(dt) {
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i]; b.life -= dt; b.mesh.position.addScaledVector(b.vel, dt);
      let remove = b.life <= 0;
      if (!remove && resolveCircleCollisions({ x: b.mesh.position.x, y: b.mesh.position.y, z: b.mesh.position.z }, 0.25, 0.5)) remove = true;
      if (!remove && trafficReady) {
        for (const ai of window.NeonViceTraffic.list) {
          if (Math.hypot(b.mesh.position.x - ai.mesh.position.x, b.mesh.position.z - ai.mesh.position.z) < 2.2) {
            ai.speed = Math.max(2, ai.speed * 0.5); heat = Math.min(3, heat + 1); heatDecayTimer = 0; syncHUD(); remove = true; break;
          }
        }
      }
      if (!remove && trafficReady) {
        for (const ped of window.NeonViceTraffic.peds) {
          if (Math.hypot(b.mesh.position.x - ped.mesh.position.x, b.mesh.position.z - ped.mesh.position.z) < 0.9) {
            ped.mesh.position.x += b.vel.x * 0.04; ped.mesh.position.z += b.vel.z * 0.04; heat = Math.min(3, heat + 1); heatDecayTimer = 0; syncHUD(); remove = true; break;
          }
        }
      }
      if (remove) { scene.remove(b.mesh); bullets.splice(i, 1); }
    }
  }

  function updateMission(dt) {
    const target = getCurrentTarget(), mission = getActiveMission();
    if (!target || !mission || !missionActive || storyComplete) { beaconGroup.visible = false; syncHUD(); return; }
    beaconGroup.visible = true; beaconGroup.position.set(target.x, 0, target.z); beaconRing.rotation.z += dt * 1.4;
    missionTimer -= dt;
    if (missionTimer <= 0) { pointIndex = 0; missionTimer = mission.timeLimit; missionActive = false; syncHUD(); openDialogue({ title: `${mission.title} — Failed`, line: 'Clock ran out. Talk to me when ready to retry.' }); return; }
    const pos = activeCar ? activeCar.mesh.position : player.position;
    if (Math.hypot(pos.x - target.x, pos.z - target.z) <= mission.radius) {
      if (pointIndex + 1 < mission.points.length) pointIndex += 1;
      else {
        cash += mission.reward; missionActive = false;
        if (missionIndex + 1 < STORY_MISSIONS.length) { missionIndex += 1; pointIndex = 0; missionTimer = STORY_MISSIONS[missionIndex].timeLimit; syncHUD(); openDialogue({ title: `Paid +$${mission.reward.toLocaleString()}`, line: `Next briefing ready: ${STORY_MISSIONS[missionIndex].title}.` }); }
        else { storyComplete = true; syncHUD(); openDialogue({ title: 'Story Complete', line: `Total earned: $${cash.toLocaleString()}.` }); }
      }
    }
    syncHUD();
  }

  function updateDayNight(dt) {
    if (!timePaused) timeOfDay = (timeOfDay + dt * daySpeedHoursPerSec) % 24;
    const angle = ((timeOfDay - 6) / 24) * Math.PI * 2, radius = 360, sx = Math.cos(angle) * radius, sy = Math.sin(angle) * radius;
    sunLight.position.set(sx, Math.max(-60, sy), 80);
    const anchorX = activeCar ? activeCar.mesh.position.x : player.position.x, anchorZ = activeCar ? activeCar.mesh.position.z : player.position.z;
    sunOrb.position.set(anchorX + sx * 0.9, Math.max(-80, sy * 0.9), anchorZ + 90);
    const daylight = Math.max(0, Math.min(1, (Math.sin(angle) + 0.25) / 0.85));
    const dusk = Math.exp(-Math.pow(Math.sin(angle) / 0.38, 2)) * (1 - daylight * 0.55);
    const night = Math.max(0, 1 - daylight);
    const skyCol = skyNight.clone().lerp(skyDay, daylight).lerp(skyDusk, dusk * 0.65);
    scene.background.copy(skyCol); fog.color.copy(skyCol); fog.density = 0.0014 + night * 0.0018;
    hemiLight.intensity = 0.55 + daylight * 1.15 + dusk * 0.25; sunLight.intensity = 0.25 + daylight * 1.85 + dusk * 0.55;
    sunLight.color.setHex(dusk > 0.35 ? 0xffa06a : 0xfff5e0); sunOrb.material.color.setHex(night > 0.65 ? 0xdbeafe : dusk > 0.35 ? 0xff8c61 : 0xffe680);
    if (carsReady && window.NeonViceCars.setNightFactor) window.NeonViceCars.setNightFactor(night);
    if (trafficReady && window.NeonViceTraffic.setNightFactor) window.NeonViceTraffic.setNightFactor(night);
    if (cityReady && typeof window.NeonViceCity.update === 'function') window.NeonViceCity.update(timeOfDay);
    const hh = String(Math.floor(timeOfDay)).padStart(2, '0'), mm = String(Math.floor((timeOfDay % 1) * 60)).padStart(2, '0');
    clockBtn.textContent = `${hh}:${mm} ${night > 0.62 ? 'NIGHT' : dusk > 0.35 ? 'DUSK' : 'DAY'}${timePaused ? '·LOCK' : ''}`;
  }

  function renderMapScene(ctx, w, h, centerX, centerZ, scale, circular) {
    ctx.clearRect(0, 0, w, h); ctx.save();
    if (circular) { const r = w * 0.5; ctx.beginPath(); ctx.arc(r, r, r - 2, 0, Math.PI * 2); ctx.clip(); }
    ctx.fillStyle = '#0e1324'; ctx.fillRect(0, 0, w, h);
    const toMap = (wx, wz) => [w * 0.5 + (wx - centerX) * scale, h * 0.5 + (wz - centerZ) * scale];
    ctx.fillStyle = '#0a4f78'; const [wx, wz] = toMap(cityWater.x - cityWater.w * 0.5, cityWater.z - cityWater.d * 0.5); ctx.fillRect(wx, wz, cityWater.w * scale, cityWater.d * scale);
    ctx.fillStyle = '#252b3f'; for (const r of cityRoads) { const [rx, rz] = toMap(r.x - r.w * 0.5, r.z - r.d * 0.5); ctx.fillRect(rx, rz, r.w * scale, r.d * scale); }
    ctx.strokeStyle = '#2c334a'; ctx.lineWidth = circular ? 3 : 5;
    for (const loop of cityCurvedRoads) {
      if (!loop.length) continue;
      ctx.beginPath();
      loop.forEach((pt, idx) => { const [mx, mz] = toMap(pt.x, pt.z); if (idx === 0) ctx.moveTo(mx, mz); else ctx.lineTo(mx, mz); });
      ctx.stroke();
    }
    ctx.fillStyle = '#47306b'; for (const c of cityColliders) { if (c.topY <= 2) continue; const [bx, bz] = toMap(c.x - c.halfW, c.z - c.halfD); ctx.fillRect(bx, bz, Math.max(1.5, c.w * scale), Math.max(1.5, c.d * scale)); }
    const [gx, gz] = toMap(gunShop.x, gunShop.z); ctx.fillStyle = '#ff2a4b'; ctx.fillRect(gx - 3.5, gz - 3.5, 7, 7);
    const [pdx, pdz] = toMap(policeStation.x, policeStation.z); ctx.fillStyle = '#38bdf8'; ctx.fillRect(pdx - 4, pdz - 4, 8, 8);
    if (trafficReady) { ctx.fillStyle = '#fb8500'; for (const ai of window.NeonViceTraffic.list) { const [ax, az] = toMap(ai.mesh.position.x, ai.mesh.position.z); ctx.fillRect(ax - 1.6, az - 1.6, 3.2, 3.2); } }
    if (!storyComplete) { const [nx, nz] = toMap(npcPos.x, npcPos.z); ctx.fillStyle = '#ffe680'; ctx.beginPath(); ctx.arc(nx, nz, circular ? 3.8 : 6.5, 0, Math.PI * 2); ctx.fill(); }
    if (carsReady && window.NeonViceCars.list) for (const car of window.NeonViceCars.list) { const [mx, mz] = toMap(car.mesh.position.x, car.mesh.position.z); ctx.fillStyle = car.isPolice ? '#3b82f6' : (car.type === 'boat' ? '#0ea5e9' : (car.type === 'heli' || car.type === 'plane' ? '#a855f7' : (car.id === 'vice_coupe' ? '#ff2a85' : '#ffbe0b'))); ctx.beginPath(); ctx.arc(mx, mz, circular ? 3.4 : 5.5, 0, Math.PI * 2); ctx.fill(); }
    const target = getCurrentTarget(), px = activeCar ? activeCar.mesh.position.x : player.position.x, pz = activeCar ? activeCar.mesh.position.z : player.position.z;
    if (target) {
      const [tx, tz] = toMap(target.x, target.z); ctx.strokeStyle = '#ffbe0b'; ctx.lineWidth = circular ? 2 : 3; ctx.beginPath(); ctx.arc(tx, tz, circular ? 6 : 11, 0, Math.PI * 2); ctx.stroke();
      if (circular) { const ang = Math.atan2(target.z - pz, target.x - px), rad = w * 0.5 - 9; ctx.fillStyle = '#ffbe0b'; ctx.beginPath(); ctx.arc(w * 0.5 + Math.cos(ang) * rad, h * 0.5 + Math.sin(ang) * rad, 3.2, 0, Math.PI * 2); ctx.fill(); }
    }
    const [arrowX, arrowY] = toMap(px, pz), yaw = activeCar ? activeCar.mesh.rotation.y : player.rotation.y;
    ctx.save(); ctx.translate(arrowX, arrowY); ctx.rotate(-yaw + Math.PI); ctx.fillStyle = '#00f5d4'; ctx.beginPath();
    if (circular) { ctx.moveTo(0, -6); ctx.lineTo(4.5, 5); ctx.lineTo(-4.5, 5); } else { ctx.moveTo(0, -9); ctx.lineTo(6.5, 8); ctx.lineTo(-6.5, 8); }
    ctx.closePath(); ctx.fill(); ctx.restore(); ctx.restore();
  }

  function drawMinimap() { renderMapScene(mctx, minimap.width, minimap.height, activeCar ? activeCar.mesh.position.x : player.position.x, activeCar ? activeCar.mesh.position.z : player.position.z, 0.36, true); }
  function drawFullMap() { renderMapScene(fctx, fullMapCanvas.width, fullMapCanvas.height, 0, 0, 0.43, false); }

  window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });

  const clock = new THREE.Clock(); syncHUD();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (exitCooldown > 0) exitCooldown -= dt;
    if (fireCooldown > 0) fireCooldown -= dt;
    if (reloadTimer > 0) { reloadTimer -= dt; if (reloadTimer <= 0) { ammo = maxAmmo; reloadTimer = 0; syncHUD(); } }
    if (firingHeld) fireWeapon();

    npcMarker.position.y = 2.45 + Math.sin(clock.elapsedTime * 3.5) * 0.18; npcMarker.rotation.y += dt * 1.8;
    if (heat > 0) { heatDecayTimer += dt; if (heatDecayTimer > 14) { heat -= 1; heatDecayTimer = 0; syncHUD(); } }

    updateDayNight(dt); updateMission(dt); updateBullets(dt);
    const currentInput = readCombinedInput();

    if (activeCar) {
      talkBtn.classList.remove('visible'); jumpBtn.classList.remove('visible'); sprintBtn.classList.remove('visible');
      fireBtn.classList.remove('visible'); reloadBtn.classList.remove('visible'); crosshair.classList.remove('visible');
      if (carsReady) {
        window.NeonViceCars.update(dt, currentInput, activeCar, (pos, rad) => resolveCircleCollisions(pos, rad, activeCar.height || 2.0));
      }
      if (trafficReady) window.NeonViceTraffic.update(dt, activeCar, resolveCircleCollisions, () => { heat = Math.min(3, heat + 1); heatDecayTimer = 0; syncHUD(); });

      if (activeCar.type === 'bike') {
        player.visible = true;
        player.position.set(activeCar.mesh.position.x, activeCar.mesh.position.y + 0.62, activeCar.mesh.position.z);
        player.rotation.y = activeCar.mesh.rotation.y;
        player.rotation.z = activeCar.roll * 0.7;
      } else {
        player.visible = false;
        player.position.copy(activeCar.mesh.position);
      }

      carBtn.textContent = 'EXIT'; carBtn.classList.add('visible'); brakeBtn.classList.add('visible'); speedoEl.classList.add('visible');

      const absSpeed = Math.abs(activeCar.speed);
      const isAir = activeCar.type === 'heli' || activeCar.type === 'plane';
      speedoEl.textContent = isAir ? `${Math.round(absSpeed * 3.6)} KT · ${Math.round(activeCar.mesh.position.y)}M` : `${Math.round(absSpeed * 3.6)} KM/H`;

      const speedRatio = Math.min(1, absSpeed / Math.max(1, activeCar.maxSpeed || 35));
      const targetFov = baseFov + speedRatio * (isAir ? 13 : 10.5);
      if (Math.abs(camera.fov - targetFov) > 0.05) { camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6); camera.updateProjectionMatrix(); }

      const impact = Math.max(activeCar.lastImpact || 0, (carsReady && window.NeonViceCars.lastImpact) || 0);
      camShake = Math.max(camShake, impact * 0.42);
      camShake = Math.max(0, camShake - dt * 1.9);

      const targetYaw = activeCar.velYaw !== undefined ? activeCar.velYaw : activeCar.mesh.rotation.y;
      let yawDiff = (targetYaw - chaseCamYaw) % (Math.PI * 2);
      if (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      if (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      chaseCamYaw += yawDiff * Math.min(1, dt * 5.2);

      const distBack = (isAir ? 14.5 : 9.6) + speedRatio * 2.4;
      const desiredCam = new THREE.Vector3(
        activeCar.mesh.position.x - Math.sin(chaseCamYaw) * distBack,
        activeCar.mesh.position.y + (isAir ? 5.6 : 4.3) + speedRatio * 0.5,
        activeCar.mesh.position.z - Math.cos(chaseCamYaw) * distBack
      );
      camera.position.lerp(desiredCam, Math.min(1, dt * 8.5));

      if (camShake > 0.01) {
        camera.position.x += (Math.random() - 0.5) * camShake;
        camera.position.y += (Math.random() - 0.5) * camShake * 0.7;
      }
      camera.lookAt(activeCar.mesh.position.x, activeCar.mesh.position.y + (isAir ? 1.8 : 1.25), activeCar.mesh.position.z);
    } else {
      if (carsReady) window.NeonViceCars.update(dt, { moveX: 0, moveY: 0, brake: false }, null, resolveCircleCollisions);
      if (trafficReady) window.NeonViceTraffic.update(dt, null, resolveCircleCollisions, null);
      brakeBtn.classList.remove('visible'); speedoEl.classList.remove('visible');

      if (Math.abs(camera.fov - baseFov) > 0.05) { camera.fov += (baseFov - camera.fov) * Math.min(1, dt * 7); camera.updateProjectionMatrix(); }
      camShake = 0;

      const forwardX = -Math.sin(camYaw), forwardZ = -Math.cos(camYaw), rightX = Math.cos(camYaw), rightZ = -Math.sin(camYaw);
      const moveVecX = forwardX * currentInput.moveY + rightX * currentInput.moveX, moveVecZ = forwardZ * currentInput.moveY + rightZ * currentInput.moveX;
      const mag = Math.hypot(moveVecX, moveVecZ);
      if (mag > 0.05) {
        player.position.x += (moveVecX / Math.max(1, mag)) * (currentInput.sprint ? sprintSpeed : walkSpeed) * dt;
        player.position.z += (moveVecZ / Math.max(1, mag)) * (currentInput.sprint ? sprintSpeed : walkSpeed) * dt;
        resolveCircleCollisions(player.position, 0.55, 1.8);
        if (trafficReady) window.NeonViceTraffic.resolveEntityCollisions(player.position, 0.65, null, null);
        const ndx = player.position.x - npcPos.x, ndz = player.position.z - npcPos.z, nd = Math.hypot(ndx, ndz);
        if (nd < 1.2 && nd > 0.001) { player.position.x += (ndx / nd) * (1.2 - nd); player.position.z += (ndz / nd) * (1.2 - nd); }
        player.rotation.y = Math.atan2(moveVecX, moveVecZ);
      }

      const roofFloor = (cityReady && typeof window.NeonViceCity.getGroundHeight === 'function')
        ? window.NeonViceCity.getGroundHeight(player.position.x, player.position.z, player.position.y)
        : 0;
      if (!playerGrounded || playerVelY !== 0 || player.position.y > roofFloor) {
        playerVelY -= 24 * dt; player.position.y += playerVelY * dt;
        if (player.position.y <= roofFloor) { player.position.y = roofFloor; playerVelY = 0; playerGrounded = true; }
      }
      if (window.NeonVicePlayer && window.NeonVicePlayer.updateAnim) window.NeonVicePlayer.updateAnim(player, dt, mag > 0.05 ? (currentInput.sprint ? 1.0 : 0.6) : 0, !playerGrounded);

      const dCounter = Math.hypot(player.position.x - gunShop.counterX, player.position.z - gunShop.counterZ);
      const dPd = Math.hypot(player.position.x - policeStation.doorX, player.position.z - policeStation.doorZ);
      const dNpc = Math.hypot(player.position.x - npcPos.x, player.position.z - npcPos.z);

      if (dCounter <= 4.5) { talkBtn.textContent = 'BUY WEAPONS'; talkBtn.classList.add('visible'); }
      else if (dPd <= 5.5) { talkBtn.textContent = 'ENTER NVPD'; talkBtn.classList.add('visible'); }
      else if (dNpc <= talkRadius && !storyComplete) { talkBtn.textContent = missionActive ? 'TALK TO RICO' : 'START STORY'; talkBtn.classList.add('visible'); }
      else talkBtn.classList.remove('visible');

      const { car, dist } = findNearestCar();
      if (car && dist <= enterRadius) { carBtn.textContent = `ENTER ${car.name.toUpperCase()}`; carBtn.classList.add('visible'); }
      else carBtn.classList.remove('visible');

      jumpBtn.classList.add('visible'); sprintBtn.classList.add('visible');
      if (equippedSlot > 0) { fireBtn.classList.add('visible'); reloadBtn.classList.add('visible'); crosshair.classList.add('visible'); }
      else { fireBtn.classList.remove('visible'); reloadBtn.classList.remove('visible'); crosshair.classList.remove('visible'); }

      const insideGunShop = Math.abs(player.position.x - gunShop.x) < 10.5 && Math.abs(player.position.z - gunShop.z) < 8.5;
      const activeCamDist = insideGunShop ? 4.4 : camDist;
      const activeCamPitch = insideGunShop ? Math.min(camPitch, 0.22) : camPitch;

      camera.position.lerp(new THREE.Vector3(player.position.x + Math.sin(camYaw) * Math.cos(activeCamPitch) * activeCamDist, player.position.y + Math.sin(activeCamPitch) * activeCamDist + 1.5, player.position.z + Math.cos(camYaw) * Math.cos(activeCamPitch) * activeCamDist), 0.18);
      camera.lookAt(player.position.x, player.position.y + 1.2, player.position.z);
    }

    drawMinimap();
    if (fullMapOpen) drawFullMap();
    renderer.render(scene, camera);
  }
  animate();
})();
