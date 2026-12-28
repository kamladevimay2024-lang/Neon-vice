(function () {
  const wrap = document.getElementById('game-wrap');
  const hud = document.getElementById('hud');
  const overlay = document.getElementById('start-overlay');
  const playBtn = document.getElementById('play-btn');
  const statusEl = document.getElementById('status');

  const joyZone = document.getElementById('joy-zone');
  const joyKnob = document.getElementById('joy-knob');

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

  // Swipe-to-orbit camera on the rest of the screen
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

    let ix = joy.dx;
    let iz = joy.dy;
    if (keys['KeyA'] || keys['ArrowLeft']) ix -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) ix += 1;
    if (keys['KeyW'] || keys['ArrowUp']) iz -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) iz += 1;

    const moved = player.update(dt, ix, iz, camOrbit.yaw);
    if (moved) {
      statusEl.textContent = `Moving (${player.mesh.position.x.toFixed(1)}, ${player.mesh.position.z.toFixed(1)})`;
    } else {
      statusEl.textContent = 'Swipe screen to orbit • Joystick to walk';
    }

    const horizDist = Math.cos(camOrbit.pitch) * camOrbit.dist;
    const vertDist = Math.sin(camOrbit.pitch) * camOrbit.dist;
    const targetCamX = player.mesh.position.x + Math.sin(camOrbit.yaw) * horizDist;
    const targetCamZ = player.mesh.position.z + Math.cos(camOrbit.yaw) * horizDist;
    const targetCamY = player.mesh.position.y + vertDist;

    camera.position.lerp(new THREE.Vector3(targetCamX, targetCamY, targetCamZ), 0.14);
    camera.lookAt(player.mesh.position.x, 1.5, player.mesh.position.z);

    renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);
})();
