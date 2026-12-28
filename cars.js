// cars.js - Full replacement for Neon Vice Round 12
// Fixes: Replaced ugly floating cones with soft ground light pools.
// Adds: 2 drivable Police Interceptors parked at the NVPD station lot with flashing roof bars.

window.NeonViceCars = (function () {
  const cars = [];
  let flashTime = 0;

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
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.5
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x0d1522,
      roughness: 0.1,
      metalness: 0.9
    });
    const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
    const taillightMat = new THREE.MeshBasicMaterial({ color: 0xff1e42 });

    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width, spec.height, spec.length),
      bodyMat
    );
    chassis.position.y = spec.height * 0.5 + 0.22;
    group.add(chassis);

    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.82, spec.height * 0.58, spec.length * 0.46),
      glassMat
    );
    cabin.position.set(0, spec.height + 0.36, -spec.length * 0.08);
    group.add(cabin);

    const hoodStripe = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.45, 0.08, spec.length * 0.36),
      trimMat
    );
    hoodStripe.position.set(0, spec.height + 0.24, spec.length * 0.26);
    group.add(hoodStripe);

    // Police flashing red/blue lightbar
    let sirenLeft = null;
    let sirenRight = null;
    if (spec.isPolice) {
      sirenLeft = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 0.18, 0.35),
        new THREE.MeshBasicMaterial({ color: 0xff1e42 })
      );
      sirenLeft.position.set(-0.36, spec.height + 0.72, -spec.length * 0.08);
      group.add(sirenLeft);

      sirenRight = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 0.18, 0.35),
        new THREE.MeshBasicMaterial({ color: 0x3b82f6 })
      );
      sirenRight.position.set(0.36, spec.height + 0.72, -spec.length * 0.08);
      group.add(sirenRight);
    }

    // Sleek headlight lenses + subtle ground glow pool
    const headlights = [];
    const lightPools = [];
    const poolMat = new THREE.MeshBasicMaterial({
      color: 0xfff3c4,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });

    for (const side of [-1, 1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.1), headlightMat);
      hl.position.set(side * (spec.width * 0.34), spec.height * 0.55 + 0.15, spec.length * 0.5 + 0.03);
      group.add(hl);
      headlights.push(hl);

      const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 6.2), poolMat.clone());
      pool.rotation.x = -Math.PI * 0.5;
      pool.position.set(side * (spec.width * 0.34), 0.06, spec.length * 0.5 + 3.2);
      pool.visible = false;
      group.add(pool);
      lightPools.push(pool);
    }

    const tailBar = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.84, 0.16, 0.12), taillightMat);
    tailBar.position.set(0, spec.height * 0.55 + 0.15, -spec.length * 0.5 - 0.04);
    group.add(tailBar);

    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 14);
    wheelGeo.rotateZ(Math.PI * 0.5);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.85 });

    const xOff = spec.width * 0.5 + 0.06;
    const zOff = spec.length * 0.32;
    for (const [wx, wy, wz] of [[-xOff, 0.42, zOff], [xOff, 0.42, zOff], [-xOff, 0.42, -zOff], [xOff, 0.42, -zOff]]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(wx, wy, wz);
      group.add(w);
    }

    return { group, trimMat, headlights, tailBar, lightPools, sirenLeft, sirenRight };
  }

  function init(scene, THREE) {
    cars.length = 0;

    const specs = [
      // Main Spawn Parking Lot (X=29, Z=18)
      {
        id: 'vice_coupe',
        name: 'Vice Coupe',
        x: 23, y: 0, z: 18, yaw: Math.PI * 0.5,
        width: 2.1, height: 0.85, length: 4.4,
        maxSpeed: 34, accel: 38, turnRate: 2.4, radius: 2.15,
        bodyColor: 0xff2a85, trimColor: 0x00f5d4, isPolice: false
      },
      {
        id: 'ocean_cruiser',
        name: 'Ocean Cruiser',
        x: 34, y: 0.02, z: 18, yaw: Math.PI * 0.5,
        width: 2.7, height: 1.05, length: 5.8,
        maxSpeed: 28, accel: 28, turnRate: 1.75, radius: 2.8,
        bodyColor: 0x1b4965, trimColor: 0xffbe0b, isPolice: false
      },
      // NVPD Police Station Lot (X=-24, Z=-72)
      {
        id: 'cop_1',
        name: 'NVPD Cruiser',
        x: -24, y: 0, z: -68, yaw: 0,
        width: 2.15, height: 0.9, length: 4.6,
        maxSpeed: 33, accel: 36, turnRate: 2.3, radius: 2.2,
        bodyColor: 0x0f172a, trimColor: 0xf8fafc, isPolice: true
      },
      {
        id: 'cop_2',
        name: 'NVPD Interceptor',
        x: -24, y: 0, z: -76, yaw: Math.PI,
        width: 2.15, height: 0.9, length: 4.6,
        maxSpeed: 35, accel: 38, turnRate: 2.35, radius: 2.2,
        bodyColor: 0x0f172a, trimColor: 0xf8fafc, isPolice: true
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
        lightPools: built.lightPools,
        sirenLeft: built.sirenLeft,
        sirenRight: built.sirenRight,
        speed: 0
      });
    }

    window.__NVCARS_LOADED__ = true;
    return cars;
  }

  function setNightFactor(nightFactor) {
    const nf = Math.max(0, Math.min(1, nightFactor));
    const poolOp = nf > 0.3 ? (nf - 0.3) * 0.24 : 0;

    for (const car of cars) {
      if (car.trimMat) car.trimMat.emissiveIntensity = 0.2 + nf * 0.75;
      for (const pool of car.lightPools || []) {
        pool.material.opacity = poolOp;
        pool.visible = poolOp > 0.01;
      }
    }
  }

  function getExitPosition(car, THREE) {
    const localOffset = new THREE.Vector3(-(car.width * 0.5 + 1.4), 0, 0);
    localOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), car.mesh.rotation.y);
    return car.mesh.position.clone().add(localOffset);
  }

  function resolveCarCollisions() {
    for (let i = 0; i < cars.length; i++) {
      for (let j = i + 1; j < cars.length; j++) {
        const a = cars[i], b = cars[j];
        const dx = b.mesh.position.x - a.mesh.position.x;
        const dz = b.mesh.position.z - a.mesh.position.z;
        const minDist = (a.radius || 2.15) + (b.radius || 2.2);
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq) || 0.001;
          const nx = dx / dist, nz = dz / dist, overlap = minDist - dist;
          a.mesh.position.x -= nx * overlap * 0.5;
          a.mesh.position.z -= nz * overlap * 0.5;
          b.mesh.position.x += nx * overlap * 0.5;
          b.mesh.position.z += nz * overlap * 0.5;
          a.speed *= -0.25;
          b.speed *= -0.25;
        }
      }
    }
  }

  function update(dt, input, activeCar, collisionResolver) {
    flashTime += dt * 7;
    const toggle = Math.floor(flashTime) % 2 === 0;

    for (const car of cars) {
      if (car.isPolice && car.sirenLeft && car.sirenRight) {
        car.sirenLeft.material.color.setHex(toggle ? 0xff1e42 : 0x450a0a);
        car.sirenRight.material.color.setHex(toggle ? 0x0f172a : 0x3b82f6);
      }

      const isDriven = activeCar && activeCar.id === car.id;
      const braking = isDriven && !!input.brake;

      if (isDriven) {
        const throttle = input.moveY || 0;
        const steer = input.moveX || 0;
        if (braking) {
          car.speed *= Math.pow(0.06, dt);
          if (Math.abs(car.speed) > 0.35) {
            car.mesh.rotation.y -= steer * (car.turnRate * 1.45) * (car.speed >= 0 ? 1 : -1) * dt;
          }
        } else {
          if (Math.abs(throttle) > 0.04) car.speed += throttle * car.accel * dt;
          else car.speed *= Math.pow(0.18, dt);
          car.speed = Math.max(-car.maxSpeed * 0.45, Math.min(car.maxSpeed, car.speed));
          if (Math.abs(car.speed) > 0.35) {
            car.mesh.rotation.y -= steer * car.turnRate * (car.speed >= 0 ? 1 : -1) * dt;
          }
        }
      } else {
        car.speed *= Math.pow(0.08, dt);
      }

      const prevX = car.mesh.position.x, prevZ = car.mesh.position.z;
      car.mesh.position.x += Math.sin(car.mesh.rotation.y) * car.speed * dt;
      car.mesh.position.z += Math.cos(car.mesh.rotation.y) * car.speed * dt;

      if (typeof collisionResolver === 'function') {
        if (collisionResolver(car.mesh.position, car.radius || 2.0)) {
          const moved = Math.hypot(car.mesh.position.x - prevX, car.mesh.position.z - prevZ);
          if (moved < 0.05 || Math.abs(car.speed) > 2) car.speed *= 0.25;
        }
      }
    }

    resolveCarCollisions();
    if (typeof collisionResolver === 'function') {
      for (const car of cars) collisionResolver(car.mesh.position, car.radius || 2.0);
    }
  }

  return { init, update, setNightFactor, getExitPosition, list: cars };
})();
