// cars.js - Full replacement for Neon Vice Round 11
// Adds: Both cars in spawn parking lot, automatic night headlight beams.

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
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff4c2,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide
    });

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

    const headlights = [];
    const beams = [];
    for (const side of [-1, 1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.12), headlightMat);
      hl.position.set(side * (spec.width * 0.34), spec.height * 0.55 + 0.15, spec.length * 0.5 + 0.04);
      group.add(hl);
      headlights.push(hl);

      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.8, 13, 12, 1, true), beamMat.clone());
      cone.rotation.x = Math.PI * 0.5;
      cone.position.set(side * (spec.width * 0.34), 0.75, spec.length * 0.5 + 6.5);
      group.add(cone);
      beams.push(cone);
    }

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

    return { group, trimMat, headlights, tailBar, beams };
  }

  function init(scene, THREE) {
    cars.length = 0;

    const specs = [
      {
        id: 'vice_coupe',
        name: 'Vice Coupe',
        x: 16,
        y: 0,
        z: 14,
        yaw: Math.PI * 0.5,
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
        x: 31,
        y: 0.02,
        z: 18,
        yaw: Math.PI * 0.5,
        width: 2.8,
        height: 1.1,
        length: 6.6,
        maxSpeed: 26,
        accel: 26,
        turnRate: 1.65,
        radius: 3.1,
        bodyColor: 0x1b4965,
        trimColor: 0xffbe0b,
        hasWheels: true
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
        beams: built.beams,
        speed: 0
      });
    }

    window.__NVCARS_LOADED__ = true;
    return cars;
  }

  function setNightFactor(nightFactor) {
    const nf = Math.max(0, Math.min(1, nightFactor));
    const beamOpacity = nf > 0.35 ? (nf - 0.35) * 0.42 : 0;

    for (const car of cars) {
      if (car.trimMat) car.trimMat.emissiveIntensity = 0.2 + nf * 0.85;
      const hlScale = 0.85 + nf * 0.65;
      for (const hl of car.headlights || []) hl.scale.set(1, hlScale, 1.4 + nf * 1.6);
      for (const cone of car.beams || []) {
        cone.material.opacity = beamOpacity;
        cone.visible = beamOpacity > 0.01;
      }
      if (car.tailBar) car.tailBar.scale.set(1, 0.8 + nf * 0.6, 1);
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
        const a = cars[i], b = cars[j];
        const dx = b.mesh.position.x - a.mesh.position.x;
        const dz = b.mesh.position.z - a.mesh.position.z;
        const minDist = (a.radius || 2.1) + (b.radius || 2.8);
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
          if (Math.abs(throttle) > 0.04) car.speed += throttle * car.accel * dt;
          else car.speed *= Math.pow(0.18, dt);
          car.speed = Math.max(-car.maxSpeed * 0.45, Math.min(car.maxSpeed, car.speed));
          if (Math.abs(car.speed) > 0.35) {
            const dir = car.speed >= 0 ? 1 : -1;
            car.mesh.rotation.y -= steer * car.turnRate * dir * dt;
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

    resolveCarCollisions(activeCar);
    if (typeof collisionResolver === 'function') {
      for (const car of cars) collisionResolver(car.mesh.position, car.radius || 2.0);
    }
  }

  return { init, update, setNightFactor, getExitPosition, list: cars };
})();
