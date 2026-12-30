// city.js - Full replacement for Neon Vice Round 19
// Upgrades: Real organic street layout — staggered avenues, S-curve boulevards,
//           roundabouts with islands, and curved minimap ribbons (no concentric rings).
// Preserves: Exact colliders, 3D roof clearance, parking lot (X=27), gun shop, NVPD station.

window.NeonViceCity = (function () {
  const colliders = [];
  const roads = [];
  const curvedRoads = [];
  const bounds = { minX: -460, maxX: 460, minZ: -460, maxZ: 460 };
  const water = { x: 340, z: 0, w: 220, d: 880 };

  const npcCurbSpawn = { x: -11.2, z: 12 };
  const parkingLot = { x: 27, z: 18, w: 18, d: 26 };
  const gunShop = { x: -34, z: 42, w: 22, h: 9, d: 18, counterX: -39, counterZ: 42 };
  const policeStation = { x: -64, z: -72, w: 32, h: 15, d: 24, doorX: -46, doorZ: -72 };
  const policeLot = { x: -26, z: -72, w: 24, d: 24 };

  const dynamicLights = {
    windowMaterials: [],
    lampBulbMaterials: [],
    stripMaterials: [],
    pointLights: []
  };

  let seed = 4219;
  function rand() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function makeSignTexture(THREE, text, bgColor, fgColor) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = fgColor;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 500, 116);
    ctx.fillStyle = fgColor;
    ctx.font = 'bold 56px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 66);
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  function makeBuildingTexturePair(THREE, baseColor, trimColor, winColors, cols, rows, localSeed) {
    let s = localSeed >>> 0;
    function r() {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    }

    const w = 256, h = 512;
    const diffCanvas = document.createElement('canvas');
    diffCanvas.width = w; diffCanvas.height = h;
    const dCtx = diffCanvas.getContext('2d');

    const emisCanvas = document.createElement('canvas');
    emisCanvas.width = w; emisCanvas.height = h;
    const eCtx = emisCanvas.getContext('2d');

    dCtx.fillStyle = baseColor;
    dCtx.fillRect(0, 0, w, h);
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, w, h);

    dCtx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let x = 0; x < w; x += Math.floor(w / cols)) dCtx.fillRect(x, 0, 2, h);

    const cellW = w / cols, cellH = h / rows;
    const padX = cellW * 0.18, padY = cellH * 0.24;

    for (let row = 0; row < rows; row++) {
      dCtx.fillStyle = 'rgba(255,255,255,0.06)';
      dCtx.fillRect(0, row * cellH, w, 3);
      dCtx.fillStyle = 'rgba(0,0,0,0.22)';
      dCtx.fillRect(0, row * cellH + 3, w, 2);

      for (let col = 0; col < cols; col++) {
        const wx = col * cellW + padX, wy = row * cellH + padY;
        const ww = cellW - padX * 2, wh = cellH - padY * 2;
        dCtx.fillStyle = '#090d16';
        dCtx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);

        if (r() < 0.42) {
          const color = winColors[Math.floor(r() * winColors.length)];
          dCtx.fillStyle = color; dCtx.fillRect(wx, wy, ww, wh);
          eCtx.fillStyle = color; eCtx.fillRect(wx, wy, ww, wh);
          dCtx.fillStyle = 'rgba(10,14,24,0.6)'; dCtx.fillRect(wx + ww * 0.48, wy, Math.max(1, ww * 0.06), wh);
          eCtx.fillStyle = 'rgba(0,0,0,0.6)'; eCtx.fillRect(wx + ww * 0.48, wy, Math.max(1, ww * 0.06), wh);
        } else {
          dCtx.fillStyle = r() < 0.5 ? '#121b2e' : '#18243b';
          dCtx.fillRect(wx, wy, ww, wh);
          dCtx.fillStyle = 'rgba(120,180,255,0.08)';
          dCtx.fillRect(wx, wy, ww * 0.45, wh);
        }
        dCtx.fillStyle = trimColor; dCtx.globalAlpha = 0.32;
        dCtx.fillRect(wx - 2, wy + wh + 1, ww + 4, 2);
        dCtx.globalAlpha = 1.0;
      }
    }

    const map = new THREE.CanvasTexture(diffCanvas);
    map.wrapS = map.wrapT = THREE.RepeatWrapping; map.needsUpdate = true;
    const emissiveMap = new THREE.CanvasTexture(emisCanvas);
    emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping; emissiveMap.needsUpdate = true;
    return { map, emissiveMap };
  }

  function addSolidBox(THREE, group, x, y, z, w, h, d, mat, topYOverride) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    group.add(mesh);
    const topY = topYOverride !== undefined ? topYOverride : y + h * 0.5;
    colliders.push({ x, z, halfW: w * 0.5, halfD: d * 0.5, w, d, bottomY: y - h * 0.5, topY });
    return mesh;
  }

  function addStreetLamp(THREE, group, x, z, dirX, bulbMat, poleMat) {
    const poleH = 8.4;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, poleH, 6), poleMat);
    pole.position.set(x, poleH * 0.5, z); group.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.16), poleMat);
    arm.position.set(x + dirX * 1.0, poleH, z); group.add(arm);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.45), bulbMat);
    bulb.position.set(x + dirX * 1.85, poleH - 0.14, z); group.add(bulb);
  }

  function addRoadRibbon(THREE, group, points, width, roadMat, dashMat) {
    const sampled = [];
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i], b = points[i + 1];
      const dist = Math.hypot(b.x - a.x, b.z - a.z);
      const steps = Math.max(1, Math.ceil(dist / 16));
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        sampled.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
      }
    }
    sampled.push(points[points.length - 1]);
    curvedRoads.push(sampled);

    for (let i = 0; i < sampled.length - 1; i++) {
      const p0 = sampled[i], p1 = sampled[i + 1];
      const dx = p1.x - p0.x, dz = p1.z - p0.z;
      const len = Math.hypot(dx, dz);
      if (len < 0.5) continue;
      const angle = Math.atan2(dx, dz);
      const seg = new THREE.Mesh(new THREE.PlaneGeometry(width, len + 1.4), roadMat);
      seg.rotation.x = -Math.PI * 0.5;
      seg.rotation.z = -angle;
      seg.position.set((p0.x + p1.x) * 0.5, 0.015, (p0.z + p1.z) * 0.5);
      group.add(seg);

      if (dashMat && i % 2 === 0 && len > 6) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.36, Math.min(7, len * 0.55)), dashMat);
        dash.rotation.x = -Math.PI * 0.5;
        dash.rotation.z = -angle;
        dash.position.set((p0.x + p1.x) * 0.5, 0.028, (p0.z + p1.z) * 0.5);
        group.add(dash);
      }
    }
  }

  function addRoundabout(THREE, group, cx, cz, outerR, innerR, roadMat, islandMat, trimMat) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(innerR, outerR, 32), roadMat);
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.set(cx, 0.02, cz);
    group.add(ring);

    const island = new THREE.Mesh(new THREE.CylinderGeometry(innerR * 0.9, innerR, 0.45, 24), islandMat);
    island.position.set(cx, 0.22, cz);
    group.add(island);

    const rim = new THREE.Mesh(new THREE.RingGeometry(innerR * 0.94, innerR * 1.04, 24), trimMat);
    rim.rotation.x = -Math.PI * 0.5;
    rim.position.set(cx, 0.46, cz);
    group.add(rim);

    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      pts.push({ x: cx + Math.cos(a) * ((outerR + innerR) * 0.5), z: cz + Math.sin(a) * ((outerR + innerR) * 0.5) });
    }
    curvedRoads.push(pts);
  }

  function getGroundHeight(x, z, currentY) {
    let highest = 0;
    for (const c of colliders) {
      if (Math.abs(x - c.x) <= c.halfW + 0.6 && Math.abs(z - c.z) <= c.halfD + 0.6) {
        if (currentY >= c.topY - 2.2 && c.topY > highest) highest = c.topY;
      }
    }
    return highest;
  }

  function resolve3DCollisions(pos, radius, height) {
    let hit = false;
    const h = height || 2.0;
    const footY = pos.y || 0;
    const headY = footY + h;

    if (pos.x < bounds.minX + radius) { pos.x = bounds.minX + radius; hit = true; }
    if (pos.x > bounds.maxX - radius) { pos.x = bounds.maxX - radius; hit = true; }
    if (pos.z < bounds.minZ + radius) { pos.z = bounds.minZ + radius; hit = true; }
    if (pos.z > bounds.maxZ - radius) { pos.z = bounds.maxZ - radius; hit = true; }

    for (const c of colliders) {
      if (c.topY <= 1.2) continue;
      if (footY >= c.topY - 0.4) continue;
      if (headY <= (c.bottomY || 0)) continue;

      const closestX = Math.max(c.x - c.halfW, Math.min(pos.x, c.x + c.halfW));
      const closestZ = Math.max(c.z - c.halfD, Math.min(pos.z, c.z + c.halfD));
      const dx = pos.x - closestX, dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        hit = true;
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          pos.x += (dx / dist) * (radius - dist);
          pos.z += (dz / dist) * (radius - dist);
        } else {
          pos.x += radius;
        }
      }
    }
    return hit;
  }

  function update(timeOfDayHours) {
    const hour = ((timeOfDayHours % 24) + 24) % 24;
    let nightFactor = 0.45;
    if (hour >= 19 || hour < 6) nightFactor = 1.0;
    else if (hour >= 17.5 && hour < 19) nightFactor = 0.45 + ((hour - 17.5) / 1.5) * 0.55;
    else if (hour >= 6 && hour < 7.5) nightFactor = 1.0 - ((hour - 6) / 1.5) * 0.55;

    for (const mat of dynamicLights.windowMaterials) mat.emissiveIntensity = 0.35 + nightFactor * 0.85;
    for (const mat of dynamicLights.stripMaterials) mat.opacity = 0.55 + nightFactor * 0.45;
    for (const item of dynamicLights.pointLights) {
      item.light.intensity = item.baseIntensity * (item.alwaysOn ? (0.75 + nightFactor * 0.35) : nightFactor);
    }
  }

  function init(scene, THREE) {
    colliders.length = 0;
    roads.length = 0;
    curvedRoads.length = 0;
    dynamicLights.windowMaterials.length = 0;
    dynamicLights.lampBulbMaterials.length = 0;
    dynamicLights.stripMaterials.length = 0;
    dynamicLights.pointLights.length = 0;
    seed = 4219;

    const cityGroup = new THREE.Group();

    const groundMat = new THREE.MeshStandardMaterial({ color: 0x121626, roughness: 0.92, metalness: 0.06 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000), groundMat);
    ground.rotation.x = -Math.PI * 0.5; ground.position.y = -0.06;
    cityGroup.add(ground);

    const roadXCoords = [-300, -150, 0, 150];
    const roadZCoords = [-300, -150, 0, 150, 300];
    const roadWidth = 18;
    const halfRoad = roadWidth * 0.5;

    const roadMat = new THREE.MeshStandardMaterial({ color: 0x1c202e, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    const interMat = new THREE.MeshStandardMaterial({ color: 0x222738, roughness: 0.88, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 });
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xffbe0b });
    const walkMat = new THREE.MeshStandardMaterial({ color: 0x2c3246, roughness: 0.82 });
    const islandMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 });
    const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.4 });
    const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfff1c4 });
    dynamicLights.lampBulbMaterials.push(lampBulbMat);

    // Core avenues (kept for traffic & minimap compatibility)
    const zBreaks = [-430, ...roadZCoords, 430];
    for (const rx of roadXCoords) {
      roads.push({ x: rx, z: 0, w: roadWidth, d: 860 });
      for (let i = 0; i < zBreaks.length - 1; i++) {
        const z0 = zBreaks[i], z1 = zBreaks[i + 1];
        const segStart = z0 + (roadZCoords.includes(z0) ? halfRoad : 0);
        const segEnd = z1 - (roadZCoords.includes(z1) ? halfRoad : 0);
        const segLen = segEnd - segStart;
        if (segLen > 2) {
          const seg = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth, segLen), roadMat);
          seg.rotation.x = -Math.PI * 0.5; seg.position.set(rx, 0.01, (segStart + segEnd) * 0.5);
          cityGroup.add(seg);
          for (let z = segStart + 10; z < segEnd - 6; z += 24) {
            const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 8), lineMat);
            dash.rotation.x = -Math.PI * 0.5; dash.position.set(rx, 0.025, z);
            cityGroup.add(dash);
          }
          for (const side of [-1, 1]) {
            const sw = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, segLen), walkMat);
            sw.position.set(rx + side * (halfRoad + 1.7), 0.05, (segStart + segEnd) * 0.5);
            cityGroup.add(sw);
            if (Math.abs(rx) <= 150) {
              for (let lz = segStart + 18; lz < segEnd - 12; lz += 54) {
                addStreetLamp(THREE, cityGroup, rx + side * (halfRoad + 2.5), lz, -side, lampBulbMat, lampPoleMat);
              }
            }
          }
        }
      }
    }

    const xBreaks = [-430, ...roadXCoords, 230];
    for (const rz of roadZCoords) {
      roads.push({ x: -100, z: rz, w: 660, d: roadWidth });
      for (let i = 0; i < xBreaks.length - 1; i++) {
        const x0 = xBreaks[i], x1 = xBreaks[i + 1];
        const segStart = x0 + (roadXCoords.includes(x0) ? halfRoad : 0);
        const segEnd = x1 - (roadXCoords.includes(x1) ? halfRoad : 0);
        const segLen = segEnd - segStart;
        if (segLen > 2) {
          const seg = new THREE.Mesh(new THREE.PlaneGeometry(segLen, roadWidth), roadMat);
          seg.rotation.x = -Math.PI * 0.5; seg.position.set((segStart + segEnd) * 0.5, 0.01, rz);
          cityGroup.add(seg);
          for (let x = segStart + 10; x < segEnd - 6; x += 24) {
            const dash = new THREE.Mesh(new THREE.PlaneGeometry(8, 0.42), lineMat);
            dash.rotation.x = -Math.PI * 0.5; dash.position.set(x, 0.025, rz);
            cityGroup.add(dash);
          }
        }
      }
    }

    for (const rx of roadXCoords) {
      for (const rz of roadZCoords) {
        const tile = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth, roadWidth), interMat);
        tile.rotation.x = -Math.PI * 0.5; tile.position.set(rx, 0.012, rz);
        cityGroup.add(tile);
      }
    }

    // Organic S-curve boulevards + coastal scenic drive (no concentric rings)
    const coastCurve = [];
    for (let z = -390; z <= 390; z += 26) {
      coastCurve.push({ x: 152 + Math.sin(z * 0.013) * 24, z });
    }
    addRoadRibbon(THREE, cityGroup, coastCurve, 15, roadMat, lineMat);

    const uptownCurve = [];
    for (let x = -400; x <= 160; x += 28) {
      uptownCurve.push({ x, z: -225 + Math.cos(x * 0.012) * 34 });
    }
    addRoadRibbon(THREE, cityGroup, uptownCurve, 14, roadMat, lineMat);

    const harborBypass = [
      { x: -340, z: 320 },
      { x: -210, z: 245 },
      { x: -75, z: 265 },
      { x: 65, z: 185 },
      { x: 158, z: 95 }
    ];
    addRoadRibbon(THREE, cityGroup, harborBypass, 14, roadMat, lineMat);

    const westCut = [
      { x: -360, z: -120 },
      { x: -255, z: -45 },
      { x: -165, z: 35 },
      { x: -85, z: 118 }
    ];
    addRoadRibbon(THREE, cityGroup, westCut, 13, roadMat, null);

    // Real traffic roundabouts with islands
    const roundTrimMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });
    addRoundabout(THREE, cityGroup, -150, 0, 27, 11.5, roadMat, islandMat, roundTrimMat);
    addRoundabout(THREE, cityGroup, 0, -150, 26, 11, roadMat, islandMat, roundTrimMat);
    addRoundabout(THREE, cityGroup, -150, 150, 25, 10.5, roadMat, islandMat, roundTrimMat);

    // Shared street & landmark PointLights
    const streetLightCoords = [
      { x: 0, z: 0, color: 0xffe4a3, intensity: 2.2, dist: 55, alwaysOn: false },
      { x: 0, z: 150, color: 0xffe4a3, intensity: 2.0, dist: 52, alwaysOn: false },
      { x: 0, z: -150, color: 0xffe4a3, intensity: 2.0, dist: 52, alwaysOn: false },
      { x: -150, z: 0, color: 0xffe4a3, intensity: 2.0, dist: 52, alwaysOn: false },
      { x: 150, z: 0, color: 0xffe4a3, intensity: 2.0, dist: 52, alwaysOn: false },
      { x: parkingLot.x, z: parkingLot.z, color: 0x67e8f9, intensity: 2.1, dist: 42, alwaysOn: false }
    ];
    for (const cfg of streetLightCoords) {
      const pl = new THREE.PointLight(cfg.color, cfg.intensity, cfg.dist, 1.5);
      pl.position.set(cfg.x, 9.5, cfg.z);
      cityGroup.add(pl);
      dynamicLights.pointLights.push({ light: pl, baseIntensity: cfg.intensity, alwaysOn: cfg.alwaysOn });
    }

    // 1. Parking Lot
    const lotMat = new THREE.MeshStandardMaterial({ color: 0x252b3d, roughness: 0.9 });
    const lotPad = new THREE.Mesh(new THREE.PlaneGeometry(parkingLot.w, parkingLot.d), lotMat);
    lotPad.rotation.x = -Math.PI * 0.5; lotPad.position.set(parkingLot.x, 0.02, parkingLot.z);
    cityGroup.add(lotPad);

    const stallMat = new THREE.MeshBasicMaterial({ color: 0xffbe0b });
    for (const dx of [-5, 0, 5]) {
      const bayLine = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 11), stallMat);
      bayLine.rotation.x = -Math.PI * 0.5; bayLine.position.set(parkingLot.x + dx, 0.035, parkingLot.z);
      cityGroup.add(bayLine);
    }
    const lotSign = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 2.1), new THREE.MeshBasicMaterial({ map: makeSignTexture(THREE, 'PARKING', '#0b1320', '#00f5d4'), side: THREE.DoubleSide }));
    lotSign.rotation.y = -Math.PI * 0.5; lotSign.position.set(parkingLot.x + parkingLot.w * 0.5, 3.8, parkingLot.z);
    cityGroup.add(lotSign);

    // 2. Walk-In 3D Gun Shop Interior
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x2b171d, roughness: 0.72, metalness: 0.25 });
    const innerFloorMat = new THREE.MeshStandardMaterial({ color: 0x1a1d29, roughness: 0.6 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x190d12, roughness: 0.8 });
    const wallT = 0.9, gx = gunShop.x, gz = gunShop.z, gw = gunShop.w, gh = gunShop.h, gd = gunShop.d;

    const gunFloor = new THREE.Mesh(new THREE.PlaneGeometry(gw, gd), innerFloorMat);
    gunFloor.rotation.x = -Math.PI * 0.5; gunFloor.position.set(gx, 0.03, gz); cityGroup.add(gunFloor);
    const gunRoof = new THREE.Mesh(new THREE.BoxGeometry(gw + 0.8, 0.7, gd + 0.8), roofMat);
    gunRoof.position.set(gx, gh + 0.35, gz); cityGroup.add(gunRoof);

    const shopPanelMat = new THREE.MeshBasicMaterial({ color: 0xfff3d1 });
    for (const offsetZ of [-4.2, 4.2]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.16, 1.1), shopPanelMat);
      panel.position.set(gx - 1.2, gh - 0.18, gz + offsetZ); cityGroup.add(panel);
    }
    const gunShopLight = new THREE.PointLight(0xffdca8, 3.6, 26, 1.4);
    gunShopLight.position.set(gx, gh - 1.6, gz); cityGroup.add(gunShopLight);
    dynamicLights.pointLights.push({ light: gunShopLight, baseIntensity: 3.6, alwaysOn: true });

    const gunNeonTrim = new THREE.Mesh(new THREE.BoxGeometry(gw + 1.1, 0.28, gd + 1.1), new THREE.MeshBasicMaterial({ color: 0xff2a4b }));
    gunNeonTrim.position.set(gx, gh + 0.75, gz); cityGroup.add(gunNeonTrim);
    const gunAwning = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 8.6), new THREE.MeshStandardMaterial({ color: 0x3b121b, roughness: 0.7 }));
    gunAwning.position.set(gx + gw * 0.5 + 1.1, 4.7, gz); cityGroup.add(gunAwning);

    addSolidBox(THREE, cityGroup, gx - gw * 0.5 + wallT * 0.5, gh * 0.5, gz, wallT, gh, gd, wallMat, gh + 0.7);
    addSolidBox(THREE, cityGroup, gx, gh * 0.5, gz - gd * 0.5 + wallT * 0.5, gw, gh, wallT, wallMat, gh + 0.7);
    addSolidBox(THREE, cityGroup, gx, gh * 0.5, gz + gd * 0.5 - wallT * 0.5, gw, gh, wallT, wallMat, gh + 0.7);
    const wingD = (gd - 6) * 0.5;
    addSolidBox(THREE, cityGroup, gx + gw * 0.5 - wallT * 0.5, gh * 0.5, gz - (3 + wingD * 0.5), wallT, gh, wingD, wallMat, gh + 0.7);
    addSolidBox(THREE, cityGroup, gx + gw * 0.5 - wallT * 0.5, gh * 0.5, gz + (3 + wingD * 0.5), wallT, gh, wingD, wallMat, gh + 0.7);
    const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(wallT, gh - 4.4, 6), wallMat);
    doorHeader.position.set(gx + gw * 0.5 - wallT * 0.5, 4.4 + (gh - 4.4) * 0.5, gz); cityGroup.add(doorHeader);

    const gunSign = new THREE.Mesh(new THREE.PlaneGeometry(13, 3.0), new THREE.MeshBasicMaterial({ map: makeSignTexture(THREE, 'GUN SHOP', '#2a0910', '#ff2a4b'), side: THREE.DoubleSide }));
    gunSign.rotation.y = Math.PI * 0.5; gunSign.position.set(gx + gw * 0.5 + 0.15, gh - 1.4, gz); cityGroup.add(gunSign);

    const counterMat = new THREE.MeshStandardMaterial({ color: 0x3b232a, roughness: 0.5 });
    addSolidBox(THREE, cityGroup, gunShop.counterX, 0.6, gunShop.counterZ, 1.4, 1.2, 8.5, counterMat, 1.2);
    const counterNeon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 8.4), new THREE.MeshBasicMaterial({ color: 0xff2a4b }));
    counterNeon.position.set(gunShop.counterX + 0.72, 1.15, gunShop.counterZ); cityGroup.add(counterNeon);

    const rackMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });
    const gunPropMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 });
    for (const side of [-1, 1]) {
      const rz = gz + side * (gd * 0.5 - 1.1);
      const board = new THREE.Mesh(new THREE.BoxGeometry(10, 2.4, 0.18), new THREE.MeshStandardMaterial({ color: 0x111827 }));
      board.position.set(gx - 1, 2.4, rz); cityGroup.add(board);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.12, 0.24), rackMat);
      frame.position.set(gx - 1, 3.65, rz); cityGroup.add(frame);
      for (let g = -3; g <= 3; g += 2) {
        const rifle = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.22, 0.14), gunPropMat);
        rifle.position.set(gx - 1 + g, 2.4, rz - side * 0.14); cityGroup.add(rifle);
      }
    }

    const clerk = new THREE.Group();
    const cBody = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.1, 0.34), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
    cBody.position.y = 1.05; clerk.add(cBody);
    const cHead = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), new THREE.MeshStandardMaterial({ color: 0xe0ac69 }));
    cHead.position.y = 1.82; clerk.add(cHead);
    clerk.position.set(gunShop.counterX - 1.4, 0, gunShop.counterZ); cityGroup.add(clerk);

    // 3. Police Station + Cop Lot
    const copLotPad = new THREE.Mesh(new THREE.PlaneGeometry(policeLot.w, policeLot.d), lotMat);
    copLotPad.rotation.x = -Math.PI * 0.5; copLotPad.position.set(policeLot.x, 0.02, policeLot.z); cityGroup.add(copLotPad);

    const pdTexPair = makeBuildingTexturePair(THREE, '#16243d', '#38bdf8', ['#7dd3fc', '#e0f2fe'], 6, 4, 991);
    const pdMat = new THREE.MeshStandardMaterial({ map: pdTexPair.map, emissive: 0xffffff, emissiveMap: pdTexPair.emissiveMap, emissiveIntensity: 0.75, roughness: 0.55, metalness: 0.3 });
    dynamicLights.windowMaterials.push(pdMat);
    const pdRoofMat = new THREE.MeshStandardMaterial({ color: 0x0f1a2e, roughness: 0.78 });
    addSolidBox(THREE, cityGroup, policeStation.x, policeStation.h * 0.5, policeStation.z, policeStation.w, policeStation.h, policeStation.d, [pdMat, pdMat, pdRoofMat, pdRoofMat, pdMat, pdMat], policeStation.h + 0.5);

    const pdTrim = new THREE.Mesh(new THREE.BoxGeometry(policeStation.w + 0.9, 0.5, policeStation.d + 0.9), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    pdTrim.position.set(policeStation.x, policeStation.h + 0.25, policeStation.z); cityGroup.add(pdTrim);
    const pdAwning = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.35, 11), new THREE.MeshStandardMaterial({ color: 0x0c1b33, roughness: 0.6 }));
    pdAwning.position.set(policeStation.x + policeStation.w * 0.5 + 1.4, 4.4, policeStation.z); cityGroup.add(pdAwning);
    const pdDoorLight = new THREE.PointLight(0x38bdf8, 3.0, 28, 1.4);
    pdDoorLight.position.set(policeStation.doorX + 2, 4.2, policeStation.doorZ); cityGroup.add(pdDoorLight);
    dynamicLights.pointLights.push({ light: pdDoorLight, baseIntensity: 3.0, alwaysOn: true });

    const pdSign = new THREE.Mesh(new THREE.PlaneGeometry(15, 3.6), new THREE.MeshBasicMaterial({ map: makeSignTexture(THREE, 'NVPD STATION', '#081b33', '#38bdf8'), side: THREE.DoubleSide }));
    pdSign.rotation.y = Math.PI * 0.5; pdSign.position.set(policeStation.x + policeStation.w * 0.5 + 0.25, policeStation.h - 1.8, policeStation.z); cityGroup.add(pdSign);
    const pdPad = new THREE.Mesh(new THREE.RingGeometry(2.2, 3.4, 24), new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }));
    pdPad.rotation.x = -Math.PI * 0.5; pdPad.position.set(policeStation.doorX, 0.08, policeStation.doorZ); cityGroup.add(pdPad);

    // Beach & Ocean
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xd9b88c, roughness: 0.95 });
    const beach = new THREE.Mesh(new THREE.PlaneGeometry(76, 880), sandMat);
    beach.rotation.x = -Math.PI * 0.5; beach.position.set(198, -0.02, 0); cityGroup.add(beach);
    const waterMat = new THREE.MeshStandardMaterial({ color: 0x0a4f78, emissive: 0x004e64, emissiveIntensity: 0.35, roughness: 0.15, metalness: 0.72 });
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(water.w, water.d), waterMat);
    ocean.rotation.x = -Math.PI * 0.5; ocean.position.set(water.x, -0.03, water.z); cityGroup.add(ocean);

    // 4. Upgraded City Buildings
    const bldgThemes = [
      { base: '#1d2340', trim: '#ff2a85', wins: ['#ffe699', '#ffd166', '#ff99c8'], roof: 0x161a30 },
      { base: '#261d45', trim: '#00f5d4', wins: ['#a0f0ed', '#ffe699', '#72efdd'], roof: 0x1c1533 },
      { base: '#182b4d', trim: '#ffbe0b', wins: ['#ffe699', '#e0f2fe', '#fcd34d'], roof: 0x122038 },
      { base: '#2e3147', trim: '#9b5de5', wins: ['#e9d5ff', '#ffe699', '#bae6fd'], roof: 0x222436 }
    ];
    const facadeMats = bldgThemes.map((t, i) => {
      const pair = makeBuildingTexturePair(THREE, t.base, t.trim, t.wins, 4, 8, 1200 + i * 337);
      const mat = new THREE.MeshStandardMaterial({ map: pair.map, emissive: 0xffffff, emissiveMap: pair.emissiveMap, emissiveIntensity: 0.75, roughness: 0.62, metalness: 0.25 });
      dynamicLights.windowMaterials.push(mat);
      return mat;
    });
    const roofMats = bldgThemes.map(t => new THREE.MeshStandardMaterial({ color: t.roof, roughness: 0.85, metalness: 0.12 }));
    const podiumMat = new THREE.MeshStandardMaterial({ color: 0x181d2c, roughness: 0.78, metalness: 0.2 });
    const hvacMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7, metalness: 0.35 });
    const tankMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.4 });
    const stripMats = [
      new THREE.MeshBasicMaterial({ color: 0xff2a85, transparent: true, opacity: 0.85 }),
      new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.85 }),
      new THREE.MeshBasicMaterial({ color: 0xffbe0b, transparent: true, opacity: 0.85 }),
      new THREE.MeshBasicMaterial({ color: 0x9b5de5, transparent: true, opacity: 0.85 })
    ];
    dynamicLights.stripMaterials.push(...stripMats);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2a4b });

    function addBuilding(x, z, w, h, d, idx) {
      const tIdx = idx % bldgThemes.length;
      const sideMat = facadeMats[tIdx], topMat = roofMats[tIdx], stripMat = stripMats[tIdx];
      let topY = h + 1.05;
      if (h > 36) topY += 6 + rand() * 10;

      addSolidBox(THREE, cityGroup, x, h * 0.5, z, w, h, d, [sideMat, sideMat, topMat, topMat, sideMat, sideMat], topY);

      const baseH = Math.min(4.2, h * 0.22);
      const podium = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, baseH, d + 0.7), podiumMat);
      podium.position.set(x, baseH * 0.5, z); cityGroup.add(podium);
      const awning = new THREE.Mesh(new THREE.BoxGeometry(w + 1.1, 0.28, d + 1.1), stripMat);
      awning.position.set(x, baseH + 0.14, z); cityGroup.add(awning);

      const cornerStripGeo = new THREE.BoxGeometry(0.24, h - baseH, 0.24);
      const s1 = new THREE.Mesh(cornerStripGeo, stripMat); s1.position.set(x + w * 0.5 + 0.1, baseH + (h - baseH) * 0.5, z + d * 0.5 + 0.1);
      const s2 = new THREE.Mesh(cornerStripGeo, stripMat); s2.position.set(x - w * 0.5 - 0.1, baseH + (h - baseH) * 0.5, z - d * 0.5 - 0.1);
      cityGroup.add(s1, s2);

      const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, 0.85, d + 0.9), topMat);
      parapet.position.set(x, h + 0.4, z); cityGroup.add(parapet);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 1.15, 0.35, d + 1.15), stripMat);
      trim.position.set(x, h + 0.88, z); cityGroup.add(trim);

      let detailY = h + 0.85;
      if (h > 36) {
        const tierW = w * 0.68, tierD = d * 0.68, tierH = topY - (h + 1.05);
        const tier = new THREE.Mesh(new THREE.BoxGeometry(tierW, tierH, tierD), [sideMat, sideMat, topMat, topMat, sideMat, sideMat]);
        tier.position.set(x, detailY + tierH * 0.5, z); cityGroup.add(tier);
        const tierTrim = new THREE.Mesh(new THREE.BoxGeometry(tierW + 0.5, 0.3, tierD + 0.5), stripMat);
        tierTrim.position.set(x, detailY + tierH + 0.15, z); cityGroup.add(tierTrim);
        detailY += tierH + 0.3;
      }

      const detailRoll = rand();
      const ac = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.8, 2.4), hvacMat);
      ac.position.set(x - w * 0.16, detailY + 0.9, z - d * 0.12); cityGroup.add(ac);
      if (detailRoll > 0.45) {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 2.8, 8), tankMat);
        tank.position.set(x + w * 0.18, detailY + 1.4, z + d * 0.14); cityGroup.add(tank);
      }
      if (h > 44 || detailRoll > 0.72) {
        const mastH = 6 + rand() * 9;
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, mastH, 6), hvacMat);
        mast.position.set(x, detailY + mastH * 0.5, z); cityGroup.add(mast);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 6), beaconMat);
        beacon.position.set(x, detailY + mastH + 0.2, z); cityGroup.add(beacon);
      }
    }

    function overlapsZone(cx, cz, zone, pad) {
      return Math.abs(cx - zone.x) < zone.w * 0.5 + pad && Math.abs(cz - zone.z) < zone.d * 0.5 + pad;
    }

    function nearRoundabout(cx, cz) {
      for (const [rx, rz] of [[-150, 0], [0, -150], [-150, 150]]) {
        if (Math.hypot(cx - rx, cz - rz) < 35) return true;
      }
      return false;
    }

    const blockCentersX = [-375, -225, -75, 75];
    const blockCentersZ = [-375, -225, -75, 75, 225, 375];
    let bIdx = 0;

    for (const bx of blockCentersX) {
      for (const bz of blockCentersZ) {
        const distCenter = Math.hypot(bx, bz);
        const maxH = distCenter < 180 ? 78 : distCenter < 300 ? 52 : 34;
        for (const ox of [-30, 30]) {
          for (const oz of [-30, 30]) {
            const cx = bx + ox + (rand() - 0.5) * 8;
            const cz = bz + oz + (rand() - 0.5) * 8;
            if (Math.abs(cx) < 38 && cz > -35 && cz < 55) continue;
            if (nearRoundabout(cx, cz)) continue;
            if (overlapsZone(cx, cz, parkingLot, 28)) continue;
            if (overlapsZone(cx, cz, gunShop, 28)) continue;
            if (overlapsZone(cx, cz, policeStation, 32)) continue;
            if (overlapsZone(cx, cz, policeLot, 30)) continue;
            addBuilding(cx, cz, 26 + rand() * 18, 16 + rand() * (maxH - 16), 26 + rand() * 18, bIdx++);
          }
        }
      }
    }

    for (let z = -340; z <= 340; z += 110) {
      if (Math.abs(z - parkingLot.z) < 42) continue;
      addBuilding(186 + Math.sin(z * 0.013) * 14, z + 38, 22, 24 + rand() * 20, 22, bIdx++);
    }

    update(10);
    scene.add(cityGroup);
    window.__NVCITY_LOADED__ = true;
    return cityGroup;
  }

  return { init, update, getGroundHeight, resolve3DCollisions, colliders, bounds, roads, curvedRoads, water, npcCurbSpawn, parkingLot, gunShop, policeStation, policeLot };
})();
