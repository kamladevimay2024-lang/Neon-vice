window.createCity = function (scene) {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    new THREE.MeshStandardMaterial({ color: 0x262038, roughness: 0.9 })
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const grid = new THREE.GridHelper(240, 24, 0xff77c8, 0x3b2d5c);
  grid.position.y = 0.03;
  scene.add(grid);

  const colors = [0x3d2c63, 0x2c4b6e, 0x5c2b59, 0x2b5c58];
  const buildingSpots = [
    [-28, -28, 14, 26, 14],
    [28, -28, 16, 34, 14],
    [-30, 26, 14, 20, 14],
    [30, 28, 18, 30, 16],
    [0, -48, 22, 38, 16],
    [-62, 0, 16, 28, 20],
    [62, -6, 18, 32, 22]
  ];

  buildingSpots.forEach(([x, z, w, h, d], i) => {
    const mat = new THREE.MeshStandardMaterial({
      color: colors[i % colors.length],
      roughness: 0.7
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, h / 2, z);
    scene.add(mesh);
  });

  const hemi = new THREE.HemisphereLight(0xff99cc, 0x1a122e, 1.1);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffc38a, 1.0);
  sun.position.set(60, 80, -50);
  scene.add(sun);
};
