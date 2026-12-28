// city.js - Full replacement for Neon Vice Round 11
// Adds: Marked parking lot near spawn (clears nearby building), keeps clean intersections.

window.NeonViceCity = (function () {
  const colliders = [];
  const roads = [];
  const bounds = { minX: -460, maxX: 460, minZ: -460, maxZ: 460 };
  const water = { x: 340, z: 0, w: 220, d: 880 };
  const npcCurbSpawn = { x: -11.5, z: 4.5 };
  const parkingLot = { x: 24, z: 16, w: 34, d: 28 };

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

    for (const rx of roadXCoords) {
      for (const rz of roadZCoords) {
        const tile = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth, roadWidth), interMat);
        tile.rotation.x = -Math.PI * 0.5;
        tile.position.set(rx, 0.012, rz);
        cityGroup.add(tile);
      }
    }

    // Spawn Parking Lot pad + painted stall lines
    const lotMat = new THREE.MeshStandardMaterial({ color: 0x252b3d, roughness: 0.9 });
    const lotPad = new THREE.Mesh(new THREE.PlaneGeometry(parkingLot.w, parkingLot.d), lotMat);
    lotPad.rotation.x = -Math.PI * 0.5;
    lotPad.position.set(parkingLot.x, 0.02, parkingLot.z);
    cityGroup.add(lotPad);

    const lotBorderMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });
    const borderTop = new THREE.Mesh(new THREE.PlaneGeometry(parkingLot.w, 0.35), lotBorderMat);
    borderTop.rotation.x = -Math.PI * 0.5;
    borderTop.position.set(parkingLot.x, 0.035, parkingLot.z - parkingLot.d * 0.5);
    cityGroup.add(borderTop);

    const stallMat = new THREE.MeshBasicMaterial({ color: 0xffbe0b });
    for (let i = -2; i <= 2; i++) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 6.2), stallMat);
      line.rotation.x = -Math.PI * 0.5;
      line.position.set(parkingLot.x + i * 5.2, 0.035, parkingLot.z);
      cityGroup.add(line);
    }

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

    const blockCentersX = [-375, -225, -75, 75];
    const blockCentersZ = [-375, -225, -75, 75, 225, 375];
    let bIdx = 0;

    for (const bx of blockCentersX) {
      for (const bz of blockCentersZ) {
        const distCenter = Math.hypot(bx, bz);
        const isDowntown = distCenter < 180;
        const maxH = isDowntown ? 78 : distCenter < 300 ? 52 : 34;

        for (const ox of [-30, 30]) {
          for (const oz of [-30, 30]) {
            const cx = bx + ox;
            const cz = bz + oz;

            // Keep spawn boulevard clear
            if (Math.abs(cx) < 34 && cz > -30 && cz < 50) continue;

            // Remove the building at (45, -45) / (45, 15) overlapping the parking lot
            if (Math.abs(cx - parkingLot.x) < parkingLot.w * 0.68 && Math.abs(cz - parkingLot.z) < parkingLot.d * 0.72) {
              continue;
            }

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

  return { init, colliders, bounds, roads, water, npcCurbSpawn, parkingLot };
})();
