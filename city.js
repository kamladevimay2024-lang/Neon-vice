// city.js — Neon Vice Master City Entry Point
// Connects city-layout.js, city-roads.js, city-landmarks.js, and city-props.js.
// Complete, self-contained replacement.

import {
  CITY_LAYOUT,
  isRoadBlocked,
  canPlaceBuilding,
  getGroundY,
  checkCollision,
  buildWaypoints,
  getMinimapData,
} from './city-layout.js';
import { buildCityRoads } from './city-roads.js';
import { buildCityLandmarks } from './city-landmarks.js';
import { buildCityProps, createSkyscraperMesh } from './city-props.js';

const ACCENT_PALETTE = [
  { hex: '#00f0ff', color: 0x00f0ff },
  { hex: '#ff2e97', color: 0xff2e97 },
  { hex: '#38bdf8', color: 0x38bdf8 },
  { hex: '#f59e0b', color: 0xf59e0b },
  { hex: '#a855f7', color: 0xa855f7 },
];

const BODY_COLORS = [0x1e293b, 0x263246, 0x2c2338, 0x1a2e38, 0x322d3f];

/**
 * Deterministic PRNG so the skyline stays consistent across reloads.
 */
function createSeededRandom(seed = 20261230) {
  let state = seed % 2147483647;
  if (state <= 0) state += 2147483646;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

/**
 * Generates non-overlapping procedural skyscrapers between the inner and outer rings
 * and outside the outer ring, respecting all reserved landmark pads.
 */
function buildSkyscrapers(parent, colliders) {
  const towersGroup = new THREE.Group();
  towersGroup.name = 'neon_vice_skyline';

  const buildings = [];
  const rand = createSeededRandom(20261230);

  const bands = [
    { name: 'mid_district', radius: 90,  jitter: 14, attempts: 72, minW: 10, maxW: 17, minH: 14, maxH: 42 },
    { name: 'outer_skyline', radius: 168, jitter: 18, attempts: 96, minW: 12, maxW: 22, minH: 20, maxH: 64 },
  ];

  for (const band of bands) {
    for (let i = 0; i < band.attempts; i++) {
      const angle = (i / band.attempts) * Math.PI * 2 + (rand() - 0.5) * 0.08;
      const r = band.radius + (rand() - 0.5) * band.jitter;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;

      const w = band.minW + rand() * (band.maxW - band.minW);
      const d = band.minW + rand() * (band.maxW - band.minW);
      const h = band.minH + rand() * (band.maxH - band.minH);

      if (!canPlaceBuilding(x, z, w, d, colliders)) continue;

      const accent = ACCENT_PALETTE[Math.floor(rand() * ACCENT_PALETTE.length)];
      const bodyColor = BODY_COLORS[Math.floor(rand() * BODY_COLORS.length)];

      const mesh = createSkyscraperMesh(w, h, d, {
        accentHex: accent.hex,
        accentColor: accent.color,
        bodyColor,
      });
      mesh.position.set(x, CITY_LAYOUT.groundY, z);
      mesh.rotation.y = -angle + Math.PI / 2;
      towersGroup.add(mesh);

      const collider = {
        minX: x - w / 2,
        maxX: x + w / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
        height: h + (h >= 34 ? Math.min(9, h * 0.18) + 1.5 : 1.0),
        type: 'building',
      };
      colliders.push(collider);
      buildings.push({ mesh, collider, x, z, w, d, h });
    }
  }

  parent.add(towersGroup);
  return buildings;
}

/**
 * Main entry point called by main.js.
 */
export function buildCity(scene) {
  const cityGroup = new THREE.Group();
  cityGroup.name = 'neon_vice_city';

  const colliders = [];

  // 1. Raised 3D roads, curbs, crosswalks, central roundabout plaza, base terrain
  const roadsGroup = buildCityRoads(cityGroup, colliders);

  // 2. Hand-crafted landmarks (Spawn Parking Lot, Gun Shop, Police Station, Neon Square)
  const landmarksGroup = buildCityLandmarks(cityGroup, colliders);

  // 3. Non-overlapping procedural skyscrapers
  const buildings = buildSkyscrapers(cityGroup, colliders);

  // 4. Streetlights, palm trees, and neon billboards
  const propsGroup = buildCityProps(cityGroup, colliders);

  scene.add(cityGroup);

  const roadWaypoints = buildWaypoints();
  const minimapData = getMinimapData();

  return {
    group: cityGroup,
    roadsGroup,
    landmarksGroup,
    propsGroup,
    buildings,
    colliders,
    roadWaypoints,
    getGroundY,
    layout: CITY_LAYOUT,
    isRoadBlocked,
    checkCollision: (x, y, z, radius) => checkCollision(x, y, z, radius, colliders),
    minimapData,
    update(elapsedTime = 0, isNight = false) {
      // Gentle pulse on skyline emissive materials at night
      const targetIntensity = isNight ? 1.15 : 0.45;
      const pulse = Math.sin(elapsedTime * 2.2) * 0.12;
      for (const b of buildings) {
        const bodyMesh = b.mesh.children[0];
        if (bodyMesh && bodyMesh.material && 'emissiveIntensity' in bodyMesh.material) {
          bodyMesh.material.emissiveIntensity = targetIntensity + pulse;
        }
      }
    },
  };
}

export { CITY_LAYOUT, isRoadBlocked, getGroundY, checkCollision, getMinimapData };
