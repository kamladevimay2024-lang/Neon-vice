window.createPlayer = function (scene) {
  const group = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 1.6, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x00e5ff })
  );
  body.position.y = 1.1;
  group.add(body);

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.55, 0.55),
    new THREE.MeshStandardMaterial({ color: 0xffd1b3 })
  );
  head.position.y = 2.25;
  group.add(head);

  const nose = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.2, 0.3),
    new THREE.MeshStandardMaterial({ color: 0xff66b2 })
  );
  nose.position.set(0, 2.22, 0.38);
  group.add(nose);

  group.position.set(0, 0, 8);
  scene.add(group);

  return {
    mesh: group,
    yaw: 0,
    speed: 9
  };
};
