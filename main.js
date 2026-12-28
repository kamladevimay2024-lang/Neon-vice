// main.js - Full replacement for Neon Vice Round 5
// Adds: Dynamic Day/Night cycle, sun/moon arc, fog & sky blending,
//       tappable clock pill (cycle/pause time), keeps all Round 4.1 features.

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
  const fog = new THREE.FogExp2(0x7cc6fe, 0.0055);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(
    65,
    window.innerWidth / window.innerHeight,
    0.1,
    380
  );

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
  sunLight.position.set(45, 70, 35);
  scene.add(sunLight);

  const sunOrb = new THREE.Mesh(
    new THREE.SphereGeometry(6, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xffe680 })
  );
  scene.add(sunOrb);

  // --- Load City ---
  let cityColliders = [];
  let cityBounds = { minX: -145, maxX: 145, minZ: -145, maxZ: 145 };
  if (window.NeonViceCity && typeof window.NeonViceCity.init === 'function') {
    window.NeonViceCity.init(scene, THREE);
    cityColliders = window.NeonViceCity.colliders || [];
    cityBounds = window.NeonViceCity.bounds || cityBounds;
  } else {
    const grid = new THREE.GridHelper(200, 50, 0x00f5d4, 0x2a2f4f);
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

  // --- Load Cars ---
  let carsReady = false;
  if (window.NeonViceCars && typeof window.NeonViceCars.init === 'function') {
    window.NeonViceCars.init(scene, THREE);
    carsReady = true;
    setStatus('Round 5: Dynamic Day/Night active.');
  } else {
    setStatus('WARNING: cars.js not loaded or missing init().');
  }

  // --- State ---
  let activeCar = null;
  let exitCooldown = 0;
  let fullMapOpen = false;
  const enterRadius = 4.8;
  const walkSpeed = 9.0;

  // Day/Night clock (0-24h; starts at bright late-afternoon 15.5)
  let timeOfDay = 15.5;
  let timePaused = false;
  const daySpeedHoursPerSec = 0.32; // ~75s per full 24h cycle

  let camYaw = 0;
  let camPitch = 0.28;
  let camDist = 7.5;

  const input = { moveX: 0, moveY: 0, brake: false };

  // --- UI Styles ---
  const uiStyle = document.createElement('style');
  uiStyle.textContent = `
    #nv-clock-btn {
      position: fixed;
      top: 46px;
      left: 10px;
      z-index: 35;
      padding: 6px 11px;
      border-radius: 8px;
      border: 1px solid rgba(255, 230, 128, 0.7);
      background: rgba(10, 14, 26, 0.72);
      color: #ffe680;
      font: bold 12px monospace;
      cursor: pointer;
      touch-action: manipulation;
    }
    #nv-joy-base {
      position: fixed;
      left: 22px;
      bottom: 26px;
      width: 118px;
      height: 118px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.12);
      border: 2px solid rgba(0, 245, 212, 0.75);
      touch-action: none;
      z-index: 20;
    }
    #nv-joy-knob {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 48px;
      height: 48px;
      margin-left: -24px;
      margin-top: -24px;
      border-radius: 50%;
      background: rgba(0, 245, 212, 0.85);
      box-shadow: 0 0 12px rgba(0, 245, 212, 0.6);
      pointer-events: none;
    }
    #nv-car-btn {
      position: fixed;
      right: 20px;
      bottom: 34px;
      padding: 14px 20px;
      border-radius: 12px;
      border: 2px solid #ff2a85;
      background: rgba(18, 12, 32, 0.88);
      color: #ffffff;
      font: bold 14px sans-serif;
      letter-spacing: 0.5px;
      z-index: 20;
      touch-action: manipulation;
      display: none;
    }
    #nv-car-btn.visible { display: block; }
    #nv-brake-btn {
      position: fixed;
      right: 20px;
      bottom: 92px;
      padding: 12px 18px;
      border-radius: 12px;
      border: 2px solid #ffbe0b;
      background: rgba(30, 18, 10, 0.85);
      color: #ffbe0b;
      font: bold 13px sans-serif;
      z-index: 20;
      touch-action: none;
      display: none;
    }
    #nv-brake-btn.visible { display: block; }
    #nv-brake-btn.active { background: #ffbe0b; color: #120c20; }
    #nv-speedo {
      position: fixed;
      right: 22px;
      bottom: 148px;
      color: #00f5d4;
      font: bold 16px monospace;
      background: rgba(10, 14, 26, 0.78);
      border: 1px solid rgba(0, 245, 212, 0.55);
      padding: 5px 10px;
      border-radius: 8px;
      z-index: 20;
      pointer-events: none;
      display: none;
    }
    #nv-speedo.visible { display: block; }
    #nv-minimap {
      position: fixed;
      top: 12px;
      right: 12px;
      width: 112px;
      height: 112px;
      border-radius: 50%;
      border: 2px solid rgba(0, 245, 212, 0.85);
      background: rgba(11, 14, 26, 0.85);
      z-index: 35;
      cursor: pointer;
      touch-action: manipulation;
      box-shadow: 0 0 12px rgba(0, 245, 212, 0.35);
    }
    #nv-fullmap-overlay {
      position: fixed;
      inset: 0;
      background: rgba(6, 9, 18, 0.92);
      z-index: 60;
      display: none;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      touch-action: none;
    }
    #nv-fullmap-overlay.open { display: flex; }
    #nv-fullmap-canvas {
      width: min(88vw, 420px);
      height: min(72vh, 420px);
      border-radius: 16px;
      border: 2px solid #00f5d4;
      background: #0d1222;
    }
    #nv-fullmap-close {
      padding: 12px 28px;
      border-radius: 12px;
      border: 2px solid #ff2a85;
      background: #181028;
      color: #fff;
      font: bold 15px sans-serif;
      touch-action: manipulation;
    }
    #nv-fullmap-legend {
      color: #cbd5e1;
      font: 12px monospace;
      text-align: center;
    }
  `;
  document.head.appendChild(uiStyle);

  // Clock toggle button (tap to jump Daylight -> Sunset -> Night -> Auto)
  const clockBtn = document.createElement('button');
  clockBtn.id = 'nv-clock-btn';
  clockBtn.textContent = '15:30 DAY';
  document.body.appendChild(clockBtn);

  let cycleMode = 0; // 0: Auto, 1: Lock Day, 2: Lock Dusk, 3: Lock Night
  function cycleClockMode() {
    cycleMode = (cycleMode + 1) % 4;
    if (cycleMode === 1) { timeOfDay = 12.5; timePaused = true; }
    else if (cycleMode === 2) { timeOfDay = 18.4; timePaused = true; }
    else if (cycleMode === 3) { timeOfDay = 0.5; timePaused = true; }
    else { timePaused = false; }
  }
  clockBtn.addEventListener('click', (e) => { e.stopPropagation(); cycleClockMode(); });

  // Joystick
  const joyBase = document.createElement('div');
  joyBase.id = 'nv-joy-base';
  const joyKnob = document.createElement('div');
  joyKnob.id = 'nv-joy-knob';
  joyBase.appendChild(joyKnob);
  document.body.appendChild(joyBase);

  // Enter/Exit Button
  const carBtn = document.createElement('button');
  carBtn.id = 'nv-car-btn';
  carBtn.textContent = 'ENTER';
  document.body.appendChild(carBtn);

  // Brake / Drift Button
  const brakeBtn = document.createElement('button');
  brakeBtn.id = 'nv-brake-btn';
  brakeBtn.textContent = 'BRAKE / DRIFT';
  document.body.appendChild(brakeBtn);

  // Speedometer
  const speedoEl = document.createElement('div');
  speedoEl.id = 'nv-speedo';
  speedoEl.textContent = '0 KM/H';
  document.body.appendChild(speedoEl);

  // Minimap
  const minimap = document.createElement('canvas');
  minimap.id = 'nv-minimap';
  minimap.width = 112;
  minimap.height = 112;
  document.body.appendChild(minimap);
  const mctx = minimap.getContext('2d');

  // Full-Screen Map Overlay
  const fullMapOverlay = document.createElement('div');
  fullMapOverlay.id = 'nv-fullmap-overlay';
  const fullMapCanvas = document.createElement('canvas');
  fullMapCanvas.id = 'nv-fullmap-canvas';
  fullMapCanvas.width = 420;
  fullMapCanvas.height = 420;
  const fullMapLegend = document.createElement('div');
  fullMapLegend.id = 'nv-fullmap-legend';
  fullMapLegend.textContent = 'CYAN: You  |  PINK: Vice Coupe  |  GOLD: Ocean Cruiser';
  const fullMapClose = document.createElement('button');
  fullMapClose.id = 'nv-fullmap-close';
  fullMapClose.textContent = 'CLOSE MAP';
  fullMapOverlay.appendChild(fullMapCanvas);
  fullMapOverlay.appendChild(fullMapLegend);
  fullMapOverlay.appendChild(fullMapClose);
  document.body.appendChild(fullMapOverlay);
  const fctx = fullMapCanvas.getContext('2d');

  function openFullMap() {
    fullMapOpen = true;
    fullMapOverlay.classList.add('open');
    resetJoystick();
    setBrake(false);
    drawFullMap();
  }
  function closeFullMap() {
    fullMapOpen = false;
    fullMapOverlay.classList.remove('open');
  }
  minimap.addEventListener('click', (e) => { e.stopPropagation(); openFullMap(); });
  minimap.addEventListener('touchend', (e) => { e.preventDefault(); e.stopPropagation(); openFullMap(); }, { passive: false });
  fullMapClose.addEventListener('click', closeFullMap);
  fullMapOverlay.addEventListener('click', (e) => { if (e.target === fullMapOverlay) closeFullMap(); });

  function setBrake(state) {
    input.brake = state;
    brakeBtn.classList.toggle('active', state);
  }
  brakeBtn.addEventListener('touchstart', (e) => { e.preventDefault(); setBrake(true); }, { passive: false });
  brakeBtn.addEventListener('touchend', () => setBrake(false));
  brakeBtn.addEventListener('touchcancel', () => setBrake(false));
  brakeBtn.addEventListener('mousedown', () => setBrake(true));
  window.addEventListener('mouseup', () => setBrake(false));

  // Joystick touch handling
  let joyTouchId = null;
  const maxJoyRadius = 42;

  function resetJoystick() {
    joyTouchId = null;
    input.moveX = 0;
    input.moveY = 0;
    joyKnob.style.transform = 'translate(0px, 0px)';
  }

  function updateJoystickFromTouch(touch) {
    const rect = joyBase.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = touch.clientX - cx;
    let dy = touch.clientY - cy;
    const dist = Math.hypot(dx, dy);

    if (dist > maxJoyRadius) {
      dx = (dx / dist) * maxJoyRadius;
      dy = (dy / dist) * maxJoyRadius;
    }

    joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    input.moveX = dx / maxJoyRadius;
    input.moveY = -dy / maxJoyRadius;
  }

  joyBase.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (fullMapOpen || joyTouchId !== null) return;
    const t = e.changedTouches[0];
    joyTouchId = t.identifier;
    updateJoystickFromTouch(t);
  }, { passive: false });

  joyBase.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === joyTouchId) { updateJoystickFromTouch(t); break; }
    }
  }, { passive: false });

  joyBase.addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyTouchId) resetJoystick();
    }
  });
  joyBase.addEventListener('touchcancel', resetJoystick);

  // Swipe to orbit camera
  let orbitTouchId = null;
  let lastOrbitX = 0;
  let lastOrbitY = 0;

  renderer.domElement.addEventListener('touchstart', (e) => {
    if (fullMapOpen) return;
    for (const t of e.changedTouches) {
      if (orbitTouchId === null && t.identifier !== joyTouchId) {
        orbitTouchId = t.identifier;
        lastOrbitX = t.clientX;
        lastOrbitY = t.clientY;
      }
    }
  }, { passive: true });

  renderer.domElement.addEventListener('touchmove', (e) => {
    if (fullMapOpen) return;
    for (const t of e.changedTouches) {
      if (t.identifier === orbitTouchId) {
        const dx = t.clientX - lastOrbitX;
        const dy = t.clientY - lastOrbitY;
        lastOrbitX = t.clientX;
        lastOrbitY = t.clientY;
        camYaw -= dx * 0.0065;
        camPitch = Math.max(0.08, Math.min(0.85, camPitch + dy * 0.004));
      }
    }
  }, { passive: true });

  renderer.domElement.addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === orbitTouchId) orbitTouchId = null;
    }
  });

  function findNearestCar() {
    if (!carsReady || !window.NeonViceCars.list) return { car: null, dist: Infinity };
    let best = null;
    let bestDist = Infinity;
    for (const car of window.NeonViceCars.list) {
      const d = player.position.distanceTo(car.mesh.position);
      if (d < bestDist) { bestDist = d; best = car; }
    }
    return { car: best, dist: bestDist };
  }

  function toggleCar() {
    if (exitCooldown > 0) return;

    if (activeCar) {
      const exitPos = window.NeonViceCars.getExitPosition(activeCar, THREE);
      player.position.set(exitPos.x, 0, exitPos.z);
      resolveCircleCollisions(player.position, 0.55);
      player.visible = true;
      activeCar = null;
      exitCooldown = 0.45;
      setBrake(false);
      resetJoystick();
      setStatus('Exited vehicle.');
    } else {
      const { car, dist } = findNearestCar();
      if (car && dist <= enterRadius) {
        activeCar = car;
        player.visible = false;
        exitCooldown = 0.45;
        resetJoystick();
        setStatus(`Driving ${car.name} — joystick to steer, Brake to drift.`);
      }
    }
  }

  carBtn.addEventListener('click', (e) => { e.preventDefault(); toggleCar(); });

  const keys = {};
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'KeyF' || e.code === 'KeyE') toggleCar();
    if (e.code === 'KeyM') (fullMapOpen ? closeFullMap() : openFullMap());
    if (e.code === 'KeyT') cycleClockMode();
    if (e.code === 'Space') setBrake(true);
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    if (e.code === 'Space') setBrake(false);
  });

  function readCombinedInput() {
    if (fullMapOpen) return { moveX: 0, moveY: 0, brake: false };
    let mx = input.moveX;
    let my = input.moveY;
    if (keys['KeyW'] || keys['ArrowUp']) my = 1;
    if (keys['KeyS'] || keys['ArrowDown']) my = -1;
    if (keys['KeyA'] || keys['ArrowLeft']) mx = -1;
    if (keys['KeyD'] || keys['ArrowRight']) mx = 1;
    return { moveX: mx, moveY: my, brake: input.brake };
  }

  function updateDayNight(dt) {
    if (!timePaused) {
      timeOfDay = (timeOfDay + dt * daySpeedHoursPerSec) % 24;
    }

    // Sun angle around sky
    const angle = ((timeOfDay - 6) / 24) * Math.PI * 2;
    const radius = 145;
    const sx = Math.cos(angle) * radius;
    const sy = Math.sin(angle) * radius;
    sunLight.position.set(sx, Math.max(-40, sy), 40);

    const anchorX = activeCar ? activeCar.mesh.position.x : player.position.x;
    const anchorZ = activeCar ? activeCar.mesh.position.z : player.position.z;
    sunOrb.position.set(anchorX + sx * 0.85, Math.max(-35, sy * 0.85), anchorZ + 35);

    // Day (0..1), Dusk (bell around 6 & 18), Night (0..1)
    const daylight = Math.max(0, Math.min(1, (Math.sin(angle) + 0.25) / 0.85));
    const dusk = Math.exp(-Math.pow((Math.sin(angle)) / 0.38, 2)) * (1 - daylight * 0.55);
    const night = Math.max(0, 1 - daylight);

    const skyCol = skyNight.clone().lerp(skyDay, daylight).lerp(skyDusk, dusk * 0.65);
    scene.background.copy(skyCol);
    fog.color.copy(skyCol);
    fog.density = 0.0045 + night * 0.0045;

    hemiLight.intensity = 0.55 + daylight * 1.15 + dusk * 0.25;
    sunLight.intensity = 0.25 + daylight * 1.85 + dusk * 0.55;
    sunLight.color.setHex(dusk > 0.35 ? 0xffa06a : 0xfff5e0);
    sunOrb.material.color.setHex(night > 0.65 ? 0xdbeafe : dusk > 0.35 ? 0xff8c61 : 0xffe680);

    if (carsReady && typeof window.NeonViceCars.setNightFactor === 'function') {
      window.NeonViceCars.setNightFactor(night);
    }

    const hh = String(Math.floor(timeOfDay)).padStart(2, '0');
    const mm = String(Math.floor((timeOfDay % 1) * 60)).padStart(2, '0');
    const phase = night > 0.62 ? 'NIGHT' : dusk > 0.35 ? 'DUSK' : 'DAY';
    const modeTag = timePaused ? ' [LOCK]' : '';
    clockBtn.textContent = `${hh}:${mm} ${phase}${modeTag}`;
  }

  function renderMapScene(ctx, w, h, centerX, centerZ, scale, circular) {
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    if (circular) {
      const r = w * 0.5;
      ctx.beginPath();
      ctx.arc(r, r, r - 2, 0, Math.PI * 2);
      ctx.clip();
    }
    ctx.fillStyle = '#0e1324';
    ctx.fillRect(0, 0, w, h);

    function toMap(wx, wz) {
      return [w * 0.5 + (wx - centerX) * scale, h * 0.5 + (wz - centerZ) * scale];
    }

    ctx.fillStyle = '#252b3f';
    const [rx, rz] = toMap(-7, -120);
    ctx.fillRect(rx, rz, 14 * scale, 240 * scale);
    const [cxr, czr] = toMap(-120, 34);
    ctx.fillRect(cxr, czr, 240 * scale, 12 * scale);

    ctx.fillStyle = '#0a4f78';
    const [wx, wz] = toMap(13, -10);
    ctx.fillRect(wx, wz, 46 * scale, 52 * scale);

    ctx.fillStyle = '#47306b';
    for (const c of cityColliders) {
      const [bx, bz] = toMap(c.x - c.halfW, c.z - c.halfD);
      ctx.fillRect(bx, bz, c.w * scale, c.d * scale);
    }

    if (carsReady && window.NeonViceCars.list) {
      for (const car of window.NeonViceCars.list) {
        const [mx, mz] = toMap(car.mesh.position.x, car.mesh.position.z);
        ctx.fillStyle = car.id === 'vice_coupe' ? '#ff2a85' : '#ffbe0b';
        ctx.beginPath();
        ctx.arc(mx, mz, circular ? 3.8 : 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const px = activeCar ? activeCar.mesh.position.x : player.position.x;
    const pz = activeCar ? activeCar.mesh.position.z : player.position.z;
    const [arrowX, arrowY] = toMap(px, pz);
    const yaw = activeCar ? activeCar.mesh.rotation.y : player.rotation.y;

    ctx.save();
    ctx.translate(arrowX, arrowY);
    ctx.rotate(-yaw + Math.PI);
    ctx.fillStyle = '#00f5d4';
    ctx.beginPath();
    if (circular) {
      ctx.moveTo(0, -6); ctx.lineTo(4.5, 5); ctx.lineTo(-4.5, 5);
    } else {
      ctx.moveTo(0, -10); ctx.lineTo(7, 9); ctx.lineTo(-7, 9);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  function drawMinimap() {
    const cx = activeCar ? activeCar.mesh.position.x : player.position.x;
    const cz = activeCar ? activeCar.mesh.position.z : player.position.z;
    renderMapScene(mctx, minimap.width, minimap.height, cx, cz, 0.85, true);
  }

  function drawFullMap() {
    renderMapScene(fctx, fullMapCanvas.width, fullMapCanvas.height, 0, 15, 1.55, false);
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);

    if (exitCooldown > 0) exitCooldown -= dt;
    updateDayNight(dt);

    const currentInput = readCombinedInput();

    if (activeCar) {
      if (carsReady) {
        window.NeonViceCars.update(dt, currentInput, activeCar, resolveCircleCollisions);
      }
      player.position.copy(activeCar.mesh.position);

      carBtn.textContent = 'EXIT';
      carBtn.classList.add('visible');
      brakeBtn.classList.add('visible');
      speedoEl.classList.add('visible');
      speedoEl.textContent = `${Math.round(Math.abs(activeCar.speed) * 3.6)} KM/H`;

      const carYaw = activeCar.mesh.rotation.y;
      const chaseDist = 9.5;
      const chaseHeight = 4.2;
      const targetX = activeCar.mesh.position.x - Math.sin(carYaw) * chaseDist;
      const targetZ = activeCar.mesh.position.z - Math.cos(carYaw) * chaseDist;
      const targetY = activeCar.mesh.position.y + chaseHeight;

      camera.position.lerp(new THREE.Vector3(targetX, targetY, targetZ), 0.12);
      camera.lookAt(
        activeCar.mesh.position.x,
        activeCar.mesh.position.y + 1.2,
        activeCar.mesh.position.z
      );
    } else {
      if (carsReady) {
        window.NeonViceCars.update(dt, { moveX: 0, moveY: 0, brake: false }, null, resolveCircleCollisions);
      }
      brakeBtn.classList.remove('visible');
      speedoEl.classList.remove('visible');

      const forwardX = -Math.sin(camYaw);
      const forwardZ = -Math.cos(camYaw);
      const rightX = Math.cos(camYaw);
      const rightZ = -Math.sin(camYaw);

      const moveVecX = forwardX * currentInput.moveY + rightX * currentInput.moveX;
      const moveVecZ = forwardZ * currentInput.moveY + rightZ * currentInput.moveX;
      const mag = Math.hypot(moveVecX, moveVecZ);

      if (mag > 0.05) {
        const nx = moveVecX / Math.max(1, mag);
        const nz = moveVecZ / Math.max(1, mag);
        player.position.x += nx * walkSpeed * dt;
        player.position.z += nz * walkSpeed * dt;
        resolveCircleCollisions(player.position, 0.55);
        player.rotation.y = Math.atan2(nx, nz);
      }

      const { car, dist } = findNearestCar();
      if (car && dist <= enterRadius) {
        carBtn.textContent = `ENTER ${car.name.toUpperCase()}`;
        carBtn.classList.add('visible');
      } else {
        carBtn.classList.remove('visible');
      }

      const camX = player.position.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist;
      const camY = player.position.y + Math.sin(camPitch) * camDist + 1.6;
      const camZ = player.position.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist;

      camera.position.lerp(new THREE.Vector3(camX, camY, camZ), 0.18);
      camera.lookAt(player.position.x, player.position.y + 1.2, player.position.z);
    }

    drawMinimap();
    if (fullMapOpen) drawFullMap();
    renderer.render(scene, camera);
  }

  animate();
})();
