// city.js - Full replacement for Neon Vice Round 14
// Fixes: Parking lot placed flush beside X=0 road (X=22.5, Z=18, W=18 -> spans X=13.5..31.5).
// Adds: Walk-in 3D Gun Shop interior with doorway, walls, display racks, counter & clerk NPC.

window.NeonViceCity = (function () {
  const colliders = [];
  const roads = [];
  const bounds = { minX: -460, maxX: 460, minZ: -460, maxZ: 460 };
  const water = { x: 340, z: 0, w: 220, d: 880 };

  // X=0 road spans -9..+9, sidewalks -12.4..-9 and +9..+12.4
  const npcCurbSpawn = { x: -11.2, z: 12 };
  const parkingLot = { x: 22.5, z: 18, w: 18, d: 26 }; // Spans X=13.5..31.5 (flush right beside east sidewalk!)
  const gunShop = { x: -34, z: 42, w: 22, h: 9, d: 18, counterX: -39, counterZ: 42 };
  const policeStation = { x: -64, z: -72, w: 32, h: 15, d: 24, doorX: -46, doorZ: -72 };
  const policeLot = { x: -26, z: -72, w: 24, d: 24 };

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

  function addSolidBox(THREE, group, x, y, z, w, h, d, mat) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    group.add(mesh);
    colliders.push({ x, z, halfW: w * 0.5, halfD: d * 0.5, w, d });
    return mesh;
  }

  function init(scene, THREE) {
    colliders.length = 0;
    roads.length = 0;
    seed = 4219;

    const cityGroup = new THREE.Group();

    const groundMat = new THREE.MeshStandardMaterial({ color: 0x121626, roughness: 0.92, metalness: 0.06 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000), groundMat);
    ground.rotation.x = -Math.PI * 0.5;
    ground.position.y = -0.06;
    cityGroup.add(ground);

    const roadXCoords = [-300, -150, 0, 150];
    const roadZCoords = [-300, -150, 0, 150, 300];
    const roadWidth = 18;
    const halfRoad = roadWidth * 0.5;

    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x1c202e, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1
    });
    const interMat = new THREE.MeshStandardMaterial({
      color: 0x222738, roughness: 0.88, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2
    });
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xffbe0b });
    const walkMat = new THREE.MeshStandardMaterial({ color: 0x2c3246, roughness: 0.82 });

    // Non-overlapping NS road segments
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
        const x0 = xBreaks[i], x1 = xBreaks[i + 1];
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

    // 1. Roadside Parking Lot directly beside X=0 east sidewalk (X=13.5..31.5, Z=5..31)
    const lotMat = new THREE.MeshStandardMaterial({ color: 0x252b3d, roughness: 0.9 });
    const lotPad = new THREE.Mesh(new THREE.PlaneGeometry(parkingLot.w, parkingLot.d), lotMat);
    lotPad.rotation.x = -Math.PI * 0.5;
    lotPad.position.set(parkingLot.x, 0.02, parkingLot.z);
    cityGroup.add(lotPad);

    const stallMat = new THREE.MeshBasicMaterial({ color: 0xffbe0b });
    for (const dz of [-6, 0, 6]) {
      const bayLine = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 0.28), stallMat);
      bayLine.rotation.x = -Math.PI * 0.5;
      bayLine.position.set(parkingLot.x + 1.5, 0.035, parkingLot.z + dz);
      cityGroup.add(bayLine);
    }

    const lotSign = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 2.1),
      new THREE.MeshBasicMaterial({ map: makeSignTexture(THREE, 'PARKING', '#0b1320', '#00f5d4'), side: THREE.DoubleSide })
    );
    lotSign.rotation.y = -Math.PI * 0.5;
    lotSign.position.set(parkingLot.x + parkingLot.w * 0.5, 3.8, parkingLot.z);
    cityGroup.add(lotSign);

    // 2. Walk-In 3D Gun Shop Interior ("GUN SHOP" at X=-34, Z=42, facing +X road)
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x2b171d, roughness: 0.72, metalness: 0.25 });
    const innerFloorMat = new THREE.MeshStandardMaterial({ color: 0x1a1d29, roughness: 0.6 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x190d12, roughness: 0.8 });
    const wallT = 0.9;
    const gx = gunShop.x, gz = gunShop.z, gw = gunShop.w, gh = gunShop.h, gd = gunShop.d;

    // Interior floor & roof
    const gunFloor = new THREE.Mesh(new THREE.PlaneGeometry(gw, gd), innerFloorMat);
    gunFloor.rotation.x = -Math.PI * 0.5;
    gunFloor.position.set(gx, 0.03, gz);
    cityGroup.add(gunFloor);

    const gunRoof = new THREE.Mesh(new THREE.BoxGeometry(gw + 0.6, 0.7, gd + 0.6), roofMat);
    gunRoof.position.set(gx, gh + 0.35, gz);
    cityGroup.add(gunRoof);

    // Back wall (-X), North wall (-Z), South wall (+Z)
    addSolidBox(THREE, cityGroup, gx - gw * 0.5 + wallT * 0.5, gh * 0.5, gz, wallT, gh, gd, wallMat);
    addSolidBox(THREE, cityGroup, gx, gh * 0.5, gz - gd * 0.5 + wallT * 0.5, gw, gh, wallT, wallMat);
    addSolidBox(THREE, cityGroup, gx, gh * 0.5, gz + gd * 0.5 - wallT * 0.5, gw, gh, wallT, wallMat);

    // Front wall (+X) split into left & right wings leaving a wide 6-unit central doorway!
    const wingD = (gd - 6) * 0.5;
    addSolidBox(THREE, cityGroup, gx + gw * 0.5 - wallT * 0.5, gh * 0.5, gz - (3 + wingD * 0.5), wallT, gh, wingD, wallMat);
    addSolidBox(THREE, cityGroup, gx + gw * 0.5 - wallT * 0.5, gh * 0.5, gz + (3 + wingD * 0.5), wallT, gh, wingD, wallMat);
    // Header above doorway
    const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(wallT, gh - 4.4, 6), wallMat);
    doorHeader.position.set(gx + gw * 0.5 - wallT * 0.5, 4.4 + (gh - 4.4) * 0.5, gz);
    cityGroup.add(doorHeader);

    // Front GUN SHOP sign above doorway
    const gunSign = new THREE.Mesh(
      new THREE.PlaneGeometry(13, 3.0),
      new THREE.MeshBasicMaterial({ map: makeSignTexture(THREE, 'GUN SHOP', '#2a0910', '#ff2a4b'), side: THREE.DoubleSide })
    );
    gunSign.rotation.y = Math.PI * 0.5;
    gunSign.position.set(gx + gw * 0.5 + 0.15, gh - 1.4, gz);
    cityGroup.add(gunSign);

    // Interior Counter + Glowing Weapon Racks + Clerk NPC
    const counterMat = new THREE.MeshStandardMaterial({ color: 0x3b232a, roughness: 0.5 });
    addSolidBox(THREE, cityGroup, gunShop.counterX, 0.6, gunShop.counterZ, 1.4, 1.2, 8.5, counterMat);

    const counterNeon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 8.4), new THREE.MeshBasicMaterial({ color: 0xff2a4b }));
    counterNeon.position.set(gunShop.counterX + 0.72, 1.15, gunShop.counterZ);
    cityGroup.add(counterNeon);

    // Wall weapon display racks (north & south interior walls)
    const rackMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });
    const gunPropMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 });
    for (const side of [-1, 1]) {
      const rz = gz + side * (gd * 0.5 - 1.1);
      const board = new THREE.Mesh(new THREE.BoxGeometry(10, 2.4, 0.18), new THREE.MeshStandardMaterial({ color: 0x111827 }));
      board.position.set(gx - 1, 2.4, rz);
      cityGroup.add(board);

      const frame = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.12, 0.24), rackMat);
      frame.position.set(gx - 1, 3.65, rz);
      cityGroup.add(frame);

      for (let g = -3; g <= 3; g += 2) {
        const rifle = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.22, 0.14), gunPropMat);
        rifle.position.set(gx - 1 + g, 2.4, rz - side * 0.14);
        cityGroup.add(rifle);
      }
    }

    // Gun Shop Clerk behind counter
    const clerk = new THREE.Group();
    const cBody = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.1, 0.34), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
    cBody.position.y = 1.05; clerk.add(cBody);
    const cHead = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), new THREE.MeshStandardMaterial({ color: 0xe0ac69 }));
    cHead.position.y = 1.82; clerk.add(cHead);
    clerk.position.set(gunShop.counterX - 1.4, 0, gunShop.counterZ);
    cityGroup.add(clerk);

    // 3. Police Station ("NVPD STATION") + Cop Lot
    const copLotPad = new THREE.Mesh(new THREE.PlaneGeometry(policeLot.w, policeLot.d), lotMat);
    copLotPad.rotation.x = -Math.PI * 0.5;
    copLotPad.position.set(policeLot.x, 0.02, policeLot.z);
    cityGroup.add(copLotPad);

    addSolidBox(THREE, cityGroup, policeStation.x, policeStation.h * 0.5, policeStation.z, policeStation.w, policeStation.h, policeStation.d,
      new THREE.MeshStandardMaterial({ color: 0x16243d, roughness: 0.6, metalness: 0.35 })
    );

    const pdSign = new THREE.Mesh(
      new THREE.PlaneGeometry(15, 3.6),
      new THREE.MeshBasicMaterial({ map: makeSignTexture(THREE, 'NVPD STATION', '#081b33', '#38bdf8'), side: THREE.DoubleSide })
    );
    pdSign.rotation.y = Math.PI * 0.5;
    pdSign.position.set(policeStation.x + policeStation.w * 0.5 + 0.25, policeStation.h - 1.8, policeStation.z);
    cityGroup.add(pdSign);

    const pdPad = new THREE.Mesh(
      new THREE.RingGeometry(2.2, 3.4, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    pdPad.rotation.x = -Math.PI * 0.5;
    pdPad.position.set(policeStation.doorX, 0.08, policeStation.doorZ);
    cityGroup.add(pdPad);

    // Beach & Ocean
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xd9b88c, roughness: 0.95 });
    const beach = new THREE.Mesh(new THREE.PlaneGeometry(76, 880), sandMat);
    beach.rotation.x = -Math.PI * 0.5;
    beach.position.set(198, -0.02, 0);
    cityGroup.add(beach);

    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x0a4f78, emissive: 0x004e64, emissiveIntensity: 0.35, roughness: 0.15, metalness: 0.72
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
      addSolidBox(THREE, cityGroup, x, h * 0.5, z, w, h, d, bldgMats[idx % bldgMats.length]);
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
            const cx = bx + ox, cz = bz + oz;
            if (Math.abs(cx) < 38 && cz > -35 && cz < 55) continue;
            if (overlapsZone(cx, cz, parkingLot, 26)) continue;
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
      addBuilding(168, z + 38, 22, 24 + rand() * 20, 22, bIdx++);
    }

    scene.add(cityGroup);
    window.__NVCITY_LOADED__ = true;
    return cityGroup;
  }

  return { init, colliders, bounds, roads, water, npcCurbSpawn, parkingLot, gunShop, policeStation, policeLot };
})();
