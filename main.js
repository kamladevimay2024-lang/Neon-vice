// main.js — Neon Vice Game Loop, Vehicles, Gun Shop, AI Traffic & Minimap
// Complete, self-contained file. No partial snippets.

import { buildCity, CITY_LAYOUT } from './city.js';
import { createVehicle, updateVehicleSirens } from './cars.js';

// Scene, camera, renderer
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090d1a);
scene.fog = new THREE.FogExp2(0x090d1a, 0.0042);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.3, 450);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

// Lighting (day-night capable)
const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e1b4b, 0.85);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.5);
sunLight.position.set(85, 120, 60);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.near = 10;
sunLight.shadow.camera.far = 340;
const d = 140;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
scene.add(sunLight);

// Build circular city
const city = buildCity(scene);

// Player mesh
const player = new THREE.Group();
player.name = 'player';
const pBody = new THREE.Mesh(
  new THREE.BoxGeometry(0.9, 1.65, 0.65),
  new THREE.MeshStandardMaterial({ color: 0x00f0ff, roughness: 0.4 })
);
pBody.position.y = 0.825;
pBody.castShadow = true;
player.add(pBody);

const pHead = new THREE.Mesh(
  new THREE.BoxGeometry(0.55, 0.55, 0.55),
  new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.6 })
);
pHead.position.y = 1.95;
player.add(pHead);
scene.add(player);

// Spawn player & cars using CITY_LAYOUT
const spawnLot = CITY_LAYOUT.landmarks.spawnParking;
player.position.set(
  spawnLot.x,
  city.getGroundY(spawnLot.x, spawnLot.z + 8),
  spawnLot.z + 8
);

const allVehicles = [];
const spawnCars = [];

function placeBayVehicles(landmark, mapFn) {
  if (!landmark || !Array.isArray(landmark.spots)) return;
  for (const spot of landmark.spots) {
    const type = mapFn(spot);
    const car = createVehicle(type);
    car.position.set(spot.x, city.getGroundY(spot.x, spot.z), spot.z);
    car.rotation.y = spot.heading;
    car.userData.bay = spot.name;
    scene.add(car);
    allVehicles.push(car);
    spawnCars.push(car);
  }
}

placeBayVehicles(spawnLot, (spot) =>
  spot.name.toLowerCase().includes('ocean') ? 'ocean_cruiser' : 'vice_coupe'
);

const policeLot = CITY_LAYOUT.landmarks.policeStation;
placeBayVehicles(policeLot, (spot) =>
  spot.name.toLowerCase().includes('interceptor') ? 'nvpd_interceptor' : 'nvpd_cruiser'
);

// AI Ring Traffic
const aiTraffic = [];
function spawnRingTraffic(ringKey, count, type) {
  const pts = city.roadWaypoints[ringKey];
  if (!pts || pts.length === 0) return;

  for (let i = 0; i < count; i++) {
    const wpIndex = Math.floor((i / count) * pts.length);
    const wp = pts[wpIndex];
    const car = createVehicle(type);
    car.position.set(wp.x, city.getGroundY(wp.x, wp.z), wp.z);
    car.rotation.y = -wp.angle;
    scene.add(car);
    allVehicles.push(car);

    aiTraffic.push({
      mesh: car,
      ringKey,
      wpIndex,
      speed: wp.speed * 0.55,
    });
  }
}

spawnRingTraffic('inner', 4, 'vice_coupe');
spawnRingTraffic('outer', 6, 'ocean_cruiser');
spawnRingTraffic('outer_cw', 4, 'nvpd_cruiser');

// Input & HUD state
const keys = {};
let activeVehicle = null;
let enterExitCooldown = 0;
let gunShopCooldown = 0;
let gunShopOpen = false;
let cameraYaw = 0;
let cameraPitch = 0.35;
let lastPointerX = null;
let lastPointerY = null;

const weaponState = {
  equipped: 'Pistol',
  ammo: 12,
  magSize: 12,
  aiming: false,
  reloading: false,
  reloadTimer: 0,
};

const ui = {
  enterBtn: document.getElementById('enterCarBtn'),
  jumpBtn: document.getElementById('jumpBtn'),
  gunShopBtn: document.getElementById('gunShopBtn'),
  gunShopPanel: document.getElementById('gunShopPanel'),
  hudWeapon: document.getElementById('hudWeapon'),
  minimap: document.getElementById('minimap'),
};
const minimapCtx = ui.minimap ? ui.minimap.getContext('2d') : null;

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'KeyF') toggleVehicle();
  if (e.code === 'KeyE') toggleGunShop();
  if (e.code === 'KeyR') startReload();
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

renderer.domElement.addEventListener('pointerdown', (e) => {
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
  if (e.button === 2) weaponState.aiming = true;
  if (e.button === 0 && !activeVehicle && !gunShopOpen) fireWeapon();
});
window.addEventListener('pointermove', (e) => {
  if (lastPointerX === null) return;
  const dx = e.clientX - lastPointerX;
  const dy = e.clientY - lastPointerY;
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
  cameraYaw -= dx * 0.006;
  cameraPitch = Math.max(0.08, Math.min(1.15, cameraPitch + dy * 0.005));
});
window.addEventListener('pointerup', (e) => {
  lastPointerX = null;
  lastPointerY = null;
  if (e.button === 2) weaponState.aiming = false;
});
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

if (ui.enterBtn) ui.enterBtn.addEventListener('click', toggleVehicle);
if (ui.gunShopBtn) ui.gunShopBtn.addEventListener('click', toggleGunShop);

// Player jump physics
let playerVy = 0;
let playerGrounded = true;
function triggerJump() {
  if (!activeVehicle && playerGrounded) {
    playerVy = 8.2;
    playerGrounded = false;
  }
}
if (ui.jumpBtn) ui.jumpBtn.addEventListener('click', triggerJump);

function findNearestVehicle(maxDist = 5.5) {
  let best = null;
  let bestDist = maxDist;
  for (const v of allVehicles) {
    if (aiTraffic.some((t) => t.mesh === v)) continue;
    const d = player.position.distanceTo(v.position);
    if (d < bestDist) {
      bestDist = d;
      best = v;
    }
  }
  return best;
}

function toggleVehicle() {
  if (enterExitCooldown > 0) return;
  if (activeVehicle) {
    const exitX = activeVehicle.position.x + Math.cos(activeVehicle.rotation.y) * 2.8;
    const exitZ = activeVehicle.position.z - Math.sin(activeVehicle.rotation.y) * 2.8;
    player.position.set(exitX, city.getGroundY(exitX, exitZ), exitZ);
    activeVehicle = null;
    enterExitCooldown = 0.45;
  } else {
    const car = findNearestVehicle(6.0);
    if (car) {
      activeVehicle = car;
      player.visible = false;
      enterExitCooldown = 0.45;
    }
  }
  if (!activeVehicle) player.visible = true;
}

function toggleGunShop() {
  if (gunShopCooldown > 0) return;
  const door = CITY_LAYOUT.landmarks.gunShop.doorPos;
  const dist = Math.hypot(player.position.x - door.x, player.position.z - door.z);
  if (dist < 6.0 || gunShopOpen) {
    gunShopOpen = !gunShopOpen;
    if (ui.gunShopPanel) ui.gunShopPanel.style.display = gunShopOpen ? 'block' : 'none';
    gunShopCooldown = 0.45;
  }
}

window.buyWeapon = function buyWeapon(name, magSize = 12) {
  weaponState.equipped = name;
  weaponState.magSize = magSize;
  weaponState.ammo = magSize;
  weaponState.reloading = false;
  updateWeaponHud();
};

function startReload() {
  if (weaponState.reloading || weaponState.ammo === weaponState.magSize) return;
  weaponState.reloading = true;
  weaponState.reloadTimer = 1.2;
  updateWeaponHud();
}

function fireWeapon() {
  if (weaponState.reloading) return;
  if (weaponState.ammo <= 0) {
    startReload();
    return;
  }
  weaponState.ammo -= 1;
  updateWeaponHud();
}

function updateWeaponHud() {
  if (!ui.hudWeapon) return;
  const status = weaponState.reloading
    ? 'Reloading...'
    : `${weaponState.equipped} (${weaponState.ammo}/${weaponState.magSize})`;
  ui.hudWeapon.textContent = status;
}
updateWeaponHud();

function updatePlayer(dt) {
  if (activeVehicle) return;

  const forward = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);
  const strafe = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
  if (keys['Space']) triggerJump();

  const speed = keys['ShiftLeft'] ? 12.5 : 7.5;
  const sinY = Math.sin(cameraYaw);
  const cosY = Math.cos(cameraYaw);

  const moveX = (sinY * forward + cosY * strafe) * speed * dt;
  const moveZ = (cosY * forward - sinY * strafe) * speed * dt;

  const nextX = player.position.x + moveX;
  const nextZ = player.position.z + moveZ;

  if (!city.checkCollision(nextX, player.position.y + 0.9, nextZ, 0.55)) {
    player.position.x = nextX;
    player.position.z = nextZ;
  }

  playerVy -= 22 * dt;
  player.position.y += playerVy * dt;
  const groundY = city.getGroundY(player.position.x, player.position.z);
  if (player.position.y <= groundY) {
    player.position.y = groundY;
    playerVy = 0;
    playerGrounded = true;
  }

  if (forward !== 0 || strafe !== 0) {
    player.rotation.y = Math.atan2(moveX, moveZ);
  }
}

function updateActiveVehicle(dt) {
  if (!activeVehicle) return;
  const d = activeVehicle.userData;

  const throttle = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);
  const steer = (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) - (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0);

  if (throttle !== 0) {
    d.speed += throttle * d.accel * dt;
  } else {
    d.speed *= Math.pow(0.25, dt);
  }
  d.speed = Math.max(-d.maxSpeed * 0.45, Math.min(d.maxSpeed, d.speed));

  if (Math.abs(d.speed) > 0.35) {
    const dir = d.speed >= 0 ? 1 : -1;
    activeVehicle.rotation.y += steer * d.turnRate * dir * dt;
  }

  const nextX = activeVehicle.position.x + Math.sin(activeVehicle.rotation.y) * d.speed * dt;
  const nextZ = activeVehicle.position.z + Math.cos(activeVehicle.rotation.y) * d.speed * dt;

  const hit = city.checkCollision(nextX, activeVehicle.position.y + 0.8, nextZ, d.radius * 0.65);
  if (!hit) {
    activeVehicle.position.x = nextX;
    activeVehicle.position.z = nextZ;
    activeVehicle.position.y = city.getGroundY(nextX, nextZ);
  } else {
    d.speed *= -0.25;
  }

  player.position.copy(activeVehicle.position);
}

function updateAiTraffic(dt) {
  for (const item of aiTraffic) {
    const pts = city.roadWaypoints[item.ringKey];
    const wp = pts[item.wpIndex];
    const dx = wp.x - item.mesh.position.x;
    const dz = wp.z - item.mesh.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 4.5) {
      item.wpIndex = (item.wpIndex + 1) % pts.length;
    }

    const heading = Math.atan2(dx, dz);
    const nextX = item.mesh.position.x + Math.sin(heading) * item.speed * dt;
    const nextZ = item.mesh.position.z + Math.cos(heading) * item.speed * dt;

    const hit = city.checkCollision(nextX, item.mesh.position.y + 0.9, nextZ, item.mesh.userData.radius * 0.65);
    if (!hit) {
      item.mesh.position.x = nextX;
      item.mesh.position.z = nextZ;
      item.mesh.position.y = city.getGroundY(nextX, nextZ);
      item.mesh.rotation.y = heading;
    } else {
      item.wpIndex = (item.wpIndex + 1) % pts.length;
    }
  }
}

function updateCamera() {
  const focus = activeVehicle ? activeVehicle.position : player.position;
  const dist = activeVehicle ? 10.5 : weaponState.aiming ? 3.4 : 6.2;
  const camX = focus.x - Math.sin(cameraYaw) * Math.cos(cameraPitch) * dist;
  const camY = focus.y + Math.sin(cameraPitch) * dist + 1.4;
  const camZ = focus.z - Math.cos(cameraYaw) * Math.cos(cameraPitch) * dist;

  camera.position.lerp(new THREE.Vector3(camX, camY, camZ), 0.16);
  camera.lookAt(focus.x, focus.y + 1.3, focus.z);
}

function updateHudPrompts() {
  const nearCar = !activeVehicle && Boolean(findNearestVehicle(6.0));
  if (ui.enterBtn) {
    ui.enterBtn.textContent = activeVehicle ? 'Exit Vehicle' : 'Enter Vehicle';
    ui.enterBtn.style.display = activeVehicle || nearCar ? 'inline-block' : 'none';
  }
  // Keep jump button visible even when standing near a vehicle
  if (ui.jumpBtn) {
    ui.jumpBtn.style.display = activeVehicle ? 'none' : 'inline-block';
  }

  const door = CITY_LAYOUT.landmarks.gunShop.doorPos;
  const nearDoor = Math.hypot(player.position.x - door.x, player.position.z - door.z) < 6.0;
  if (ui.gunShopBtn) {
    ui.gunShopBtn.style.display = nearDoor || gunShopOpen ? 'inline-block' : 'none';
  }
}

function drawMinimap() {
  if (!minimapCtx || !ui.minimap) return;
  const size = ui.minimap.width;
  const half = size / 2;
  const data = city.minimapData;
  const scale = (half - 8) / data.worldRadius;

  const tx = (wx) => half + wx * scale;
  const ty = (wz) => half + wz * scale;

  minimapCtx.clearRect(0, 0, size, size);
  minimapCtx.fillStyle = 'rgba(9, 13, 26, 0.88)';
  minimapCtx.beginPath();
  minimapCtx.arc(half, half, half - 2, 0, Math.PI * 2);
  minimapCtx.fill();

  minimapCtx.strokeStyle = '#334155';
  for (const av of data.avenues) {
    minimapCtx.lineWidth = Math.max(2, av.width * scale);
    minimapCtx.beginPath();
    minimapCtx.moveTo(tx(Math.cos(av.angle) * av.startR), ty(Math.sin(av.angle) * av.startR));
    minimapCtx.lineTo(tx(Math.cos(av.angle) * av.endR), ty(Math.sin(av.angle) * av.endR));
    minimapCtx.stroke();
  }

  for (const ring of data.rings) {
    minimapCtx.strokeStyle = '#475569';
    minimapCtx.lineWidth = Math.max(2.5, ring.width * scale);
    minimapCtx.beginPath();
    minimapCtx.arc(half, half, ring.radius * scale, 0, Math.PI * 2);
    minimapCtx.stroke();
  }

  const pins = {
    spawnParking: '#facc15',
    gunShop: '#ff2e97',
    policeStation: '#38bdf8',
    missionPlaza: '#a855f7',
  };
  for (const lm of data.landmarks) {
    minimapCtx.fillStyle = pins[lm.id] || '#ffffff';
    minimapCtx.beginPath();
    minimapCtx.arc(tx(lm.x), ty(lm.z), 3.2, 0, Math.PI * 2);
    minimapCtx.fill();
  }

  minimapCtx.fillStyle = '#22c55e';
  minimapCtx.beginPath();
  minimapCtx.arc(tx(player.position.x), ty(player.position.z), 4.2, 0, Math.PI * 2);
  minimapCtx.fill();
}

let lastMs = performance.now();
function animate(nowMs = performance.now()) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (nowMs - lastMs) / 1000 || 0.016);
  lastMs = nowMs;

  if (enterExitCooldown > 0) enterExitCooldown = Math.max(0, enterExitCooldown - dt);
  if (gunShopCooldown > 0) gunShopCooldown = Math.max(0, gunShopCooldown - dt);

  if (weaponState.reloading) {
    weaponState.reloadTimer -= dt;
    if (weaponState.reloadTimer <= 0) {
      weaponState.reloading = false;
      weaponState.ammo = weaponState.magSize;
      updateWeaponHud();
    }
  }

  const cycleAngle = nowMs * 0.00008;
  sunLight.position.set(Math.cos(cycleAngle) * 120, Math.sin(cycleAngle) * 110, 60);
  const isNight = sunLight.position.y <= 0;

  city.update(nowMs * 0.001, isNight);
  updateVehicleSirens(allVehicles, nowMs * 0.001);

  updatePlayer(dt);
  updateActiveVehicle(dt);
  updateAiTraffic(dt);
  updateCamera();
  updateHudPrompts();
  drawMinimap();

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();
