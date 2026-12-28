// main.js - Full replacement for Neon Vice Round 3
// Features: Swipe-to-orbit camera, single virtual joystick for walk + drive,
//           clean Enter/Exit toggle with 0.45s cooldown, cars.js status check.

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
  scene.background = new THREE.Color(0x0b0e1a);
  scene.fog = new THREE.FogExp2(0x0b0e1a, 0.012);

  const camera = new THREE.PerspectiveCamera(
    65,
    window.innerWidth / window.innerHeight,
    0.1,
    300
  );

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.touchAction = 'none';
  document.body.appendChild(renderer.domElement);

  // --- Lighting ---
  const hemiLight = new THREE.HemisphereLight(0x88b0ff, 0x221133, 1.0);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfff0dd, 1.2);
  dirLight.position.set(20, 40, 20);
  scene.add(dirLight);

  // --- Load City & Player (if present from Steps 1-2) ---
  if (window.NeonViceCity && typeof window.NeonViceCity.init === 'function') {
    window.NeonViceCity.init(scene, THREE);
  } else {
    // Minimal fallback ground grid if city.js isn't attached
    const grid = new THREE.GridHelper(200, 50, 0x00f5d4, 0x2a2f4f);
    scene.add(grid);
  }

  let player;
  if (window.NeonVicePlayer && typeof window.NeonVicePlayer.init === 'function') {
    player = window.NeonVicePlayer.init(scene, THREE);
  } else {
    // Minimal fallback player capsule/box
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
    setStatus('Loaded: Vice Coupe ahead. Walk close & tap Enter.');
  } else {
    setStatus('WARNING: cars.js not loaded or missing init().');
  }

  // --- State ---
  let activeCar = null;
  let exitCooldown = 0; // seconds before Enter/Exit can trigger again
  const enterRadius = 4.8;
  const walkSpeed = 9.0;

  // Camera orbit state
  let camYaw = 0;
  let camPitch = 0.28;
  let camDist = 7.5;

  // Input state (shared joystick for walk + drive)
  const input = {
    moveX: 0, // -1 (left) to +1 (right)
    moveY: 0  // -1 (down/reverse) to +1 (up/forward)
  };

  // --- UI: Single Virtual Joystick + Enter/Exit Button ---
  const uiStyle = document.createElement('style');
  uiStyle.textContent = `
    #nv-joy-base {
      position: fixed;
      left: 22px;
      bottom: 26px;
      width: 118px;
      height: 118px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.08);
      border: 2px solid rgba(0, 245, 212, 0.55);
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
      background: rgba(0, 245, 212, 0.72);
      box-shadow: 0 0 12px rgba(0, 245, 212, 0.6);
      pointer-events: none;
    }
    #nv-car-btn {
      position: fixed;
      right: 22px;
      bottom: 34px;
      padding: 14px 22px;
      border-radius: 12px;
      border: 2px solid #ff2a85;
      background: rgba(18, 12, 32, 0.85);
      color: #ffffff;
      font: bold 15px sans-serif;
      letter-spacing: 0.5px;
      z-index: 20;
      touch-action: manipulation;
      display: none;
    }
    #nv-car-btn.visible {
      display: block;
    }
  `;
  document.head.appendChild(uiStyle);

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
    input.moveY = -dy / maxJoyRadius; // up on screen = +1 forward
  }

  joyBase.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (joyTouchId !== null) return;
    const t = e.changedTouches[0];
    joyTouchId = t.identifier;
    updateJoystickFromTouch(t);
  }, { passive: false });

  joyBase.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === joyTouchId) {
        updateJoystickFromTouch(t);
        break;
      }
    }
  }, { passive: false });

  joyBase.addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyTouchId) resetJoystick();
    }
  });
  joyBase.addEventListener('touchcancel', resetJoystick);

  // Right-side screen swipe to orbit camera
  let orbitTouchId = null;
  let lastOrbitX = 0;
  let lastOrbitY = 0;

  renderer.domElement.addEventListener('touchstart', (e) => {
    for (const t of e.changedTouches) {
      if (orbitTouchId === null && t.identifier !== joyTouchId) {
        orbitTouchId = t.identifier;
        lastOrbitX = t.clientX;
        lastOrbitY = t.clientY;
      }
    }
  }, { passive: true });

  renderer.domElement.addEventListener('touchmove', (e) => {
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

  // --- Helper: Find nearest car ---
  function findNearestCar() {
    if (!carsReady || !window.NeonViceCars.list) return { car: null, dist: Infinity };
    let best = null;
    let bestDist = Infinity;
    for (const car of window.NeonViceCars.list) {
      const d = player.position.distanceTo(car.mesh.position);
      if (d < bestDist) {
        bestDist = d;
        best = car;
      }
    }
    return { car: best, dist: bestDist };
  }

  // --- Enter / Exit Toggle ---
  function toggleCar() {
    if (exitCooldown > 0) return;

    if (activeCar) {
      // Exit car
      const exitPos = window.NeonViceCars.getExitPosition(activeCar, THREE);
      player.position.set(exitPos.x, 0.85, exitPos.z);
      player.visible = true;
      activeCar = null;
      exitCooldown = 0.45;
      resetJoystick();
      setStatus('Exited vehicle.');
    } else {
      const { car, dist } = findNearestCar();
      if (car && dist <= enterRadius) {
        activeCar = car;
        player.visible = false;
        exitCooldown = 0.45;
        resetJoystick();
        setStatus(`Driving ${car.name} — use joystick to drive.`);
      }
    }
  }

  carBtn.addEventListener('click', (e) => {
    e.preventDefault();
    toggleCar();
  });

  // Optional desktop keyboard fallback for quick testing
  const keys = {};
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'KeyF' || e.code === 'KeyE') toggleCar();
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  function readCombinedInput() {
    let mx = input.moveX;
    let my = input.moveY;
    if (keys['KeyW'] || keys['ArrowUp']) my = 1;
    if (keys['KeyS'] || keys['ArrowDown']) my = -1;
    if (keys['KeyA'] || keys['ArrowLeft']) mx = -1;
    if (keys['KeyD'] || keys['ArrowRight']) mx = 1;
    return { moveX: mx, moveY: my };
  }

  // --- Resize Handler ---
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // --- Main Loop ---
  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);

    if (exitCooldown > 0) exitCooldown -= dt;

    const currentInput = readCombinedInput();

    if (activeCar) {
      // Driving mode: same joystick drives the car
      if (carsReady) {
        window.NeonViceCars.update(dt, currentInput, activeCar);
      }

      // Keep hidden player synced to car position
      player.position.copy(activeCar.mesh.position);

      // Show Exit button
      carBtn.textContent = 'EXIT';
      carBtn.classList.add('visible');

      // Chase camera behind the car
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
      // Walking mode
      if (carsReady) {
        window.NeonViceCars.update(dt, { moveX: 0, moveY: 0 }, null);
      }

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
        player.rotation.y = Math.atan2(nx, nz);
      }

      // Show Enter button only when close to a car
      const { car, dist } = findNearestCar();
      if (car && dist <= enterRadius) {
        carBtn.textContent = `ENTER ${car.name.toUpperCase()}`;
        carBtn.classList.add('visible');
      } else {
        carBtn.classList.remove('visible');
      }

      // Orbit camera around player
      const camX = player.position.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist;
      const camY = player.position.y + Math.sin(camPitch) * camDist + 1.4;
      const camZ = player.position.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist;

      camera.position.lerp(new THREE.Vector3(camX, camY, camZ), 0.18);
      camera.lookAt(player.position.x, player.position.y + 1.0, player.position.z);
    }

    renderer.render(scene, camera);
  }

  animate();
})();
