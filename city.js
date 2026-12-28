// city.js - Full replacement for Neon Vice Round 3
// Exposes: window.NeonViceCity.init(scene, THREE)

window.NeonViceCity = (function () {
  function init(scene, THREE) {
    const cityGroup = new THREE.Group();

    // Base ground
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x101320,
      roughness: 0.92,
      metalness: 0.08
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(320, 320), groundMat);
    ground.rotation.x = -Math.PI * 0.5;
    ground.position.y = -0.02;
    cityGroup.add(ground);

    // Subtle neon grid overlay
    const grid = new THREE.GridHelper(320, 64, 0x00f5d4, 0x1d233a);
    grid.position.y = -0.01;
    cityGroup.add(grid);

    // Roads (dark asphalt with dashed center lines)
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x1b1e29,
      roughness: 0.85
    });
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xffbe0b });

    // Main North-South Boulevard along X = 0 (where player & Vice Coupe spawn)
    const mainRoadNS = new THREE.Mesh(new THREE.PlaneGeometry(14, 240), roadMat);
    mainRoadNS.rotation.x = -Math.PI * 0.5;
    mainRoadNS.position.set(0, 0.01, 0);
    cityGroup.add(mainRoadNS);

    // Cross East-West Avenue along Z = 40
    const crossRoadEW = new THREE.Mesh(new THREE.PlaneGeometry(240, 12), roadMat);
    crossRoadEW.rotation.x = -Math.PI * 0.5;
    crossRoadEW.position.set(0, 0.01, 40);
    cityGroup.add(crossRoadEW);

    // Dashed yellow line on main road
    for (let z = -110; z <= 110; z += 8) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 3.6), lineMat);
      dash.rotation.x = -Math.PI * 0.5;
      dash.position.set(0, 0.02, z);
      cityGroup.add(dash);
    }

    // Sidewalks flanking main road
    const walkMat = new THREE.MeshStandardMaterial({ color: 0x2a2f42, roughness: 0.8 });
    for (const side of [-1, 1]) {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 240), walkMat);
      sw.position.set(side * 8.6, 0.08, 0);
      cityGroup.add(sw);
    }

    // Simple waterfront patch near Ocean Cruiser (x: 26, z: 22)
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x0a3d62,
      emissive: 0x005f73,
      emissiveIntensity: 0.35,
      roughness: 0.15,
      metalness: 0.7
    });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(46, 52), waterMat);
    water.rotation.x = -Math.PI * 0.5;
    water.position.set(36, -0.005, 16);
    cityGroup.add(water);

    // Neon building materials
    const bldgColors = [0x1b1f3b, 0x231942, 0x162447, 0x2b2d42];
    const trimColors = [0xff2a85, 0x00f5d4, 0xffbe0b, 0x9b5de5];

    function addBuilding(x, z, w, h, d, idx) {
      const bMat = new THREE.MeshStandardMaterial({
        color: bldgColors[idx % bldgColors.length],
        roughness: 0.65,
        metalness: 0.25
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bMat);
      mesh.position.set(x, h * 0.5, z);
      cityGroup.add(mesh);

      // Glowing neon roof trim
      const trimColor = trimColors[idx % trimColors.length];
      const trimMat = new THREE.MeshBasicMaterial({ color: trimColor });
      const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.35, d + 0.3), trimMat);
      roofTrim.position.set(x, h + 0.15, z);
      cityGroup.add(roofTrim);

      // Vertical neon strip on street-facing side
      const stripX = x < 0 ? x + w * 0.5 + 0.08 : x - w * 0.5 - 0.08;
      const vStrip = new THREE.Mesh(new THREE.BoxGeometry(0.18, h * 0.78, 0.35), trimMat);
      vStrip.position.set(stripX, h * 0.5, z);
      cityGroup.add(vStrip);

      // Simple lit window bands
      const winMat = new THREE.MeshBasicMaterial({
        color: 0xffe699,
        transparent: true,
        opacity: 0.42
      });
      const floors = Math.max(2, Math.floor(h / 4.5));
      for (let f = 1; f < floors; f++) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.45, d * 0.72), winMat);
        band.position.set(x, f * 4.2, z);
        cityGroup.add(band);
      }
    }

    // West side skyline (clear of road and spawn)
    const westBlocks = [
      [-19, -52, 14, 24, 16],
      [-20, -28, 16, 36, 18],
      [-19, -2, 14, 20, 16],
      [-21, 20, 18, 42, 16],
      [-20, 58, 16, 30, 18],
      [-22, 84, 18, 46, 20],
      [-42, -30, 18, 32, 20],
      [-44, 10, 20, 50, 22],
      [-42, 62, 18, 28, 18]
    ];
    westBlocks.forEach((b, i) => addBuilding(b[0], b[1], b[2], b[3], b[4], i));

    // East side skyline (kept clear around water patch at x=26..58, z=-10..42)
    const eastBlocks = [
      [19, -50, 14, 28, 16],
      [20, -26, 16, 38, 16],
      [20, 58, 16, 34, 18],
      [22, 84, 18, 44, 20],
      [44, -44, 18, 36, 18],
      [46, 66, 20, 48, 20]
    ];
    eastBlocks.forEach((b, i) => addBuilding(b[0], b[1], b[2], b[3], b[4], i + 3));

    // Streetlights along main boulevard
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.7 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });
    for (let z = -60; z <= 80; z += 22) {
      for (const side of [-1, 1]) {
        const px = side * 7.8;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 5.2, 6), poleMat);
        pole.position.set(px, 2.6, z);
        cityGroup.add(pole);

        const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.16, 0.3), lampMat);
        bulb.position.set(px - side * 0.35, 5.25, z);
        cityGroup.add(bulb);
      }
    }

    scene.add(cityGroup);
    window.__NVCITY_LOADED__ = true;
    return cityGroup;
  }

  return { init };
})();
