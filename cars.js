window.createCars = function (scene) {
  const specs = [
    { name: 'Vice Coupe', color: 0xff4da6, x: 10, z: 4, maxSpeed: 24 },
    { name: 'Ocean Cruiser', color: 0x22e5ff, x: -14, z: -12, maxSpeed: 20 }
  ];

  const cars = specs.map((spec) => {
    const group = new THREE.Group();

    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.9, 4.6),
      new THREE.MeshStandardMaterial({ color: spec.color, roughness: 0.35 })
    );
    chassis.position.y = 0.85;
    group.add(chassis);

    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.85, 0.65, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x161926, roughness: 0.2 })
    );
    cabin.position.set(0, 1.55, -0.2);
    group.add(cabin);

    const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.35, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111 });

    [
      [-1.2, 0.45, 1.45],
      [1.2, 0.45, 1.45],
      [-1.2, 0.45, -1.45],
      [1.2, 0.45, -1.45]
    ].forEach(([wx, wy, wz]) => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(wx, wy, wz);
      group.add(w);
    });

    group.position.set(spec.x, 0, spec.z);
    scene.add(group);

    return {
      name: spec.name,
      mesh: group,
      speed: 0,
      maxSpeed: spec.maxSpeed,
      steer: 0
    };
  });

  return {
    list: cars,
    activeCar: null,

    findNearby(pos, maxDist = 5.5) {
      let best = null;
      let bestDist = maxDist;
      for (const car of this.list) {
        const d = car.mesh.position.distanceTo(pos);
        if (d < bestDist) {
          best = car;
          bestDist = d;
        }
      }
      return best;
    },

    update(dt, throttle, turnInput) {
      if (!this.activeCar) return;
      const car = this.activeCar;

      if (Math.abs(throttle) > 0.05) {
        car.speed += throttle * 28 * dt;
      } else {
        car.speed *= Math.pow(0.25, dt);
      }

      car.speed = Math.max(-10, Math.min(car.maxSpeed, car.speed));

      if (Math.abs(car.speed) > 0.4) {
        const dir = car.speed >= 0 ? 1 : -1;
        car.mesh.rotation.y -= turnInput * 2.1 * dir * dt;
      }

      const forwardX = Math.sin(car.mesh.rotation.y);
      const forwardZ = Math.cos(car.mesh.rotation.y);
      car.mesh.position.x += forwardX * car.speed * dt;
      car.mesh.position.z += forwardZ * car.speed * dt;
    }
  };
};
