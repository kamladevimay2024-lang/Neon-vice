// cars.js - Full replacement for Neon Vice Round 16
// Upgrades: Slip-angle drift physics, speed-sensitive steering, chassis pitch/roll,
// front wheel steering pivots, wheel spin, brake/reverse tail glow, and impact impulses.
// Preserves exact Round 15 spawns, parking lot placement, police cars, and API.

window.NeonViceCars = (function () {
  const cars = [];
  let flashTime = 0;
  let lastImpact = 0;

  function createCarMesh(THREE, spec) {
    const group = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: spec.bodyColor, roughness: 0.32, metalness: 0.68 });
    const trimMat = new THREE.MeshStandardMaterial({
      color: spec.trimColor,
      emissive: spec.trimColor,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.5
    });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0d1522, roughness: 0.1, metalness: 0.9 });
    const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
    const taillightMat = new THREE.MeshBasicMaterial({
      color: 0xff1e42,
      emissive: 0xff1e42,
      emissiveIntensity: 0.5
    });

    // Body pivot allows pitch (accel/brake) and roll (cornering) without disturbing wheels
    const bodyPivot = new THREE.Group();
    bodyPivot.position.y = 0.42;
    group.add(bodyPivot);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(spec.width, spec.height, spec.length), bodyMat);
    chassis.position.y = spec.height * 0.5 - 0.14;
    bodyPivot.add(chassis);

    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.82, spec.height * 0.58, spec.length * 0.46),
      glassMat
    );
    cabin.position.set(0, spec.height - 0.02, -spec.length * 0.08);
    bodyPivot.add(cabin);

    const hoodStripe = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.45, 0.08, spec.length * 0.36),
      trimMat
    );
    hoodStripe.position.set(0, spec.height - 0.12, spec.length * 0.26);
    bodyPivot.add(hoodStripe);

    let sirenLeft = null, sirenRight = null;
    if (spec.isPolice) {
      sirenLeft = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 0.35), new THREE.MeshBasicMaterial({ color: 0xff1e42 }));
      sirenLeft.position.set(-0.36, spec.height + 0.34, -spec.length * 0.08);
      bodyPivot.add(sirenLeft);
      sirenRight = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 0.35), new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
      sirenRight.position.set(0.36, spec.height + 0.34, -spec.length * 0.08);
      bodyPivot.add(sirenRight);
    }

    const headlights = [], lightPools = [];
    const poolMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0, depthWrite: false });
    for (const side of [-1, 1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.1), headlightMat);
      hl.position.set(side * (spec.width * 0.34), spec.height * 0.55 - 0.22, spec.length * 0.5 + 0.03);
      bodyPivot.add(hl);
      headlights.push(hl);

      const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 6.2), poolMat.clone());
      pool.rotation.x = -Math.PI * 0.5;
      pool.position.set(side * (spec.width * 0.34), -0.36, spec.length * 0.5 + 3.2);
      pool.visible = false;
      bodyPivot.add(pool);
      lightPools.push(pool);
    }

    const tailBar = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.84, 0.18, 0.14), taillightMat);
    tailBar.position.set(0, spec.height * 0.55 - 0.22, -spec.length * 0.5 - 0.04);
    bodyPivot.add(tailBar);

    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 14);
    wheelGeo.rotateZ(Math.PI * 0.5);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.85 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.3 });

    const xOff = spec.width * 0.5 + 0.06;
    const zOff = spec.length * 0.32;
    const wheelConfigs = [
      { x: -xOff, y: 0.42, z: zOff, front: true },
      { x: xOff, y: 0.42, z: zOff, front: true },
      { x: -xOff, y: 0.42, z: -zOff, front: false },
      { x: xOff, y: 0.42, z: -zOff, front: false }
    ];

    const frontPivots = [];
    const spinWheels = [];

    for (const wc of wheelConfigs) {
      const pivot = new THREE.Group();
      pivot.position.set(wc.x, wc.y, wc.z);

      const tire = new THREE.Mesh(wheelGeo, wheelMat);
      pivot.add(tire);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.34, 8).rotateZ(Math.PI * 0.5), rimMat);
      pivot.add(hub);

      group.add(pivot);
      spinWheels.push(tire);
      if (wc.front) frontPivots.push(pivot);
    }

    return {
      group,
      bodyPivot,
      frontPivots,
      spinWheels,
      trimMat,
      headlights,
      tailBar,
      taillightMat,
      lightPools,
      sirenLeft,
      sirenRight
    };
  }

  function init(scene, THREE) {
    cars.length = 0;
    lastImpact = 0;

    const specs = [
      // Side-by-side inside X=18..36 lot, facing north (yaw = 0) completely parallel to road
      { id: 'vice_coupe', name: 'Vice Coupe', x: 24.5, y: 0, z: 18, yaw: 0, width: 2.1, height: 0.85, length: 4.4, maxSpeed: 38, accel: 46, turnRate: 2.65, grip: 5.8, driftGrip: 2.2, radius: 2.15, bodyColor: 0xff2a85, trimColor: 0x00f5d4, isPolice: false },
      { id: 'ocean_cruiser', name: 'Ocean Cruiser', x: 29.5, y: 0.02, z: 18, yaw: 0, width: 2.7, height: 1.05, length: 5.8, maxSpeed: 31, accel: 34, turnRate: 1.95, grip: 4.6, driftGrip: 1.8, radius: 2.8, bodyColor: 0x1b4965, trimColor: 0xffbe0b, isPolice: false },
      // NVPD Police Station Lot
      { id: 'cop_1', name: 'NVPD Cruiser', x: -26, y: 0, z: -68, yaw: 0, width: 2.15, height: 0.9, length: 4.6, maxSpeed: 36, accel: 42, turnRate: 2.5, grip: 5.4, driftGrip: 2.0, radius: 2.2, bodyColor: 0x0f172a, trimColor: 0xf8fafc, isPolice: true },
      { id: 'cop_2', name: 'NVPD Interceptor', x: -26, y: 0, z: -76, yaw: Math.PI, width: 2.15, height: 0.9, length: 4.6, maxSpeed: 39, accel: 45, turnRate: 2.55, grip: 5.6, driftGrip: 2.1, radius: 2.2, bodyColor: 0x0f172a, trimColor: 0xf8fafc, isPolice: true }
    ];

    for (const spec of specs) {
      const built = createCarMesh(THREE, spec);
      built.group.position.set(spec.x, spec.y, spec.z);
      built.group.rotation.y = spec.yaw;
      scene.add(built.group);
      cars.push({
        ...spec,
        mesh: built.group,
        bodyPivot: built.bodyPivot,
        frontPivots: built.frontPivots,
        spinWheels: built.spinWheels,
        trimMat: built.trimMat,
        headlights: built.headlights,
        tailBar: built.tailBar,
        taillightMat: built.taillightMat,
        lightPools: built.lightPools,
        sirenLeft: built.sirenLeft,
        sirenRight: built.sirenRight,
        speed: 0,
        velYaw: spec.yaw,
        steerAngle: 0,
        pitch: 0,
        roll: 0,
        wheelSpin: 0,
        lastImpact: 0
      });
    }
    window.__NVCARS_LOADED__ = true;
    return cars;
  }

  function setNightFactor(nightFactor) {
    const nf = Math.max(0, Math.min(1, nightFactor));
    const poolOp = nf > 0.3 ? (nf - 0.3) * 0.28 : 0;
    for (const car of cars) {
      if (car.trimMat) car.trimMat.emissiveIntensity = 0.2 + nf * 0.8;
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

  function shortestAngleDiff(target, current) {
    let diff = (target - current) % (Math.PI * 2);
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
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
          const nx = dx / dist, nz = dz / dist;
          const overlap = minDist - dist;
          a.mesh.position.x -= nx * overlap * 0.5;
          a.mesh.position.z -= nz * overlap * 0.5;
          b.mesh.position.x += nx * overlap * 0.5;
          b.mesh.position.z += nz * overlap * 0.5;

          const relSpeed = Math.abs(a.speed - b.speed);
          if (relSpeed > 4) {
            const impulse = Math.min(1, relSpeed / 26);
            a.lastImpact = Math.max(a.lastImpact, impulse);
            b.lastImpact = Math.max(b.lastImpact, impulse);
            lastImpact = Math.max(lastImpact, impulse);
          }

          const tempSpeed = a.speed;
          a.speed = b.speed * 0.55;
          b.speed = tempSpeed * 0.55;
        }
      }
    }
  }

  function update(dt, input, activeCar, collisionResolver) {
    const safeDt = Math.min(dt, 0.05);
    flashTime += safeDt * 7;
    const toggle = Math.floor(flashTime) % 2 === 0;
    lastImpact = Math.max(0, lastImpact - safeDt * 2.8);

    for (const car of cars) {
      car.lastImpact = Math.max(0, car.lastImpact - safeDt * 2.8);

      if (car.isPolice && car.sirenLeft && car.sirenRight) {
        car.sirenLeft.material.color.setHex(toggle ? 0xff1e42 : 0x450a0a);
        car.sirenRight.material.color.setHex(toggle ? 0x0f172a : 0x3b82f6);
      }

      const isDriven = activeCar && activeCar.id === car.id;
      const braking = isDriven && !!input.brake;
      const throttle = isDriven ? (input.moveY || 0) : 0;
      const steerInput = isDriven ? (input.moveX || 0) : 0;

      const prevSpeed = car.speed;

      if (isDriven) {
        if (braking) {
          // Handbrake/drift scrub: slows forward momentum faster while letting tail swing
          car.speed *= Math.pow(0.28, safeDt);
        } else if (Math.abs(throttle) > 0.04) {
          // Torque curve tapers gently near top speed for punchy launch feel
          const speedRatio = Math.abs(car.speed) / car.maxSpeed;
          const torqueFactor = throttle > 0 ? Math.max(0.32, 1.0 - speedRatio * 0.58) : 0.85;
          car.speed += throttle * car.accel * torqueFactor * safeDt;
        } else {
          // Natural rolling resistance
          car.speed *= Math.pow(0.42, safeDt);
        }

        car.speed = Math.max(-car.maxSpeed * 0.45, Math.min(car.maxSpeed, car.speed));

        // Speed-sensitive steering (crisp at low speed, stable at top speed)
        const speedNorm = Math.min(1, Math.abs(car.speed) / 14);
        const speedSteerScale = 0.65 + (1 - speedNorm * 0.32) * 0.45;
        const dirSign = car.speed >= -0.2 ? 1 : -1;
        const targetSteer = -steerInput * 0.48;
        car.steerAngle += (targetSteer - car.steerAngle) * Math.min(1, safeDt * 12);

        if (Math.abs(car.speed) > 0.35) {
          const turnMult = braking ? 1.48 : 1.0;
          const yawRate = -steerInput * car.turnRate * speedSteerScale * turnMult * dirSign;
          car.mesh.rotation.y += yawRate * safeDt;
        }

        // Slip-angle lateral grip: velocity direction chases nose heading smoothly
        const activeGrip = braking ? car.driftGrip : car.grip;
        const yawDelta = shortestAngleDiff(car.mesh.rotation.y, car.velYaw);
        car.velYaw += yawDelta * Math.min(1, activeGrip * safeDt);
      } else {
        car.speed *= Math.pow(0.14, safeDt);
        car.steerAngle *= Math.pow(0.05, safeDt);
        car.velYaw += shortestAngleDiff(car.mesh.rotation.y, car.velYaw) * Math.min(1, 6 * safeDt);
      }

      // Move along velocity vector (gives authentic cornering & drift arc)
      const prevX = car.mesh.position.x;
      const prevZ = car.mesh.position.z;
      car.mesh.position.x += Math.sin(car.velYaw) * car.speed * safeDt;
      car.mesh.position.z += Math.cos(car.velYaw) * car.speed * safeDt;

      if (typeof collisionResolver === 'function') {
        const hit = collisionResolver(car.mesh.position, car.radius || 2.0);
        if (hit) {
          const moved = Math.hypot(car.mesh.position.x - prevX, car.mesh.position.z - prevZ);
          const impactMag = Math.min(1, Math.abs(prevSpeed) / 22);
          if (impactMag > 0.22) {
            car.lastImpact = Math.max(car.lastImpact, impactMag);
            lastImpact = Math.max(lastImpact, impactMag);
          }
          if (moved < 0.08 || Math.abs(car.speed) > 3) {
            car.speed *= -0.25;
            car.velYaw = car.mesh.rotation.y;
          }
        }
      }

      // Chassis pitch (accel squat / brake dive) & roll (lateral slip)
      const accelRate = (car.speed - prevSpeed) / Math.max(0.001, safeDt);
      const slipAngle = shortestAngleDiff(car.mesh.rotation.y, car.velYaw);
      const targetPitch = Math.max(-0.08, Math.min(0.07, -accelRate * 0.0045 - (braking ? 0.04 : 0)));
      const targetRoll = Math.max(-0.12, Math.min(0.12, slipAngle * 0.42 + steerInput * Math.min(1, Math.abs(car.speed) / 24) * 0.045));

      car.pitch += (targetPitch - car.pitch) * Math.min(1, safeDt * 10);
      car.roll += (targetRoll - car.roll) * Math.min(1, safeDt * 10);

      if (car.bodyPivot) {
        car.bodyPivot.rotation.x = car.pitch;
        car.bodyPivot.rotation.z = car.roll;
      }

      // Front wheel steering pivots & wheel spin
      for (const pivot of car.frontPivots || []) {
        pivot.rotation.y = car.steerAngle;
      }
      car.wheelSpin += (car.speed * safeDt) / 0.42;
      for (const wheel of car.spinWheels || []) {
        wheel.rotation.x = car.wheelSpin;
      }

      // Brake & reverse taillight glow
      if (car.taillightMat) {
        const isReversing = isDriven && throttle < -0.05 && car.speed < 0.5;
        if (isReversing) {
          car.taillightMat.color.setHex(0xf8fafc);
          car.taillightMat.emissive.setHex(0xe2e8f0);
          car.taillightMat.emissiveIntensity = 1.1;
        } else if (braking || (isDriven && throttle < -0.1 && car.speed > 1.5)) {
          car.taillightMat.color.setHex(0xff002b);
          car.taillightMat.emissive.setHex(0xff002b);
          car.taillightMat.emissiveIntensity = 1.4;
        } else {
          car.taillightMat.color.setHex(0xff1e42);
          car.taillightMat.emissive.setHex(0xff1e42);
          car.taillightMat.emissiveIntensity = 0.45;
        }
      }
    }

    resolveCarCollisions();
    if (typeof collisionResolver === 'function') {
      for (const car of cars) collisionResolver(car.mesh.position, car.radius || 2.0);
    }
  }

  return {
    init,
    update,
    setNightFactor,
    getExitPosition,
    list: cars,
    get lastImpact() { return lastImpact; }
  };
})();
