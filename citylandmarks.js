// city-landmarks.js — Neon Vice Hand-Crafted Landmarks
// Imports CITY_LAYOUT from ./city-layout.js. Complete, self-contained module.

import { CITY_LAYOUT } from './city-layout.js';

/**
 * Helper to register an axis-aligned collider box in world space
 * using the landmark's origin, local offset, dimensions, and height.
 */
function addLocalCollider(colliders, originX, originZ, rotY, lx, lz, w, d, height, type = 'building') {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const wx = originX + lx * cos - lz * sin;
  const wz = originZ + lx * sin + lz * cos;

  // Compute axis-aligned bounding box extents for rotated rectangle
  const absCos = Math.abs(cos);
  const absSin = Math.abs(sin);
  const halfW = (w * absCos + d * absSin) / 2;
  const halfD = (w * absSin + d * absCos) / 2;

  colliders.push({
    minX: wx - halfW,
    maxX: wx + halfW,
    minZ: wz - halfD,
    maxZ: wz + halfD,
    height,
    type,
  });
}

/**
 * Creates a crisp CanvasTexture sign so landmark labels are readable
 * at day and night without loading external image files.
 */
function createNeonSignTexture(text, bgColor, textColor, borderColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

  ctx.fillStyle = textColor;
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * 1. Spawn Parking Lot — lateral 2-car bay layout
 */
function buildSpawnParking(parent, colliders, lm) {
  const g = new THREE.Group();
  g.name = 'landmark_spawn_parking';
  g.position.set(lm.x, 0, lm.z);
  g.rotation.y = lm.rotationY || 0;

  const padH = CITY_LAYOUT.roadHeight + 0.02;

  // Raised concrete apron
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(lm.width, padH, lm.depth),
    new THREE.MeshStandardMaterial({ color: 0x262c38, roughness: 0.9, metalness: 0.08 })
  );
  pad.position.y = padH / 2;
  pad.receiveShadow = true;
  g.add(pad);

  // Outer perimeter curb trim
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x5c6678, roughness: 0.75 });
  const backCurb = new THREE.Mesh(new THREE.BoxGeometry(lm.width, 0.32, 0.6), trimMat);
  backCurb.position.set(0, 0.16, -lm.depth / 2 + 0.3);
  g.add(backCurb);

  // Painted yellow bay divider lines
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf4c430 });
  const lineOffsets = [-lm.width / 2 + 1.2, 0, lm.width / 2 - 1.2];
  for (const lx of lineOffsets) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, lm.depth - 2.4), stripeMat);
    line.position.set(lx, padH + 0.02, 0.4);
    g.add(line);
  }

  // Wheel stops & subtle glowing bay markers
  const stopMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.6 });
  for (const spot of lm.spots || []) {
    const lx = spot.x - lm.x;
    const lz = spot.z - lm.z;

    const stop = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.22, 0.38), stopMat);
    stop.position.set(lx, padH + 0.11, lz - 3.6);
    g.add(stop);
  }

  // Overhead neon parking sign post on back edge
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x374151 });
  const poleL = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 5.4, 8), poleMat);
  poleL.position.set(-5.5, 2.7, -lm.depth / 2 + 0.8);
  g.add(poleL);

  const poleR = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 5.4, 8), poleMat);
  poleR.position.set(5.5, 2.7, -lm.depth / 2 + 0.8);
  g.add(poleR);

  const signTex = createNeonSignTexture('SPAWN GARAGE', '#0f172a', '#00f0ff', '#00f0ff');
  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(11.6, 2.2, 0.35),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  signBoard.position.set(0, 5.2, -lm.depth / 2 + 0.8);
  g.add(signBoard);

  // Colliders for sign poles only so cars can drive freely into bays
  addLocalCollider(colliders, lm.x, lm.z, g.rotation.y, -5.5, -lm.depth / 2 + 0.8, 0.5, 0.5, 5.4, 'prop');
  addLocalCollider(colliders, lm.x, lm.z, g.rotation.y, 5.5, -lm.depth / 2 + 0.8, 0.5, 0.5, 5.4, 'prop');

  parent.add(g);
}

/**
 * 2. Ammu-Neon Gun Shop — walk-in interior, counter, weapon racks & signage
 */
function buildGunShop(parent, colliders, lm) {
  const g = new THREE.Group();
  g.name = 'landmark_gun_shop';
  g.position.set(lm.x, 0, lm.z);
  g.rotation.y = lm.rotationY || 0;

  const w = lm.width;
  const d = lm.depth;
  const h = 6.2;
  const wallT = 0.6;
  const padH = CITY_LAYOUT.curbHeight;

  // Interior floor slab + front sidewalk apron
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(w + 2, padH, d + 4),
    new THREE.MeshStandardMaterial({ color: 0x303642, roughness: 0.78 })
  );
  floor.position.set(0, padH / 2, 1.5);
  floor.receiveShadow = true;
  g.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x2b2133, roughness: 0.7 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1b1724, roughness: 0.8 });

  // Back wall
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(w, h, wallT), wallMat);
  backWall.position.set(0, padH + h / 2, -d / 2 + wallT / 2);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  g.add(backWall);
  addLocalCollider(colliders, lm.x, lm.z, g.rotation.y, 0, -d / 2 + wallT / 2, w, wallT, padH + h);

  // Left wall
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, h, d), wallMat);
  leftWall.position.set(-w / 2 + wallT / 2, padH + h / 2, 0);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  g.add(leftWall);
  addLocalCollider(colliders, lm.x, lm.z, g.rotation.y, -w / 2 + wallT / 2, 0, wallT, d, padH + h);

  // Right wall
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, h, d), wallMat);
  rightWall.position.set(w / 2 - wallT / 2, padH + h / 2, 0);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  g.add(rightWall);
  addLocalCollider(colliders, lm.x, lm.z, g.rotation.y, w / 2 - wallT / 2, 0, wallT, d, padH + h);

  // Front wall split with a wide open walk-in doorway (6 units wide)
  const doorWidth = 6.0;
  const frontSideW = (w - doorWidth) / 2;
  for (const side of [-1, 1]) {
    const fx = side * (doorWidth / 2 + frontSideW / 2);
    const fWall = new THREE.Mesh(new THREE.BoxGeometry(frontSideW, h, wallT), wallMat);
    fWall.position.set(fx, padH + h / 2, d / 2 - wallT / 2);
    fWall.castShadow = true;
    g.add(fWall);
    addLocalCollider(colliders, lm.x, lm.z, g.rotation.y, fx, d / 2 - wallT / 2, frontSideW, wallT, padH + h);
  }

  // Lintel above doorway
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorWidth, 1.4, wallT), wallMat);
  lintel.position.set(0, padH + h - 0.7, d / 2 - wallT / 2);
  g.add(lintel);

  // Roof slab
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.7, d + 1.2), roofMat);
  roof.position.set(0, padH + h + 0.35, 0.2);
  roof.castShadow = true;
  g.add(roof);

  // Neon rooftop sign
  const signTex = createNeonSignTexture('GUN SHOP', '#1f0b18', '#ff2e97', '#ff2e97');
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(11.5, 2.4, 0.4),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  sign.position.set(0, padH + h + 1.9, d / 2 + 0.2);
  g.add(sign);

  // Interior service counter
  const counterMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.65 });
  const counter = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.35, 1.8), counterMat);
  counter.position.set(0, padH + 0.675, -d / 2 + 4.4);
  g.add(counter);
  addLocalCollider(colliders, lm.x, lm.z, g.rotation.y, 0, -d / 2 + 4.4, 10.5, 1.8, padH + 1.35, 'prop');

  // Back wall weapon rack backing & display weapon silhouettes
  const rack = new THREE.Mesh(
    new THREE.BoxGeometry(12, 2.6, 0.25),
    new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.5 })
  );
  rack.position.set(0, padH + 3.0, -d / 2 + 0.9);
  g.add(rack);

  const gunMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.8, roughness: 0.3 });
  for (let i = -2; i <= 2; i++) {
    const silhouette = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.38, 0.22), gunMat);
    silhouette.position.set(i * 2.2, padH + 3.0 + (i % 2) * 0.45, -d / 2 + 1.15);
    g.add(silhouette);
  }

  // Interior overhead neon light strip + point light so shop glows warmly inside
  const ceilingTube = new THREE.Mesh(
    new THREE.BoxGeometry(8, 0.16, 0.4),
    new THREE.MeshBasicMaterial({ color: 0xffeedd })
  );
  ceilingTube.position.set(0, padH + h - 0.18, 0);
  g.add(ceilingTube);

  const shopLight = new THREE.PointLight(0xffcf9e, 1.6, 18);
  shopLight.position.set(0, padH + h - 0.8, 0);
  g.add(shopLight);

  parent.add(g);
}

/**
 * 3. NVPD Police Station — main precinct building, siren bar & patrol parking
 */
function buildPoliceStation(parent, colliders, lm) {
  const g = new THREE.Group();
  g.name = 'landmark_police_station';
  g.position.set(lm.x, 0, lm.z);
  g.rotation.y = lm.rotationY || 0;

  const padH = CITY_LAYOUT.curbHeight;

  // Precinct concrete lot apron
  const lot = new THREE.Mesh(
    new THREE.BoxGeometry(lm.width + 4, padH, lm.depth + 8),
    new THREE.MeshStandardMaterial({ color: 0x252c3a, roughness: 0.88 })
  );
  lot.position.set(0, padH / 2, 2);
  lot.receiveShadow = true;
  g.add(lot);

  // Main precinct block
  const bodyW = 22;
  const bodyH = 12;
  const bodyD = 12;
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW, bodyH, bodyD),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.2 })
  );
  body.position.set(0, padH + bodyH / 2, -3.5);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  addLocalCollider(colliders, lm.x, lm.z, g.rotation.y, 0, -3.5, bodyW, bodyD, padH + bodyH);

  // Upper control tier
  const topTier = new THREE.Mesh(
    new THREE.BoxGeometry(12, 4.5, 7),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55 })
  );
  topTier.position.set(0, padH + bodyH + 2.25, -4);
  topTier.castShadow = true;
  g.add(topTier);
  addLocalCollider(colliders, lm.x, lm.z, g.rotation.y, 0, -4, 12, 7, padH + bodyH + 4.5);

  // Front glass lobby facade strip
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(10, 4.2, 0.35),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.45,
      roughness: 0.15,
      metalness: 0.7,
    })
  );
  glass.position.set(0, padH + 2.2, 2.55);
  g.add(glass);

  // Rooftop red & blue beacon bars
  const redBar = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.65, 0.8),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  redBar.position.set(-2.3, padH + bodyH + 4.85, -1.2);
  g.add(redBar);

  const blueBar = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.65, 0.8),
    new THREE.MeshBasicMaterial({ color: 0x3b82f6 })
  );
  blueBar.position.set(2.3, padH + bodyH + 4.85, -1.2);
  g.add(blueBar);

  // NVPD Neon Sign
  const signTex = createNeonSignTexture('NVPD PRECINCT', '#091529', '#38bdf8', '#3b82f6');
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(13.5, 2.5, 0.4),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  sign.position.set(0, padH + bodyH - 1.2, 2.75);
  g.add(sign);

  // Painted patrol car parking bay stripes in front of station
  const bayMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  for (const lx of [-6.5, -1.0, 4.5]) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 6.2), bayMat);
    line.position.set(lx, padH + 0.02, 8.2);
    g.add(line);
  }

  parent.add(g);
}

/**
 * 4. Neon Square — open mission NPC plaza with glowing bollards & archway
 */
function buildNeonSquare(parent, colliders, lm) {
  const g = new THREE.Group();
  g.name = 'landmark_neon_square';
  g.position.set(lm.x, 0, lm.z);
  g.rotation.y = lm.rotationY || 0;

  const padH = CITY_LAYOUT.curbHeight;

  // Stepped plaza base
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(lm.width, padH, lm.depth),
    new THREE.MeshStandardMaterial({ color: 0x262f40, roughness: 0.72, metalness: 0.14 })
  );
  deck.position.y = padH / 2;
  deck.receiveShadow = true;
  g.add(deck);

  // Corner glowing bollards
  const bollardGeo = new THREE.CylinderGeometry(0.28, 0.34, 1.35, 10);
  const bollardMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    emissive: 0xa855f7,
    emissiveIntensity: 0.85,
  });
  const hw = lm.width / 2 - 1.2;
  const hd = lm.depth / 2 - 1.2;
  for (const [bx, bz] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]]) {
    const b = new THREE.Mesh(bollardGeo, bollardMat);
    b.position.set(bx, padH + 0.675, bz);
    b.castShadow = true;
    g.add(b);
    addLocalCollider(colliders, lm.x, lm.z, g.rotation.y, bx, bz, 0.7, 0.7, padH + 1.35, 'prop');
  }

  // Decorative neon ring arch hovering over center
  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(4.2, 0.25, 12, 48, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0x00f0ff })
  );
  arch.position.set(0, padH + 0.2, 0);
  g.add(arch);

  parent.add(g);
}

/**
 * Main entry point for city-landmarks.js.
 * Builds all reserved landmarks from CITY_LAYOUT.landmarks and appends colliders.
 */
export function buildCityLandmarks(scene, colliders = []) {
  const landmarksGroup = new THREE.Group();
  landmarksGroup.name = 'neon_vice_landmarks';

  const { spawnParking, gunShop, policeStation, missionPlaza } = CITY_LAYOUT.landmarks;

  if (spawnParking) buildSpawnParking(landmarksGroup, colliders, spawnParking);
  if (gunShop) buildGunShop(landmarksGroup, colliders, gunShop);
  if (policeStation) buildPoliceStation(landmarksGroup, colliders, policeStation);
  if (missionPlaza) buildNeonSquare(landmarksGroup, colliders, missionPlaza);

  scene.add(landmarksGroup);
  return landmarksGroup;
}
