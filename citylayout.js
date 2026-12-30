// city-layout.js — Neon Vice Single Source of Truth
// Defines circular rings, radial avenues, reserved landmark zones
// (Spawn Parking Lot, Gun Shop, Police Station), collision helpers, and AI waypoints.

export const CITY_LAYOUT = {
  worldRadius: 215,
  plazaRadius: 22,

  // Elevation constants (prevents flat-tile Z-fighting)
  groundY: 0,
  roadHeight: 0.14,
  curbHeight: 0.28,
  curbWidth: 2.2,
  buildingPadding: 4.5, // guaranteed clearance between sidewalk edge and any building

  // Concentric circular roads
  rings: [
    { name: 'inner', radius: 48, width: 14, lanes: 2, speedLimit: 18 },
    { name: 'outer', radius: 132, width: 16, lanes: 2, speedLimit: 28 },
  ],

  // 4 radial avenues connecting central plaza -> inner ring -> outer ring
  avenues: [
    { name: 'east',  angle: 0,            startR: 22, endR: 152, width: 13 },
    { name: 'north', angle: Math.PI / 2,  startR: 22, endR: 152, width: 13 },
    { name: 'west',  angle: Math.PI,      startR: 22, endR: 152, width: 13 },
    { name: 'south', angle: -Math.PI / 2, startR: 22, endR: 152, width: 13 },
  ],

  // Reserved rectangular landmark pads positioned cleanly in open quadrants
  // between the inner (r=48) and outer (r=132) rings.
  // Procedural buildings and props will strictly avoid these boxes.
  landmarks: {
    // Spawn Parking Lot (NE quadrant) — lateral 2-car bay layout facing the avenue
    spawnParking: {
      id: 'spawnParking',
      label: 'Spawn Parking Lot',
      x: 68,
      z: 36,
      width: 24,
      depth: 14,
      padding: 4.0,
      rotationY: 0,
      spots: [
        { name: 'Vice Coupe Bay',    x: 62, z: 36, heading: Math.PI / 2 },
        { name: 'Ocean Cruiser Bay', x: 74, z: 36, heading: Math.PI / 2 },
      ],
    },

    // Gun Shop (NW quadrant) — walk-in interior + front sidewalk
    gunShop: {
      id: 'gunShop',
      label: 'Ammu-Neon Gun Shop',
      x: -66,
      z: 56,
      width: 20,
      depth: 16,
      padding: 5.0,
      rotationY: Math.PI / 4,
      doorPos: { x: -58, z: 48 },
    },

    // Police Station (SW quadrant) — station footprint + front patrol parking
    policeStation: {
      id: 'policeStation',
      label: 'NVPD Precinct',
      x: -68,
      z: -56,
      width: 28,
      depth: 22,
      padding: 5.0,
      rotationY: -Math.PI / 4,
      spots: [
        { name: 'NVPD Cruiser Bay',     x: -58, z: -48, heading: -Math.PI / 4 },
        { name: 'NVPD Interceptor Bay', x: -64, z: -42, heading: -Math.PI / 4 },
      ],
    },

    // Open Plaza / Mission NPC hangout spot (SE quadrant)
    missionPlaza: {
      id: 'missionPlaza',
      label: 'Neon Square',
      x: 64,
      z: -58,
      width: 18,
      depth: 18,
      padding: 4.0,
      rotationY: 0,
    },
  },
};

/**
 * Check if point (x, z) with extra radius `pad` touches the central plaza,
 * any circular ring road, or any radial avenue (including curbs).
 */
export function isRoadBlocked(x, z, pad = 0) {
  const L = CITY_LAYOUT;
  const dist = Math.hypot(x, z);

  // Central roundabout plaza
  if (dist < L.plazaRadius + L.curbWidth + pad) return true;

  // Circular rings
  for (const ring of L.rings) {
    const half = ring.width / 2 + L.curbWidth + pad;
    if (Math.abs(dist - ring.radius) < half) return true;
  }

  // Radial avenues
  for (const av of L.avenues) {
    const dx = Math.cos(av.angle);
    const dz = Math.sin(av.angle);
    const proj = x * dx + z * dz;
    if (proj >= av.startR - pad && proj <= av.endR + pad) {
      const perp = Math.abs(-x * dz + z * dx);
      if (perp < av.width / 2 + L.curbWidth + pad) return true;
    }
  }

  return false;
}

/**
 * Check if point (x, z) falls inside any reserved landmark zone (with its padding).
 */
export function isInsideLandmark(x, z, extraPad = 0) {
  const landmarks = Object.values(CITY_LAYOUT.landmarks);
  for (const lm of landmarks) {
    const hw = lm.width / 2 + (lm.padding || 0) + extraPad;
    const hd = lm.depth / 2 + (lm.padding || 0) + extraPad;
    if (Math.abs(x - lm.x) <= hw && Math.abs(z - lm.z) <= hd) {
      return true;
    }
  }
  return false;
}

/**
 * Strict footprint check for procedural buildings.
 * Tests center, all 4 corners, and all 4 edge midpoints against roads,
 * curbs, and reserved landmark zones so zero overlap occurs.
 */
export function canPlaceBuilding(x, z, w, d, existingColliders = []) {
  const pad = CITY_LAYOUT.buildingPadding;
  const hw = w / 2 + pad;
  const hd = d / 2 + pad;

  const samplePts = [
    [x, z],
    [x - hw, z - hd], [x + hw, z - hd],
    [x - hw, z + hd], [x + hw, z + hd],
    [x - hw, z],      [x + hw, z],
    [x, z - hd],      [x, z + hd],
  ];

  // Keep inside world boundary
  const dist = Math.hypot(x, z);
  if (dist + Math.max(hw, hd) > CITY_LAYOUT.worldRadius - 6) return false;

  for (const [px, pz] of samplePts) {
    if (isRoadBlocked(px, pz, 0)) return false;
    if (isInsideLandmark(px, pz, 1.5)) return false;
  }

  // Prevent building-on-building overlap
  const minX = x - hw;
  const maxX = x + hw;
  const minZ = z - hd;
  const maxZ = z + hd;

  for (const c of existingColliders) {
    if (maxX > c.minX && minX < c.maxX && maxZ > c.minZ && minZ < c.maxZ) {
      return false;
    }
  }

  return true;
}

/**
 * Returns the surface elevation Y at world coordinate (x, z).
 * Raised roads sit at `roadHeight` (0.14); base terrain sits at 0.
 */
export function getGroundY(x, z) {
  const L = CITY_LAYOUT;
  const dist = Math.hypot(x, z);

  // Inside central plaza
  if (dist < L.plazaRadius) return L.curbHeight;

  // On any circular asphalt ring
  for (const ring of L.rings) {
    if (Math.abs(dist - ring.radius) <= ring.width / 2) {
      return L.roadHeight;
    }
  }

  // On any radial avenue asphalt
  for (const av of L.avenues) {
    const dx = Math.cos(av.angle);
    const dz = Math.sin(av.angle);
    const proj = x * dx + z * dz;
    if (proj >= av.startR && proj <= av.endR) {
      const perp = Math.abs(-x * dz + z * dx);
      if (perp <= av.width / 2) {
        return L.roadHeight;
      }
    }
  }

  return L.groundY;
}

/**
 * Check a 3D point (x, y, z) with entity radius against building/monument colliders.
 * Uses `c.height` so planes and helicopters stop cleanly instead of clipping rooftops.
 */
export function checkCollision(x, y, z, radius, colliders) {
  for (const c of colliders) {
    if (y > c.height + radius) continue; // flying safely above rooftop
    if (
      x + radius > c.minX &&
      x - radius < c.maxX &&
      z + radius > c.minZ &&
      z - radius < c.maxZ
    ) {
      return c;
    }
  }
  return null;
}

/**
 * Build smooth directional AI traffic waypoints for both circular rings.
 * Counter-clockwise outer lane & clockwise inner lane so cars don't collide head-on.
 */
export function buildWaypoints() {
  const waypoints = {};

  for (const ring of CITY_LAYOUT.rings) {
    const steps = ring.name === 'inner' ? 40 : 64;
    const laneOffset = ring.width * 0.25;

    const ccw = [];
    const cw = [];

    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      ccw.push({
        x: Math.cos(a) * (ring.radius + laneOffset),
        z: Math.sin(a) * (ring.radius + laneOffset),
        angle: a + Math.PI / 2,
        speed: ring.speedLimit,
      });

      const aRev = -a;
      cw.push({
        x: Math.cos(aRev) * (ring.radius - laneOffset),
        z: Math.sin(aRev) * (ring.radius - laneOffset),
        angle: aRev - Math.PI / 2,
        speed: ring.speedLimit,
      });
    }

    waypoints[ring.name] = ccw; // default lane
    waypoints[`${ring.name}_cw`] = cw;
  }

  return waypoints;
}

/**
 * Helper for your 2D canvas minimap so radar roads match the 3D asphalt exactly.
 */
export function getMinimapData() {
  return {
    worldRadius: CITY_LAYOUT.worldRadius,
    plazaRadius: CITY_LAYOUT.plazaRadius,
    rings: CITY_LAYOUT.rings.map((r) => ({ radius: r.radius, width: r.width })),
    avenues: CITY_LAYOUT.avenues.map((a) => ({
      angle: a.angle,
      startR: a.startR,
      endR: a.endR,
      width: a.width,
    })),
    landmarks: Object.values(CITY_LAYOUT.landmarks).map((lm) => ({
      id: lm.id,
      label: lm.label,
      x: lm.x,
      z: lm.z,
    })),
  };
}
