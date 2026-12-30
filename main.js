// main.js — Full ES-Module Entry for Neon Vice (with startup diagnostics)
import { buildCity, CITY_LAYOUT } from './city.js';

const setStatus = (msg, isErr = false) => {
  if (typeof window.__NV_STATUS__ === 'function') {
    window.__NV_STATUS__(msg, isErr);
    return;
  }
  const el = document.getElementById('status');
  if (el) {
    el.style.color = isErr ? '#ff4d6d' : '#00f5d4';
    el.textContent = msg;
  }
};

setStatus('main.js module evaluated');

function hideStatusAfterBoot() {
  const el = document.getElementById('status');
  if (!el) return;
  setTimeout(() => {
    if (!el.textContent.startsWith('ERR:') && !el.textContent.startsWith('PROMISE ERR:')) {
      el.style.display = 'none';
    }
  }, 1500);
}

try {
  if (typeof THREE === 'undefined') {
    throw new Error('THREE is undefined');
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x090d1a);
  scene.fog = new THREE.FogExp2(0x090d1a, 0.004);

  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.3, 450);
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = false;
  document.body.appendChild(renderer.domElement);

  const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e1b4b, 0.9);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfff1d6, 1.35);
  dirLight.position.set(85, 120, 60);
  scene.add(dirLight);

  setStatus('Building city...');
  const city = buildCity(scene);
  window.NeonViceCity = city;

  const spawnLot = CITY_LAYOUT.landmarks.spawnParking;
  const startX = spawnLot.x;
  const startZ = spawnLot.z + 8;
  const startY = city.getGroundY(startX, startZ);

  const playerMesh = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 1.65, 0.65),
    new THREE.MeshStandardMaterial({ color: 0x00f5d4, roughness: 0.4 })
  );
  body.position.y = 0.825;
  playerMesh.add(body);
  playerMesh.position.set(startX, startY, startZ);
  scene.add(playerMesh);

  let carsList = [];
  if (window.NeonViceCars && typeof window.NeonViceCars.init === 'function') {
    setStatus('Init cars.js...');
    carsList = window.NeonViceCars.init(scene, THREE) || [];
    for (const spot of spawnLot.spots || []) {
      const match = carsList.find((c) =>
        spot.name.toLowerCase().includes('ocean') ? c.id === 'ocean_cruiser' : c.id === 'vice_coupe'
      );
      if (match) {
        match.mesh.position.set(spot.x, city.getGroundY(spot.x, spot.z), spot.z);
        match.mesh.rotation.y = spot.heading;
        match.velYaw = spot.heading;
      }
    }
  }

  if (window.NeonViceTraffic && typeof window.NeonViceTraffic.init === 'function') {
    setStatus('Init traffic.js...');
    window.NeonViceTraffic.init(scene, THREE, city);
  }

  const keys = {};
  let yaw = 0;
  let pitch = 0.35;
  let activeCar = null;
  let lastPointerX = null;
  let lastPointerY = null;

  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'KeyF') {
      if (activeCar) {
        const exitPos = window.NeonViceCars?.getExitPosition
          ? window.NeonViceCars.getExitPosition(activeCar, THREE)
          : playerMesh.position.clone().add(new THREE.Vector3(2.5, 0, 0));
        playerMesh.position.copy(exitPos);
        playerMesh.visible = true;
        activeCar = null;
      } else {
        const near = carsList.find((c) => c.mesh.position.distanceTo(playerMesh.position) < 6.0);
        if (near) {
          activeCar = near;
          playerMesh.visible = false;
        }
      }
    }
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  renderer.domElement.addEventListener('pointerdown', (e) => {
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
  });
  window.addEventListener('pointermove', (e) => {
    if (lastPointerX === null) return;
    const dx = e.clientX - lastPointerX;
    const dy = e.clientY - lastPointerY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    yaw -= dx * 0.006;
    pitch = Math.max(0.08, Math.min(1.15, pitch + dy * 0.005));
  });
  window.addEventListener('pointerup', () => {
    lastPointerX = null;
    lastPointerY = null;
  });

  const collisionResolver = (pos, radius = 1.5) => {
    const hit = city.checkCollision(pos.x, pos.y + 0.8, pos.z, radius);
    if (!hit) return false;
    const cx = (hit.minX + hit.maxX) * 0.5;
    const cz = (hit.minZ + hit.maxZ) * 0.5;
    const dx = pos.x - cx;
    const dz = pos.z - cz;
    const len = Math.hypot(dx, dz) || 1;
    pos.x = cx + (dx / len) * ((hit.maxX - hit.minX) * 0.5 + radius + 0.15);
    pos.z = cz + (dz / len) * ((hit.maxZ - hit.minZ) * 0.5 + radius + 0.15);
    return true;
  };

  let lastMs = performance.now();
  let booted = false;

  function animate(nowMs = performance.now()) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (nowMs - lastMs) / 1000 || 0.016);
    lastMs = nowMs;

    const moveY = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);
    const moveX = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
    const brake = Boolean(keys['Space']);

    if (!activeCar) {
      const speed = (keys['ShiftLeft'] ? 12.5 : 7.5) * dt;
      const sinY = Math.sin(yaw);
      const cosY = Math.cos(yaw);
      playerMesh.position.x += (sinY * moveY + cosY * moveX) * speed;
      playerMesh.position.z += (cosY * moveY - sinY * moveX) * speed;
      collisionResolver(playerMesh.position, 0.55);
      playerMesh.position.y = city.getGroundY(playerMesh.position.x, playerMesh.position.z);
      if (moveX || moveY) playerMesh.rotation.y = Math.atan2(sinY * moveY + cosY * moveX, cosY * moveY - sinY * moveX);
    } else {
      playerMesh.position.copy(activeCar.mesh.position);
    }

    if (window.NeonViceCars && typeof window.NeonViceCars.update === 'function') {
      window.NeonViceCars.update(dt, { moveX, moveY, brake }, activeCar, collisionResolver);
    }
    if (window.NeonViceTraffic && typeof window.NeonViceTraffic.update === 'function') {
      window.NeonViceTraffic.update(dt, city);
    }

    const cycle = nowMs * 0.00008;
    dirLight.position.set(Math.cos(cycle) * 120, Math.sin(cycle) * 110, 60);
    const isNight = dirLight.position.y <= 0;
    city.update(nowMs * 0.001, isNight);
    if (window.NeonViceCars && typeof window.NeonViceCars.setNightFactor === 'function') {
      window.NeonViceCars.setNightFactor(isNight ? 1 : 0.15);
    }

    const focus = activeCar ? activeCar.mesh.position : playerMesh.position;
    const dist = activeCar ? 10.5 : 6.2;
    camera.position.lerp(
      new THREE.Vector3(
        focus.x - Math.sin(yaw) * Math.cos(pitch) * dist,
        focus.y + Math.sin(pitch) * dist + 1.4,
        focus.z - Math.cos(yaw) * Math.cos(pitch) * dist
      ),
      0.16
    );
    camera.lookAt(focus.x, focus.y + 1.3, focus.z);

    renderer.render(scene, camera);

    if (!booted) {
      booted = true;
      setStatus('Live');
      hideStatusAfterBoot();
    }
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  animate();
} catch (err) {
  setStatus('ERR: ' + (err && err.message ? err.message : String(err)), true);
}
