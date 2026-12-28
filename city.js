// city.js - Full replacement for Neon Vice Round 12
// Fixes: Parking lot & Rico positions off-road, adds Gun Shop + Police Station with cop lot.

window.NeonViceCity = (function () {
  const colliders = [];
  const roads = [];
  const bounds = { minX: -460, maxX: 460, minZ: -460, maxZ: 460 };
  const water = { x: 340, z: 0, w: 220, d: 880 };

  // Guaranteed off-road curb & lot coordinates
  const npcCurbSpawn = { x: -11.5, z: 12 };
  const parkingLot = { x: 29, z: 18, w: 32, d: 26 };
  const gunShop = { x: -34, z: 42, w: 24, h: 10, d: 18 };
  const policeStation = { x: -58, z: -72, w: 34, h: 16, d: 24 };
  const policeLot = { x: -24, z: -72, w: 28, d: 24 };

  let seed = 4219;
  function rand() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function init(scene, THREE) {
    colliders.length = 0;
    roads.length = 0;
    seed = 4219;

    const cityGroup = new THREE.Group();

    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x121626,
      roughness: 0.92,
      metalness: 0.06
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000), groundMat);
    ground.rotation.x = -Math.PI * 0.5;
    ground.position.y = -0.06;
    cityGroup.add(ground);

    const roadXCoords = [-300, -150, 0, 150];
    const roadZCoords = [-300, -150, 0, 150, 300];
    const roadWidth = 18;
    const halfRoad = roadWidth * 0.5;

    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x1c202e,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1
    });
    const interMat = new THREE.MeshStandardMaterial({
      color: 0x222738,
      roughness: 0.88,
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 2
    });
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xffbe0b });
    const walkMat = new THREE.MeshStandardMaterial({ color: 0x2c3246, roughness: 0.82 });

    // Non-overlapping NS road segments
    const zBreaks = [-430, ...roadZCoords, 430];
    for (const rx of roadXCoords) {
      roads.push({ x: rx, z: 0, w: roadWidth, d: 860 });

      for (let i = 0; i < zBreaks.length - 1; i++) {
        const z0 = zBreaks[i];
        const z1 = zBreaks[i + 1];
        const segStart = z0 + (roadZCoords.includes(z0) ? halfRoad : 0);
        const segEnd = z1 - (roadZCoords.includes(z1) ? halfRoad : 0);
        const segLen = segEnd - segStart;

        if (segLen > 2) {
          const seg = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth, segLen), roadMat);
          seg.rotation.x = -Math.PI * 0.5;
          seg.position.set(rx, 0.01, (segStart + segEnd) * 0.5);
          cityGroup.add(seg);

          for (let z = segStart + 10; z < segEnd - 6; z += 24) {
            const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 8), lineMat);
            dash.rotation.x = -Math.PI * 0.5;
            dash.position.set(rx, 0.025, z);
            cityGroup.add(dash);
          }

          for (const side of [-1, 1]) {
            const sw = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, segLen), walkMat);
            sw.position.set(rx + side * (halfRoad + 1.7), 0.05, (segStart + segEnd) * 0.5);
            cityGroup.add(sw);
          }
        }
      }
    }

    // Non-overlapping EW road segments
    const xBreaks = [-430, ...roadXCoords, 230];
    for (const rz of roadZCoords) {
      roads.push({ x: -100, z: rz, w: 660, d: roadWidth });

      for (let i = 0; i < xBreaks.length - 1; i++) {
        const x0 = xBreaks[i];
        const x1 = xBreaks[i + 1];
        const segStart = x0 + (roadXCoords.includes(x0) ? halfRoad : 0);
        const segEnd = x1 - (roadXCoords.includes(x1) ? halfRoad : 0);
        const segLen = segEnd - segStart;

        if (segLen > 2) {
          const seg = new THREE.Mesh(new THREE.PlaneGeometry(segLen, roadWidth), roadMat);
          seg.rotation.x = -Math.PI * 0.5;
          seg.position.set((segStart + segEnd) * 0.5, 0.01, rz);
          cityGroup.add(seg);

          for (let x = segStart + 10; x < segEnd - 6; x += 24) {
            const dash = new THREE.Mesh(new THREE.PlaneGeometry(8, 0.42), lineMat);
            dash.rotation.x = -Math.PI * 0.5;
            dash.position.set(x, 0.025, rz);
            cityGroup.add(dash);
          }
        }
      }
    }

    // Square intersection tiles
    for (const rx of roadXCoords) {
      for (const rz of roadZCoords) {
        const tile = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth, roadWidth), interMat);
        tile.rotation.x = -Math.PI * 0.5;
        tile.position.set(rx, 0.012, rz);
        cityGroup.add(tile);
      }
    }

    // --- 1. Main Spawn Parking Lot (East side of X=0 boulevard, flush with curb) ---
    const lotMat = new THREE.MeshStandardMaterial({ color: 0x252b3d, roughness: 0.9 });
    const lotPad = new THREE.Mesh(new THREE.PlaneGeometry(parkingLot.w, parkingLot.d), lotMat);
    lotPad.rotation.x = -Math.PI * 0.5;
    lotPad.position.set(parkingLot.x, 0.02, parkingLot.z);
    cityGroup.add(lotPad);

    const lotTrimMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });
    const lotBorder = new THREE.Mesh(new THREE.PlaneGeometry(parkingLot.w, 0.35), lotTrimMat);
    lotBorder.rotation.x = -Math.PI * 0.5;
    lotBorder.position.set(parkingLot.x, 0.032, parkingLot.z + parkingLot.d * 0.5);
    cityGroup.add(lotBorder);

    const stallMat = new THREE.MeshBasicMaterial({ color: 0xffbe0b });
    for (let i = -2; i <= 2; i++) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 6.2), stallMat);
      line.rotation.x = -Math.PI * 0.5;
      line.position.set(parkingLot.x + i * 5.2, 0.032, parkingLot.z);
      cityGroup.add(line);
    }

    // --- 2. Gun Shop ("AMMU-NEON") ---
    const gunBody = new THREE.Mesh(
      new THREE.BoxGeometry(gunShop.w, gunShop.h, gunShop.d),
      new THREE.MeshStandardMaterial({ color: 0x2d161b, roughness: 0.7, metalness: 0.25 })
    );
    gunBody.position.set(gunShop.x, gunShop.h * 0.5, gunShop.z);
    cityGroup.add(gunBody);
    colliders.push({ x: gunShop.x, z: gunShop.z, halfW: gunShop.w * 0.5, halfD: gunShop.d * 0.5, w: gunShop.w, d: gunShop.d });

    const gunTrim = new THREE.Mesh(
      new THREE.BoxGeometry(gunShop.w + 0.5, 0.55, gunShop.d + 0.5),
      new THREE.MeshBasicMaterial({ color: 0xff2a4b })
    );
    gunTrim.position.set(gunShop.x, gunShop.h + 0.25, gunShop.z);
    cityGroup.add(gunTrim);

    const gunFront = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 3.6, gunShop.d * 0.65),
      new THREE.MeshBasicMaterial({ color: 0xff5a5f, transparent: true, opacity: 0.75 })
    );
    gunFront.position.set(gunShop.x + gunShop.w * 0.5 + 0.12, 2.0, gunShop.z);
    cityGroup.add(gunFront);

    // --- 3. Police Station + Cop Parking Lot ---
    const copLotPad = new THREE.Mesh(new THREE.PlaneGeometry(policeLot.w, policeLot.d), lotMat);
    copLotPad.rotation.x = -Math.PI * 0.5;
    copLotPad.position.set(policeLot.x, 0.02, policeLot.z);
    cityGroup.add(copLotPad);

    const copLineMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
    for (let i = -1; i <= 1; i++) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 6.4), copLineMat);
      line.rotation.x = -Math.PI * 0.5;
      line.position.set(policeLot.x + i * 6.5, 0.032, policeLot.z);
      cityGroup.add(line);
    }

    const pdBody = new THREE.Mesh(
      new THREE.BoxGeometry(policeStation.w, policeStation.h, policeStation.d),
      new THREE.MeshStandardMaterial({ color: 0x16243d, roughness: 0.6, metalness: 0.35 })
    );
    pdBody.position.set(policeStation.x, policeStation.h * 0.5, policeStation.z);
    cityGroup.add(pdBody);
    colliders.push({
      x: policeStation.x, z: policeStation.z,
      halfW: policeStation.w * 0.5, halfD: policeStation.d * 0.5,
      w: policeStation.w, d: policeStation.d
    });

    const pdRoof = new THREE.Mesh(
      new THREE.BoxGeometry(policeStation.w + 0.6, 0.7, policeStation.d + 0.6),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    pdRoof.position.set(policeStation.x, policeStation.h + 0.35, policeStation.z);
    cityGroup.add(pdRoof);

    // Beach & Ocean
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xd9b88c, roughness: 0.95 });
    const beach = new THREE.Mesh(new THREE.PlaneGeometry(76, 880), sandMat);
    beach.rotation.x = -Math.PI * 0.5;
    beach.position.set(198, -0.02, 0);
    cityGroup.add(beach);

    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x0a4f78,
      emissive: 0x004e64,
      emissiveIntensity: 0.35,
      roughness: 0.15,
      metalness: 0.72
    });
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(water.w, water.d), waterMat);
    ocean.rotation.x = -Math.PI * 0.5;
    ocean.position.set(water.x, -0.03, water.z);
    cityGroup.add(ocean);

    const bldgMats = [
      new THREE.MeshStandardMaterial({ color: 0x1d2340, roughness: 0.65, metalness: 0.25 }),
      new THREE.MeshStandardMaterial({ color: 0x261d45, roughness: 0.6, metalness: 0.3 }),
      new THREE.MeshStandardMaterial({ color: 0x182b4d, roughness: 0.65, metalness: 0.2 }),
      new THREE.MeshStandardMaterial({ color: 0x30334a, roughness: 0.7, metalness: 0.2 })
    ];
    const trimMats = [
      new THREE.MeshBasicMaterial({ color: 0xff2a85 }),
      new THREE.MeshBasicMaterial({ color: 0x00f5d4 }),
      new THREE.MeshBasicMaterial({ color: 0xffbe0b }),
      new THREE.MeshBasicMaterial({ color: 0x9b5de5 })
    ];
    const winMat = new THREE.MeshBasicMaterial({ color: 0xffe699, transparent: true, opacity: 0.42 });

    function addBuilding(x, z, w, h, d, idx) {
      const bMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bldgMats[idx % bldgMats.length]);
      bMesh.position.set(x, h * 0.5, z);
      cityGroup.add(bMesh);
      colliders.push({ x, z, halfW: w * 0.5, halfD: d * 0.5, w, d });

      const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.65, d + 0.5), trimMats[idx % trimMats.length]);
      trim.position.set(x, h + 0.3, z);
      cityGroup.add(trim);

      const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, h * 0.55, d * 0.76), winMat);
      band.position.set(x, h * 0.52, z);
      cityGroup.add(band);
    }

    function overlapsZone(cx, cz, zone, pad) {
      return Math.abs(cx - zone.x) < zone.w * 0.5 + pad && Math.abs(cz - zone.z) < zone.d * 0.5 + pad;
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
            const cx = bx + ox;
            const cz = bz + oz;

            // Keep spawn boulevard, parking lot, gun shop, and police station clear
            if (Math.abs(cx) < 34 && cz > -30 && cz < 50) continue;
            if (overlapsZone(cx, cz, parkingLot, 24)) continue;
            if (overlapsZone(cx, cz, gunShop, 24)) continue;
            if (overlapsZone(cx, cz, policeStation, 26)) continue;
            if (overlapsZone(cx, cz, policeLot, 24)) continue;

            const w = 26 + rand() * 18;
            const d = 26 + rand() * 18;
            const h = 16 + rand() * (maxH - 16);
            addBuilding(cx, cz, w, h, d, bIdx++);
          }
        }
      }
    }

    for (let z = -340; z <= 340; z += 110) {
      if (Math.abs(z - parkingLot.z) < 40) continue;
      addBuilding(168, z + 38, 22, 24 + rand() * 20, 22, bIdx++);
    }

    scene.add(cityGroup);
    window.__NVCITY_LOADED__ = true;
    return cityGroup;
  }

  return { init, colliders, bounds, roads, water, npcCurbSpawn, parkingLot, gunShop, policeStation, policeLot };
})();
