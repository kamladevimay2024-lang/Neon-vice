// city-roads.js — Neon Vice Raised 3D Circular Road & Plaza Builder
// Imports CITY_LAYOUT from ./city-layout.js. Complete, self-contained replacement.

import { CITY_LAYOUT } from './city-layout.js';

/**
 * Helper to create a 3D ring-shaped extruded geometry (outer radius minus inner hole)
 * rotated flat onto the XZ plane so its bottom sits cleanly at y = 0.
 */
function createAnnulusGeometry(innerR, outerR, depth, curveSegments = 96) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);

  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments,
  });
  geo.rotateX(Math.PI / 2);
  // After rotateX(+PI/2), extrude depth spans y in [-depth, 0]; shift up by depth so y is [0, depth]
  geo.translate(0, depth, 0);
  return geo;
}

/**
 * Build one raised circular ring road with curbs and dashed lane dividers.
 */
function buildCircularRing(group, ring, materials) {
  const { curbWidth, roadHeight, curbHeight } = CITY_LAYOUT;
  const { radius, width, lanes } = ring;
  const halfW = width / 2;

  // Raised asphalt ring
  const roadGeo = createAnnulusGeometry(radius - halfW, radius + halfW, roadHeight, 96);
  const roadMesh = new THREE.Mesh(roadGeo, materials.asphalt);
  roadMesh.receiveShadow = true;
  roadMesh.name = `road_ring_${ring.name}`;
  group.add(roadMesh);

  // Inner & outer raised curbs
  const innerCurbGeo = createAnnulusGeometry(
    radius - halfW - curbWidth,
    radius - halfW,
    curbHeight,
    96
  );
  const innerCurb = new THREE.Mesh(innerCurbGeo, materials.curb);
  innerCurb.receiveShadow = true;
  innerCurb.castShadow = true;
  group.add(innerCurb);

  const outerCurbGeo = createAnnulusGeometry(
    radius + halfW,
    radius + halfW + curbWidth,
    curbHeight,
    96
  );
  const outerCurb = new THREE.Mesh(outerCurbGeo, materials.curb);
  outerCurb.receiveShadow = true;
  outerCurb.castShadow = true;
  group.add(outerCurb);

  // Subtle glowing edge trim on outer curb for night visibility
  const neonTrimGeo = createAnnulusGeometry(
    radius + halfW + curbWidth - 0.35,
    radius + halfW + curbWidth,
    0.06,
    96
  );
  const neonTrim = new THREE.Mesh(
    neonTrimGeo,
    ring.name === 'inner' ? materials.neonCyan : materials.neonPink
  );
  neonTrim.position.y = curbHeight;
  group.add(neonTrim);

  // Center dashed divider line
  const circumference = 2 * Math.PI * radius;
  const dashCount = Math.max(16, Math.floor(circumference / 7.5));
  const dashGeo = new THREE.BoxGeometry(0.35, 0.04, 2.8);

  for (let i = 0; i < dashCount; i++) {
    const angle = (i / dashCount) * Math.PI * 2;
    const dash = new THREE.Mesh(dashGeo, materials.stripeYellow);
    dash.position.set(
      Math.cos(angle) * radius,
      roadHeight + 0.02,
      Math.sin(angle) * radius
    );
    dash.rotation.y = -angle;
    group.add(dash);
  }

  // Optional secondary lane dashes for wider rings
  if (lanes >= 2) {
    const subCount = Math.floor(dashCount * 0.75);
    const subGeo = new THREE.BoxGeometry(0.22, 0.03, 2.0);
    for (const offset of [-halfW * 0.5, halfW * 0.5]) {
      for (let i = 0; i < subCount; i++) {
        const angle = (i / subCount) * Math.PI * 2;
        const r = radius + offset;
        const mark = new THREE.Mesh(subGeo, materials.stripeWhite);
        mark.position.set(
          Math.cos(angle) * r,
          roadHeight + 0.015,
          Math.sin(angle) * r
        );
        mark.rotation.y = -angle;
        group.add(mark);
      }
    }
  }
}

/**
 * Build one raised radial avenue connecting the central plaza through the rings.
 */
function buildRadialAvenue(group, avenue, materials) {
  const { curbWidth, roadHeight, curbHeight } = CITY_LAYOUT;
  const length = avenue.endR - avenue.startR;
  const midR = (avenue.startR + avenue.endR) / 2;
  const halfW = avenue.width / 2;

  const avGroup = new THREE.Group();
  avGroup.name = `road_avenue_${avenue.name}`;
  avGroup.position.set(
    Math.cos(avenue.angle) * midR,
    0,
    Math.sin(avenue.angle) * midR
  );
  avGroup.rotation.y = -avenue.angle;

  // Slightly offset Y (+0.008) to avoid Z-fighting at ring junctions
  const slabHeight = roadHeight + 0.008;
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(length, slabHeight, avenue.width),
    materials.asphalt
  );
  slab.position.y = slabHeight / 2;
  slab.receiveShadow = true;
  avGroup.add(slab);

  // Side curbs
  const curbGeo = new THREE.BoxGeometry(length, curbHeight, curbWidth);
  for (const side of [-1, 1]) {
    const curb = new THREE.Mesh(curbGeo, materials.curb);
    curb.position.set(0, curbHeight / 2, side * (halfW + curbWidth / 2));
    curb.receiveShadow = true;
    curb.castShadow = true;
    avGroup.add(curb);
  }

  // Center dashed yellow line
  const dashCount = Math.max(4, Math.floor(length / 7.5));
  const dashGeo = new THREE.BoxGeometry(2.8, 0.04, 0.35);
  for (let i = 0; i < dashCount; i++) {
    const localX = -length / 2 + 3.8 + i * 7.2;
    const dash = new THREE.Mesh(dashGeo, materials.stripeYellow);
    dash.position.set(localX, slabHeight + 0.02, 0);
    avGroup.add(dash);
  }

  group.add(avGroup);
}

/**
 * Build crosswalk zebra bars where each radial avenue crosses the rings
 * and around the central roundabout entry.
 */
function buildCrosswalks(group, materials) {
  const { roadHeight, rings, avenues, plazaRadius } = CITY_LAYOUT;
  const crossRadii = [
    plazaRadius + 2.2,
    ...rings.flatMap((r) => [r.radius - r.width / 2 - 1.6, r.radius + r.width / 2 + 1.6]),
  ];

  const barGeo = new THREE.BoxGeometry(1.1, 0.035, 0.65);

  for (const av of avenues) {
    const halfW = av.width / 2 - 1.2;
    const barCount = Math.max(3, Math.floor((halfW * 2) / 1.8));

    for (const r of crossRadii) {
      for (let i = 0; i < barCount; i++) {
        const t = barCount === 1 ? 0 : i / (barCount - 1) - 0.5;
        const lateral = t * halfW * 2;

        const cosA = Math.cos(av.angle);
        const sinA = Math.sin(av.angle);
        const x = cosA * r - sinA * lateral;
        const z = sinA * r + cosA * lateral;

        const bar = new THREE.Mesh(barGeo, materials.stripeWhite);
        bar.position.set(x, roadHeight + 0.025, z);
        bar.rotation.y = -av.angle;
        group.add(bar);
      }
    }
  }
}

/**
 * Build the central roundabout plaza, raised apron, and neon monument pillar.
 */
function buildCentralPlaza(group, colliders, materials) {
  const { plazaRadius, curbHeight, curbWidth } = CITY_LAYOUT;

  const plazaGroup = new THREE.Group();
  plazaGroup.name = 'central_roundabout_plaza';

  // Outer curb ring around plaza
  const outerRing = new THREE.Mesh(
    createAnnulusGeometry(plazaRadius - curbWidth, plazaRadius, curbHeight + 0.08, 64),
    materials.curb
  );
  outerRing.receiveShadow = true;
  plazaGroup.add(outerRing);

  // Plaza deck
  const deck = new THREE.Mesh(
    new THREE.CylinderGeometry(plazaRadius - curbWidth, plazaRadius - curbWidth, curbHeight, 64),
    materials.plazaDeck
  );
  deck.position.y = curbHeight / 2;
  deck.receiveShadow = true;
  plazaGroup.add(deck);

  // Glowing neon ring inlaid in the plaza floor
  const inlay = new THREE.Mesh(
    createAnnulusGeometry(7.2, 8.1, 0.07, 48),
    materials.neonCyan
  );
  inlay.position.y = curbHeight;
  plazaGroup.add(inlay);

  // Central neon monument tower
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 4.2, 1.4, 16),
    materials.curb
  );
  base.position.y = curbHeight + 0.7;
  base.castShadow = true;
  plazaGroup.add(base);

  const spire = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 2.2, 16, 16),
    materials.monumentCore
  );
  spire.position.y = curbHeight + 9.4;
  spire.castShadow = true;
  plazaGroup.add(spire);

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(3.4, 0.24, 12, 40),
    materials.neonPink
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = curbHeight + 11.5;
  plazaGroup.add(halo);

  group.add(plazaGroup);

  colliders.push({
    minX: -4.2,
    maxX: 4.2,
    minZ: -4.2,
    maxZ: 4.2,
    height: curbHeight + 17.4,
    type: 'monument',
  });
}

/**
 * Main entry point for city-roads.js.
 * Adds base terrain + raised circular roads + avenues + crosswalks + plaza.
 */
export function buildCityRoads(scene, colliders = []) {
  const roadsGroup = new THREE.Group();
  roadsGroup.name = 'neon_vice_roads';

  const materials = {
    ground: new THREE.MeshStandardMaterial({
      color: 0x161b26,
      roughness: 0.95,
      metalness: 0.05,
    }),
    asphalt: new THREE.MeshStandardMaterial({
      color: 0x222733,
      roughness: 0.85,
      metalness: 0.12,
    }),
    curb: new THREE.MeshStandardMaterial({
      color: 0x5d6575,
      roughness: 0.75,
      metalness: 0.08,
    }),
    plazaDeck: new THREE.MeshStandardMaterial({
      color: 0x2b3344,
      roughness: 0.7,
      metalness: 0.15,
    }),
    stripeYellow: new THREE.MeshBasicMaterial({ color: 0xf4c430 }),
    stripeWhite: new THREE.MeshBasicMaterial({ color: 0xdbeafe }),
    neonCyan: new THREE.MeshBasicMaterial({ color: 0x00f0ff }),
    neonPink: new THREE.MeshBasicMaterial({ color: 0xff2e97 }),
    monumentCore: new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x00f0ff,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.5,
    }),
  };

  // Base terrain below raised roads
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(CITY_LAYOUT.worldRadius, 72),
    materials.ground
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = CITY_LAYOUT.groundY;
  ground.receiveShadow = true;
  ground.name = 'city_base_terrain';
  roadsGroup.add(ground);

  // Central roundabout plaza
  buildCentralPlaza(roadsGroup, colliders, materials);

  // Circular rings
  for (const ring of CITY_LAYOUT.rings) {
    buildCircularRing(roadsGroup, ring, materials);
  }

  // Radial avenues
  for (const avenue of CITY_LAYOUT.avenues) {
    buildRadialAvenue(roadsGroup, avenue, materials);
  }

  // Crosswalks
  buildCrosswalks(roadsGroup, materials);

  scene.add(roadsGroup);
  return roadsGroup;
}
