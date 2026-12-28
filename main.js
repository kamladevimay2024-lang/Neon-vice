(function () {
  const wrap = document.getElementById('game-wrap');
  const hud = document.getElementById('hud');
  const overlay = document.getElementById('start-overlay');
  const playBtn = document.getElementById('play-btn');
  const statusEl = document.getElementById('status');

  const joyZone = document.getElementById('joy-zone');
  const joyKnob = document.getElementById('joy-knob');

  const carBtn = document.getElementById('car-btn');
  const driveControls = document.getElementById('drive-controls');
  const driveState = { gas: false, brake: false, left: false, right: false };

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x23163b);
  scene.fog = new THREE.FogExp2(0x23163b, 0.0085);

  const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    400
  );

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  wrap.appendChild(renderer.domElement);

  window.createCity(scene);
  const player = window.createPlayer(scene);
  const cars = window.createCars(scene);

  const joy = { active: false, id: null, dx: 0, dy: 0 };
  const maxR = 42;

  function setKnob(x, y) {
    joyKnob.style.transform = `translate(${x}px, ${y}px)`;
  }

  joyZone.addEventListener('touchstart', (e) => {
    const t = e.changedTouches[0];
    joy.active = true;
    joy.id = t.identifier;
    updateJoy(t);
  }, { passive: true });

  joyZone.addEventListener('touchmove', (e) => {
    if (!joy.active) return;
    for (const t of e.changedTouches) {
      if (t.identifier === joy.id) {
        updateJoy(t);
        break;
      }
    }
  }, { passive: true });

  function endJoy(e) {
    for (const t of e.changedTouches) {
      if (t.identifier === joy.id) {
        joy.active = false;
        joy.id = null;
        joy.dx = 0;
        joy.dy = 0;
        setKnob(0, 0);
      }
    }
  }
  joyZone.addEventListener('touchend', endJoy, { passive: true });
  joyZone.addEventListener('touchcancel', endJoy, { passive: true });

  function updateJoy(touch) {
    const rect = joyZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let ox = touch.clientX - cx;
    let oy = touch.clientY - cy;
    const dist = Math.hypot(ox, oy);
    if (dist > maxR) {
      ox = (ox / dist) * maxR;
      oy = (oy / dist) * maxR;
    }
    setKnob(ox, oy);
    joy.dx = ox / maxR;
    joy.dy = oy / maxR;
  }

  function bindHold(el, key) {
    const on = () => { driveState[key] = true; };
    const off = () => { driveState[key] = false; };
    el.addEventListener('touchstart', on, { passive: true });
    el.addEventListener('touchend', off, { passive: true });
    el.addEventListener('touchcancel', off, { passive: true });
    el.addEventListener('mousedown', on);
    window.addEventListener('mouseup', off);
  }

  bindHold(document.getElementById('btn-gas'), 'gas');
  bindHold(document.getElementById('btn-brake'), 'brake');
  bindHold(document.getElementById('btn-left'), 'left');
  bindHold(document.getElementById('btn-right'), 'right');

  function toggleCar() {
    if (cars.activeCar) {
      const car = cars.activeCar;
      cars.activeCar = null;
      player.mesh.visible = true;
      player.mesh.position.set(
        car.mesh.position.x + Math.cos(car.mesh.rotation.y) * 2.6,
        0,
        car.mesh.position.z - Math.sin(car.mesh.rotation.y) * 2.6
      );
      driveControls.classList.add('hidden');
      carBtn.textContent = 'ENTER CAR';
    } else {
      const near = cars.findNearby(player.mesh.position);
      if (!near) return;
      cars.activeCar = near;
      player.mesh.visible = false;
      driveControls.classList.remove('hidden');
      carBtn.textContent = 'EXIT CAR';
    }
  }

  carBtn.addEventListener('click', toggleCar);
  carBtn.addEventListener('touchend', toggleCar, { passive: true });

  const camOrbit = {
    yaw: 0,
    pitch: 0.48,
    dist: 13,
    active: false,
    id: null,
    lastX: 0,
    lastY: 0
  };

  wrap.addEventListener('touchstart', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joy.id) continue;
      if (t.clientX < window.innerWidth * 0.42 && t.clientY > window.innerHeight * 0.45) continue;
      camOrbit.active = true;
      camOrbit.id = t.identifier;
      camOrbit.lastX = t.clientX;
      camOrbit.lastY = t.clientY;
      break;
    }
  }, { passive: true });

  wrap.addEventListener('touchmove', (e) => {
    if (!camOrbit.active) return;
    for (const t of e.changedTouches) {
      if (t.identifier === camOrbit.id) {
        const dx = t.clientX - camOrbit.lastX;
        const dy = t.clientY - camOrbit.lastY;
        camOrbit.lastX = t.clientX;
        camOrbit.lastY = t.clientY;
        camOrbit.yaw -= dx * 0.007;
        camOrbit.pitch = Math.max(0.18, Math.min(1.15, camOrbit.pitch + dy * 0.006));
        break;
      }
    }
  }, { passive: true });

  function endOrbit(e) {
    for (const t of e.changedTouches) {
      if (t.identifier === camOrbit.id) {
        camOrbit.active = false;
        camOrbit.id = null;
      }
    }
  }
  wrap.addEventListener('touchend', endOrbit, { passive: true });
  wrap.addEventListener('touchcancel', endOrbit, { passive: true });

  let started = false;
  function startGame() {
    if (started) return;
    started = true;
    overlay.classList.add('hidden');
    hud.classList.remove('hidden');
    try {
      if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
      if (screen.orientation && screen.orientation.lock) {
        screen.orientation.lock('landscape').catch(() => {});
      }
    } catch (_) {}
  }

  playBtn.addEventListener('click', startGame);
  playBtn.addEventListener('touchend', startGame, { passive: true });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const keys = {};
  window.addEventListener('keydown', (e) => { keys[e.code] = true; });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  let lastTime = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    const ix = joy.dx + ((keys['KeyA'] || keys['ArrowLeft']) ? -1 : 0) + ((keys['KeyD'] || keys['ArrowRight']) ? 1 : 0);
    const iz = joy.dy + ((keys['KeyW'] || keys['ArrowUp']) ? -1 : 0) + ((keys['KeyS'] || keys['ArrowDown']) ? 1 : 0);

    let focusPos = player.mesh.position;

    if (cars.activeCar) {
      const throttle =
        (driveState.gas || keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) -
        (driveState.brake || keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);
      const turnInput =
        (driveState.right || keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) -
        (driveState.left || keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);

      cars.update(dt, throttle, turnInput);
      focusPos = cars.activeCar.mesh.position;
      statusEl.textContent = `Driving ${cars.activeCar.name} (${Math.round(cars.activeCar.speed * 3)} km/h)`;
    } else {
      const moved = player.update(dt, ix, iz, camOrbit.yaw);
      const near = cars.findNearby(player.mesh.position);
      carBtn.classList.toggle('hidden', !near);
      if (near) carBtn.textContent = `ENTER ${near.name.toUpperCase()}`;
      statusEl.textContent = moved
        ? `Walking (${player.mesh.position.x.toFixed(1)}, ${player.mesh.position.z.toFixed(1)})`
        : 'Swipe screen to orbit • Joystick to walk';
    }

    const horizDist = Math.cos(camOrbit.pitch) * camOrbit.dist;
    const vertDist = Math.sin(camOrbit.pitch) * camOrbit.dist;
    const targetCamX = focusPos.x + Math.sin(camOrbit.yaw) * horizDist;
    const targetCamZ = focusPos.z + Math.cos(camOrbit.yaw) * horizDist;
    const targetCamY = focusPos.y + vertDist;

    camera.position.lerp(new THREE.Vector3(targetCamX, targetCamY, targetCamZ), 0.14);
    camera.lookAt(focusPos.x, 1.5, focusPos.z);

    renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);
})();
