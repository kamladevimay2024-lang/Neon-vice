// city.js - Full replacement for Neon Vice Round 6 (Mega Open-World Grid)
// World size: ~920 x 920 units (9x larger than Round 4/5)
// Exposes: window.NeonViceCity = { init(scene, THREE), colliders, bounds, roads, water }

window.NeonViceCity = (function () {
  const colliders = [];
  const roads = [];
  const bounds = { minX: -460, maxX: 460, minZ: -460, maxZ: 460 };
  const water = { x: 340, z: 0, w: 220, d: 880 }; // Huge east coast ocean bay

  // Deterministic pseudo-random so city layout is identical every reload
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

    // Massive base ground
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x121626,
      roughness: 0.92,
      metalness: 0.06
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000), groundMat);
    ground.rotation.x = -Math.PI * 0.5;
    ground.position.y = -0.04;
    cityGroup.add(ground);

    // Road grid coordinates
    const roadXCoords = [-300, -150, 0, 150];     // North-South avenues (X=0 is spawn boulevard)
    const roadZCoords = [-300, -150, 0, 150, 300]; // East-West cross avenues
    const roadWidth = 18;
    const cityExtent = 860;

    const roadMat = new THREE.MeshStandardMaterial({ color: 0x1c202e, roughness: 0.85 });
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xffbe0b });
    const walkMat = new THREE.MeshStandardMaterial({ color: 0x2c3246, roughness: 0.82 });

    // North-South avenues
    for (const rx of roadXCoords) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth, cityExtent), roadMat);
      mesh.rotation.x = -Math.PI * 0.5;
      mesh.position.set(rx, 0.01, 0);
      cityGroup.add(mesh);
      roads.push({ x: rx, z: 0, w: roadWidth, d: cityExtent });

      // Center dashes (spaced out so it stays super fast on Android)
      for (let z = -390; z <= 390; z += 24) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 9), lineMat);
        dash.rotation.x = -Math.PI * 0.5;
        dash.position.set(rx, 0.025, z);
        cityGroup.add(dash);
      }

      // Sidewalk strips
      for (const side of [-1, 1]) {
        const sw = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, cityExtent), walkMat);
        sw.position.set(rx + side * (roadWidth * 0.5 + 1.6), 0.05, 0);
        cityGroup.add(sw);
      }
    }

    // East-West avenues (extend to edge of the coastal strip)
    const ewLength = 660;
    const ewCenterX = -100;
    for (const rz of roadZCoords) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(ewLength, roadWidth), roadMat);
      mesh.rotation.x = -Math.PI * 0.5;
      mesh.position.set(ewCenterX, 0.015, rz);
      cityGroup.add(mesh);
      roads.push({ x: ewCenterX, z: rz, w: ewLength, d: roadWidth });

      for (let x = -400; x <= 200; x += 24) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(9, 0.45), lineMat);
        dash.rotation.x = -Math.PI * 0.5;
        dash.position.set(x, 0.028, rz);
        cityGroup.add(dash);
      }
    }

    // Sandy beach strip between road X=150 and ocean
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xd9b88c, roughness: 0.95 });
    const beach = new THREE.Mesh(new THREE.PlaneGeometry(76, 880), sandMat);
    beach.rotation.x = -Math.PI * 0.5;
    beach.position.set(198, -0.01, 0);
    cityGroup.add(beach);

    // East Coast Ocean Bay
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x0a4f78,
      emissive: 0x004e64,
      emissiveIntensity: 0.35,
      roughness: 0.15,
      metalness: 0.72
    });
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(water.w, water.d), waterMat);
    ocean.rotation.x = -Math.PI * 0.5;
    ocean.position.set(water.x, -0.02, water.z);
    cityGroup.add(ocean);

    // Building materials shared for smooth Android FPS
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
    const winMat = new THREE.MeshBasicMaterial({
      color: 0xffe699,
      transparent: true,
      opacity: 0.42
    });

    function addBuilding(x, z, w, h, d, idx) {
      const bMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bldgMats[idx % bldgMats.length]);
      bMesh.position.set(x, h * 0.5, z);
      cityGroup.add(bMesh);

      colliders.push({ x, z, halfW: w * 0.5, halfD: d * 0.5, w, d });

      // Glowing neon roof trim
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.5, 0.65, d + 0.5),
        trimMats[idx % trimMats.length]
      );
      trim.position.set(x, h + 0.3, z);
      cityGroup.add(trim);

      // Single sleek window band near upper floors (lightweight for mobile)
      const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, h * 0.55, d * 0.76), winMat);
      band.position.set(x, h * 0.52, z);
      cityGroup.add(band);
    }

    // Populate city blocks between roads with varied districts
    const blockCentersX = [-375, -225, -75, 75];
    const blockCentersZ = [-375, -225, -75, 75, 225, 375];
    let bIdx = 0;

    for (const bx of blockCentersX) {
      for (const bz of blockCentersZ) {
        // Distance from downtown (0, 0) controls skyline height
        const distCenter = Math.hypot(bx, bz);
        const isDowntown = distCenter < 180;
        const maxH = isDowntown ? 78 : distCenter < 300 ? 52 : 34;

        // Place 2x2 buildings inside each 150x150 block with alleyways
        for (const ox of [-30, 30]) {
          for (const oz of [-30, 30]) {
            const cx = bx + ox;
            const cz = bz + oz;

            // Keep spawn road & immediate starter view open
            if (Math.abs(cx) < 28 && cz > -30 && cz < 50) continue;

            const w = 26 + rand() * 18;
            const d = 26 + rand() * 18;
            const h = 16 + rand() * (maxH - 16);
            addBuilding(cx, cz, w, h, d, bIdx++);
          }
        }
      }
    }

    // Beachfront palm-neon towers along X = 162 (light coastal strip)
    for (let z = -340; z <= 340; z += 110) {
      addBuilding(168, z + 38, 22, 24 + rand() * 20, 22, bIdx++);
    }

    scene.add(cityGroup);
    window.__NVCITY_LOADED__ = true;
    return cityGroup;
  }

  return { init, colliders, bounds, roads, water };
})();
