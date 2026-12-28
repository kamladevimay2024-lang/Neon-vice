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
    speed: 9,
    update(dt, inputX, inputZ, cameraYaw) {
      const mag = Math.hypot(inputX, inputZ);
      if (mag <= 0.08) return false;

      const nx = inputX / Math.max(1, mag);
      const nz = inputZ / Math.max(1, mag);

      const sinY = Math.sin(cameraYaw);
      const cosY = Math.cos(cameraYaw);

      const forwardX = -sinY;
      const forwardZ = -cosY;
      const rightX = cosY;
      const rightZ = -sinY;

      const moveX = rightX * nx - forwardX * nz;
      const moveZ = rightZ * nx - forwardZ * nz;

      group.position.x += moveX * this.speed * dt;
      group.position.z += moveZ * this.speed * dt;
      group.rotation.y = Math.atan2(moveX, moveZ);
      return true;
    }
  };
};
