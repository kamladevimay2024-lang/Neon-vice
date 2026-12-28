// cars.js - Full replacement for Neon Vice Round 5
// Adds: setNightFactor(factor) so headlights/taillights & neon trims adapt to day/night.

window.NeonViceCars = (function () {
  const cars = [];

  function createCarMesh(THREE, spec) {
    const group = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({
      color: spec.bodyColor,
      roughness: 0.35,
      metalness: 0.65
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: spec.trimColor,
      emissive: spec.trimColor,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.5
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x0d1522,
      roughness: 0.1,
      metalness: 0.9
    });
    const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
    const taillightMat = new THREE.MeshBasicMaterial({ color: 0xff1e42 });

    // Main chassis (+Z is FRONT, -Z is BACK)
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width, spec.height, spec.length),
      bodyMat
    );
    chassis.position.y = spec.height * 0.5 + 0.22;
    group.add(chassis);

    // Cabin shifted slightly toward -Z so hood reads clearly in +Z
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.82, spec.height * 0.58, spec.length * 0.46),
      glassMat
    );
    cabin.position.set(0, spec.height + 0.36, -spec.length * 0.08);
    group.add(cabin);

    // Hood accent stripe at FRONT (+Z)
    const hoodStripe = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.45, 0.08, spec.length * 0.36),
      trimMat
    );
    hoodStripe.position.set(0, spec.height + 0.24, spec.length * 0.26);
    group.add(hoodStripe);

    // Front headlights (+Z)
    const headlights = [];
    for (const side of [-1, 1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.12), headlightMat);
      hl.position.set(side * (spec.width * 0.34), spec.height * 0.55 + 0.15, spec.length * 0.5 + 0.04);
      group.add(hl);
      headlights.push(hl);
    }

    // Rear taillight bar (-Z)
    const tailBar = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.84, 0.16, 0.12), taillightMat);
    tailBar.position.set(0, spec.height * 0.55 + 0.15, -spec.length * 0.5 - 0.04);
    group.add(tailBar);

    if (spec.hasWheels) {
      const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 14);
      wheelGeo.rotateZ(Math.PI * 0.5);
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.85 });

      const xOff = spec.width * 0.5 + 0.06;
      const zOff = spec.length * 0.32;
      const wheelPositions = [
        [-xOff, 0.42, zOff],
        [xOff, 0.42, zOff],
        [-xOff, 0.42, -zOff],
        [xOff, 0.42, -zOff]
      ];
      for (const [wx, wy, wz] of wheelPositions) {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.position.set(wx, wy, wz);
        group.add(w);
      }
    }

    return { group, trimMat, headlights, tailBar };
  }

  function init(scene, THREE) {
    cars.length = 0;

    const specs = [
      {
        id: 'vice_coupe',
        name: 'Vice Coupe',
        x: 0,
        y: 0,
        z: 9,
        yaw: Math.PI,
        width: 2.1,
        height: 0.85,
        length: 4.4,
        maxSpeed: 32,
        accel: 36,
        turnRate: 2.35,
        radius: 2.15,
        bodyColor: 0xff2a85,
        trimColor: 0x00f5d4,
        hasWheels: true
      },
      {
        id: 'ocean_cruiser',
        name: 'Ocean Cruiser',
        x: 26,
        y: -0.15,
        z: 22,
        yaw: 0,
        width: 2.8,
        height: 1.1,
        length: 6.6,
        maxSpeed: 24,
        accel: 24,
        turnRate: 1.55,
        radius: 3.1,
        bodyColor: 0x1b4965,
        trimColor: 0xffbe0b,
        hasWheels: false
      }
    ];

    for (const spec of specs) {
      const built = createCarMesh(THREE, spec);
      built.group.position.set(spec.x, spec.y, spec.z);
      built.group.rotation.y = spec.yaw;
      scene.add(built.group);

      cars.push({
        ...spec,
        mesh: built.group,
        trimMat: built.trimMat,
        headlights: built.headlights,
        tailBar: built.tailBar,
        speed: 0
      });
    }

    window.__NVCARS_LOADED__ = true;
    return cars;
  }

  function setNightFactor(nightFactor) {
    const nf = Math.max(0, Math.min(1, nightFactor));
    for (const car of cars) {
      if (car.trimMat) {
        car.trimMat.emissiveIntensity = 0.2 + nf * 0.85;
      }
      const hlScale = 0.85 + nf * 0.45;
      for (const hl of car.headlights || []) {
        hl.scale.set(1, hlScale, 1);
      }
      if (car.tailBar) {
        car.tailBar.scale.set(1, 0.8 + nf * 0.5, 1);
      }
    }
  }

  function getExitPosition(car, THREE) {
    const localOffset = new THREE.Vector3(-(car.width * 0.5 + 1.4), 0, 0);
    localOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), car.mesh.rotation.y);
    return car.mesh.position.clone().add(localOffset);
  }

  function resolveCarCollisions(activeCar) {
    for (let i = 0; i < cars.length; i++) {
      for (let j = i + 1; j < cars.length; j++) {
        const a = cars[i];
        const b = cars[j];
        const dx = b.mesh.position.x - a.mesh.position.x;
        const dz = b.mesh.position.z - a.mesh.position.z;
        const minDist = (a.radius || 2.1) + (b.radius || 2.8);
        const distSq = dx * dx + dz * dz;

        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq) || 0.001;
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = minDist - dist;

          const aDriven = activeCar && activeCar.id === a.id;
          const bDriven = activeCar && activeCar.id === b.id;

          if (aDriven && !bDriven) {
            a.mesh.position.x -= nx * overlap * 0.65;
            a.mesh.position.z -= nz * overlap * 0.65;
            b.mesh.position.x += nx * overlap * 0.35;
            b.mesh.position.z += nz * overlap * 0.35;
          } else if (bDriven && !aDriven) {
            a.mesh.position.x -= nx * overlap * 0.35;
            a.mesh.position.z -= nz * overlap * 0.35;
            b.mesh.position.x += nx * overlap * 0.65;
            b.mesh.position.z += nz * overlap * 0.65;
          } else {
            a.mesh.position.x -= nx * overlap * 0.5;
            a.mesh.position.z -= nz * overlap * 0.5;
            b.mesh.position.x += nx * overlap * 0.5;
            b.mesh.position.z += nz * overlap * 0.5;
          }

          a.speed *= -0.25;
          b.speed *= -0.25;
        }
      }
    }
  }

  function update(dt, input, activeCar, collisionResolver) {
    for (const car of cars) {
      const isDriven = activeCar && activeCar.id === car.id;
      const braking = isDriven && !!input.brake;

      if (isDriven) {
        const throttle = input.moveY || 0;
        const steer = input.moveX || 0;

        if (braking) {
          car.speed *= Math.pow(0.06, dt);
          if (Math.abs(car.speed) > 0.35) {
            const dir = car.speed >= 0 ? 1 : -1;
            car.mesh.rotation.y -= steer * (car.turnRate * 1.45) * dir * dt;
          }
        } else {
          if (Math.abs(throttle) > 0.04) {
            car.speed += throttle * car.accel * dt;
          } else {
            car.speed *= Math.pow(0.18, dt);
          }

          car.speed = Math.max(-car.maxSpeed * 0.45, Math.min(car.maxSpeed, car.speed));

          if (Math.abs(car.speed) > 0.35) {
            const dir = car.speed >= 0 ? 1 : -1;
            car.mesh.rotation.y -= steer * car.turnRate * dir * dt;
          }
        }
      } else {
        car.speed *= Math.pow(0.08, dt);
      }

      const prevX = car.mesh.position.x;
      const prevZ = car.mesh.position.z;

      const forwardX = Math.sin(car.mesh.rotation.y);
      const forwardZ = Math.cos(car.mesh.rotation.y);
      car.mesh.position.x += forwardX * car.speed * dt;
      car.mesh.position.z += forwardZ * car.speed * dt;

      if (typeof collisionResolver === 'function') {
        const hit = collisionResolver(car.mesh.position, car.radius || 2.0);
        if (hit) {
          const movedDist = Math.hypot(car.mesh.position.x - prevX, car.mesh.position.z - prevZ);
          if (movedDist < 0.05 || Math.abs(car.speed) > 2) {
            car.speed *= 0.25;
          }
        }
      }
    }

    resolveCarCollisions(activeCar);

    if (typeof collisionResolver === 'function') {
      for (const car of cars) {
        collisionResolver(car.mesh.position, car.radius || 2.0);
      }
    }
  }

  return { init, update, setNightFactor, getExitPosition, list: cars };
})();
