// city-props.js — Neon Vice Procedural Textures, Streetlights, Palms & Billboards
// Imports CITY_LAYOUT, isRoadBlocked, and isInsideLandmark from ./city-layout.js.
// Complete, self-contained module.

import { CITY_LAYOUT, isRoadBlocked, isInsideLandmark } from './city-layout.js';

/**
 * Generates paired CanvasTextures (day/base + night emissive) for skyscraper windows.
 * Cached by accent color so Android Chrome / GitHub Pages stays fast.
 */
const windowTextureCache = new Map();

export function createWindowTexturePair(accentHex = '#00f0ff') {
  if (windowTextureCache.has(accentHex)) {
    return windowTextureCache.get(accentHex);
  }

  const cols = 8;
  const rows = 18;
  const cellW = 16;
  const cellH = 14;

  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = cols * cellW;
  baseCanvas.height = rows * cellH;
  const bCtx = baseCanvas.getContext('2d');

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = baseCanvas.width;
  emissiveCanvas.height = baseCanvas.height;
  const eCtx = emissiveCanvas.getContext('2d');

  bCtx.fillStyle = '#111827';
  bCtx.fillRect(0, 0, baseCanvas.width, baseCanvas.height);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, emissiveCanvas.width, emissiveCanvas.height);

  // Deterministic seed for consistent window lit patterns
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cellW + 3;
      const y = r * cellH + 3;
      const w = cellW - 6;
      const h = cellH - 5;

      const roll = rand();
      if (roll > 0.68) {
        const color = roll > 0.88 ? accentHex : '#ffe4a3';
        bCtx.fillStyle = color;
        eCtx.fillStyle = color;
        bCtx.fillRect(x, y, w, h);
        eCtx.fillRect(x, y, w, h);
      } else if (roll > 0.35) {
        bCtx.fillStyle = '#1f2937';
        bCtx.fillRect(x, y, w, h);
      } else {
        bCtx.fillStyle = '#0b101b';
        bCtx.fillRect(x, y, w, h);
      }
    }
  }

  const map = new THREE.CanvasTexture(baseCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 3);

  const emissiveMap = new THREE.CanvasTexture(emissiveCanvas);
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.repeat.set(2, 3);

  const pair = { map, emissiveMap };
  windowTextureCache.set(accentHex, pair);
  return pair;
}

/**
 * Builds a tiered skyscraper group with procedural windows, rooftop parapet,
 * and optional neon crown trim.
 */
export function createSkyscraperMesh(w, h, d, options = {}) {
  const accentHex = options.accentHex || '#00f0ff';
  const accentColor = options.accentColor ?? 0x00f0ff;
  const { map, emissiveMap } = createWindowTexturePair(accentHex);

  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: options.bodyColor ?? 0x1e293b,
    map,
    emissive: new THREE.Color(accentColor),
    emissiveMap,
    emissiveIntensity: 0.75,
    roughness: 0.55,
    metalness: 0.25,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Rooftop parapet rim
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: accentColor,
    emissiveIntensity: 0.35,
    roughness: 0.4,
  });
  const rim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.7, d + 0.5), rimMat);
  rim.position.y = h + 0.35;
  group.add(rim);

  // Optional stepped upper crown for taller towers
  if (h >= 34) {
    const crownW = w * 0.58;
    const crownD = d * 0.58;
    const crownH = Math.min(9, h * 0.18);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(crownW, crownH, crownD), bodyMat);
    crown.position.y = h + 0.7 + crownH / 2;
    crown.castShadow = true;
    group.add(crown);

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff3b30 })
    );
    beacon.position.y = h + 0.7 + crownH + 1.4;
    group.add(beacon);

    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.12, 1.5, 6),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8 })
    );
    mast.position.y = h + 0.7 + crownH + 0.75;
    group.add(mast);
  }

  return group;
}

/**
 * Places streetlights along the outer curbs of both circular rings.
 */
function buildStreetlights(parent, colliders) {
  const g = new THREE.Group();
  g.name = 'city_streetlights';

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.4 });
  const armMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5, roughness: 0.4 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff0c2 });

  const poleGeo = new THREE.CylinderGeometry(0.14, 0.22, 6.4, 7);
  const armGeo = new THREE.BoxGeometry(1.7, 0.14, 0.16);
  const lampGeo = new THREE.BoxGeometry(0.85, 0.2, 0.42);

  const baseY = CITY_LAYOUT.curbHeight;

  for (const ring of CITY_LAYOUT.rings) {
    const r = ring.radius + ring.width / 2 + CITY_LAYOUT.curbWidth * 0.55;
    const count = ring.name === 'inner' ? 16 : 32;

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + 0.08;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;

      // Skip poles that would sit inside a radial avenue or landmark pad
      if (isRoadBlocked(x, z, 0.8) || isInsideLandmark(x, z, 0.5)) continue;

      const lightGroup = new THREE.Group();
      lightGroup.position.set(x, baseY, z);
      lightGroup.rotation.y = -angle;

      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 3.2;
      pole.castShadow = true;
      lightGroup.add(pole);

      const arm = new THREE.Mesh(armGeo, armMat);
      arm.position.set(-0.7, 6.35, 0);
      lightGroup.add(arm);

      const lamp = new THREE.Mesh(lampGeo, lampMat);
      lamp.position.set(-1.35, 6.24, 0);
      lightGroup.add(lamp);

      g.add(lightGroup);

      colliders.push({
        minX: x - 0.35,
        maxX: x + 0.35,
        minZ: z - 0.35,
        maxZ: z + 0.35,
        height: baseY + 6.4,
        type: 'streetlight',
      });
    }
  }

  parent.add(g);
}

/**
 * Builds a single stylized palm tree.
 */
function createPalmTree(height = 7.5, leanAngle = 0.08) {
  const tree = new THREE.Group();

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92 });
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.36, height, 7),
    trunkMat
  );
  trunk.position.y = height / 2;
  trunk.rotation.z = leanAngle;
  trunk.castShadow = true;
  tree.add(trunk);

  const crownTop = new THREE.Vector3(
    -Math.sin(leanAngle) * (height * 0.5),
    height,
    0
  );

  const frondMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const frondGeo = new THREE.ConeGeometry(0.55, 2.7, 4);
  frondGeo.translate(0, 1.35, 0);

  const frondCount = 7;
  for (let i = 0; i < frondCount; i++) {
    const yaw = (i / frondCount) * Math.PI * 2;
    const frond = new THREE.Mesh(frondGeo, frondMat);
    frond.position.copy(crownTop);
    frond.rotation.y = yaw;
    frond.rotation.z = 1.05;
    frond.castShadow = true;
    tree.add(frond);
  }

  return tree;
}

/**
 * Scatters palm trees along safe sidewalk edges and outer rings.
 */
function buildPalmTrees(parent, colliders) {
  const g = new THREE.Group();
  g.name = 'city_palm_trees';

  let seed = 9001;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const treeRings = [
    { r: 58, count: 16 },
    { r: 118, count: 24 },
    { r: 145, count: 28 },
  ];

  for (const band of treeRings) {
    for (let i = 0; i < band.count; i++) {
      const angle = (i / band.count) * Math.PI * 2 + (rand() - 0.5) * 0.14;
      const r = band.r + (rand() - 0.5) * 4;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;

      if (isRoadBlocked(x, z, 1.8) || isInsideLandmark(x, z, 2.0)) continue;

      const h = 6.5 + rand() * 3.5;
      const lean = (rand() - 0.5) * 0.22;
      const palm = createPalmTree(h, lean);
      palm.position.set(x, CITY_LAYOUT.curbHeight, z);
      g.add(palm);

      colliders.push({
        minX: x - 0.45,
        maxX: x + 0.45,
        minZ: z - 0.45,
        maxZ: z + 0.45,
        height: CITY_LAYOUT.curbHeight + h,
        type: 'tree',
      });
    }
  }

  parent.add(g);
}

/**
 * Creates a crisp CanvasTexture billboard for neon district signage.
 */
function createBillboardTexture(headline, subline, bg, accent) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 12;
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(headline, canvas.width / 2, 104);

  ctx.fillStyle = accent;
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(subline, canvas.width / 2, 182);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Places elevated neon billboards facing the outer ring road.
 */
function buildNeonBillboards(parent, colliders) {
  const g = new THREE.Group();
  g.name = 'city_neon_billboards';

  const specs = [
    { angle: Math.PI * 0.14,  headline: 'NEON VICE',  subline: 'NIGHT DISTRICT', bg: '#120824', accent: '#00f0ff' },
    { angle: Math.PI * 0.64,  headline: 'DRIFT LAB',  subline: 'RING ROAD 24H',  bg: '#230819', accent: '#ff2e97' },
    { angle: Math.PI * 1.14,  headline: 'SYNTH 99',   subline: 'HIGH VOLTAGE',   bg: '#081b26', accent: '#38bdf8' },
    { angle: Math.PI * 1.64,  headline: 'APEX CLUB',  subline: 'OPEN LATE',      bg: '#241607', accent: '#f59e0b' },
  ];

  const boardR = CITY_LAYOUT.rings[1].radius + CITY_LAYOUT.rings[1].width / 2 + 8.5;
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.4 });

  for (const s of specs) {
    const x = Math.cos(s.angle) * boardR;
    const z = Math.sin(s.angle) * boardR;
    if (isRoadBlocked(x, z, 2.0) || isInsideLandmark(x, z, 3.0)) continue;

    const boardGroup = new THREE.Group();
    boardGroup.position.set(x, 0, z);
    boardGroup.rotation.y = -s.angle + Math.PI / 2;

    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 9.5, 0.45), frameMat);
    legL.position.set(-4.2, 4.75, 0);
    legL.castShadow = true;
    boardGroup.add(legL);

    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 9.5, 0.45), frameMat);
    legR.position.set(4.2, 4.75, 0);
    legR.castShadow = true;
    boardGroup.add(legR);

    const tex = createBillboardTexture(s.headline, s.subline, s.bg, s.accent);
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(11.6, 5.6, 0.5),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    panel.position.set(0, 11.4, 0);
    panel.castShadow = true;
    boardGroup.add(panel);

    g.add(boardGroup);

    colliders.push({
      minX: x - 5.5,
      maxX: x + 5.5,
      minZ: z - 5.5,
      maxZ: z + 5.5,
      height: 14.5,
      type: 'billboard',
    });
  }

  parent.add(g);
}

/**
 * Main entry point for city-props.js.
 */
export function buildCityProps(scene, colliders = []) {
  const propsGroup = new THREE.Group();
  propsGroup.name = 'neon_vice_props';

  buildStreetlights(propsGroup, colliders);
  buildPalmTrees(propsGroup, colliders);
  buildNeonBillboards(propsGroup, colliders);

  scene.add(propsGroup);
  return propsGroup;
}
