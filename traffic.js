// traffic.js - Full replacement for Neon Vice Round 12
// Fixes: Replaced ugly cone beams with soft low-profile ground light pools.

window.NeonViceTraffic = (function () {
  const list = [];
  const peds = [];

  let seed = 9001;
  function rand() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function createHumanRig(THREE, shirtColor, pantsColor, skinColor, accentColor) {
    const root = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.65 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.55 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.8 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x1b1924, roughness: 0.7 });
    const accentMat = new THREE.MeshBasicMaterial({ color: accentColor });

    const leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(-0.14, 0.76, 0);
    const lLeg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.72, 0.22), pantsMat);
    lLeg.position.y = -0.36;
    leftLegPivot.add(lLeg);
    root.add(leftLegPivot);

    const rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(0.14, 0.76, 0);
    const rLeg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.72, 0.22), pantsMat);
    rLeg.position.y = -0.36;
    rightLegPivot.add(rLeg);
    root.add(rightLegPivot);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.64, 0.3), shirtMat);
    torso.position.y = 1.08;
    root.add(torso);

    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.37, 1.34, 0);
    const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.16), shirtMat);
    lArm.position.y = -0.26;
    leftArmPivot.add(lArm);
    root.add(leftArmPivot);

    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.37, 1.34, 0);
    const rArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.16), shirtMat);
    rArm.position.y = -0.26;
    rightArmPivot.add(rArm);
    root.add(rightArmPivot);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.34), skinMat);
    head.position.y = 1.58;
    root.add(head);

    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.36), hairMat);
    hair.position.set(0, 1.74, -0.02);
    root.add(hair);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.07), accentMat);
    visor.position.set(0, 1.6, 0.18);
    root.add(visor);

    return { root, leftLegPivot, rightLegPivot, leftArmPivot, rightArmPivot };
  }

  function buildTrafficCarMesh(THREE, color) {
    const carGroup = new THREE.Group();

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(2.05, 0.92, 4.2),
      new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.55 })
    );
    body.position.y = 0.66;
    carGroup.add(body);

    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.68, 0.56, 2.05),
      new THREE.MeshStandardMaterial({ color: 0x101828, roughness: 0.15, metalness: 0.85 })
    );
    cabin.position.set(0, 1.28, -0.15);
    carGroup.add(cabin);

    const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.3, 10);
    wheelGeo.rotateZ(Math.PI * 0.5);
    const wheelMat = new THREE.MeshBasicMaterial({ color: 0x16181d });
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
    const tlMat = new THREE.MeshBasicMaterial({ color: 0xff1e42 });
    const poolMat = new THREE.MeshBasicMaterial({
      color: 0xfff3c4, transparent: true, opacity: 0, depthWrite: false
    });

    const lightPools = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(s * 1.06, 0.38, 1.3);
      carGroup.add(w);
      const w2 = w.clone();
      w2.position.z = -1.3;
      carGroup.add(w2);

      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.1), hlMat);
      hl.position.set(s * 0.66, 0.66, 2.12);
      carGroup.add(hl);

      const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 5.0), poolMat.clone());
      pool.rotation.x = -Math.PI * 0.5;
      pool.position.set(s * 0.66, 0.05, 4.7);
      pool.visible = false;
      carGroup.add(pool);
      lightPools.push(pool);
    }

    const tl = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.18, 0.12), tlMat);
    tl.position.set(0, 0.68, -2.14);
    carGroup.add(tl);

    return { carGroup, lightPools };
  }

  function init(scene, THREE) {
    list.length = 0;
    peds.length = 0;
    seed = 9001;

    const group = new THREE.Group();
    const roadXCoords = [-300, -150, 0, 150];
    const roadZCoords = [-300, -150, 0, 150, 300];
    const carColors = [0xff4d6d, 0x38bdf8, 0xfbbf24, 0x34d399, 0xc084fc, 0xf8fafc];

    const guaranteedSpawns = [
      { axis: 'NS', lane: 0, laneOffset: 4.2, z: -26, dir: 1, speed: 15, color: 0x38bdf8 },
      { axis: 'NS', lane: 0, laneOffset: -4.2, z: 48, dir: -1, speed: 14, color: 0xfbbf24 },
      { axis: 'NS', lane: 0, laneOffset: 4.2, z: -86, dir: 1, speed: 17, color: 0x34d399 },
      { axis: 'EW', lane: 0, laneOffset: 4.2, x: -45, dir: 1, speed: 16, color: 0xff4d6d }
    ];

    guaranteedSpawns.forEach((sp, i) => {
      const { carGroup, lightPools } = buildTrafficCarMesh(THREE, sp.color);
      if (sp.axis === 'NS') {
        carGroup.position.set(sp.lane + sp.laneOffset, 0, sp.z);
        carGroup.rotation.y = sp.dir > 0 ? 0 : Math.PI;
      } else {
        carGroup.position.set(sp.x, 0, sp.lane + sp.laneOffset);
        carGroup.rotation.y = sp.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      }
      group.add(carGroup);
      list.push({ id: `ai_starter_${i}`, axis: sp.axis, dir: sp.dir, mesh: carGroup, lightPools, speed: sp.speed, radius: 2.1, hitCooldown: 0 });
    });

    for (let i = 0; i < 20; i++) {
      const axis = i % 2 === 0 ? 'NS' : 'EW';
      const dir = rand() > 0.5 ? 1 : -1;
      const color = carColors[i % carColors.length];
      const { carGroup, lightPools } = buildTrafficCarMesh(THREE, color);

      if (axis === 'NS') {
        const lane = roadXCoords[Math.floor(rand() * roadXCoords.length)];
        carGroup.position.set(lane + dir * 4.2, 0, -340 + rand() * 680);
        carGroup.rotation.y = dir > 0 ? 0 : Math.PI;
      } else {
        const lane = roadZCoords[Math.floor(rand() * roadZCoords.length)];
        carGroup.position.set(-340 + rand() * 520, 0, lane + dir * 4.2);
        carGroup.rotation.y = dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      }
      group.add(carGroup);
      list.push({ id: `ai_${i}`, axis, dir, mesh: carGroup, lightPools, speed: 12 + rand() * 10, radius: 2.1, hitCooldown: 0 });
    }

    const shirtColors = [0xff2a85, 0x00f5d4, 0xffbe0b, 0x9b5de5, 0x38bdf8, 0xf8fafc];
    const pantsColors = [0x1e293b, 0x334155, 0x0f172a, 0x3f3f46];
    const skinColors = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524];

    for (let p = 0; p < 28; p++) {
      const isStarter = p < 4;
      const roadX = isStarter ? 0 : roadXCoords[p % roadXCoords.length];
      const side = p % 2 === 0 ? -1 : 1;
      const px = roadX + side * 11.2;
      const pz = isStarter ? -10 + p * 8 : -340 + rand() * 680;
      const dir = rand() > 0.5 ? 1 : -1;

      const rig = createHumanRig(
        THREE,
        shirtColors[p % shirtColors.length],
        pantsColors[p % pantsColors.length],
        skinColors[p % skinColors.length],
        shirtColors[(p + 2) % shirtColors.length]
      );
      rig.root.position.set(px, 0.08, pz);
      rig.root.rotation.y = dir > 0 ? 0 : Math.PI;
      group.add(rig.root);
      peds.push({ rig, mesh: rig.root, baseX: px, dir, speed: 2.2 + rand() * 1.4, phase: rand() * Math.PI * 2 });
    }

    scene.add(group);
    window.__NVTRAFFIC_LOADED__ = true;
    return { list, peds };
  }

  function setNightFactor(nightFactor) {
    const nf = Math.max(0, Math.min(1, nightFactor));
    const op = nf > 0.3 ? (nf - 0.3) * 0.2 : 0;
    for (const ai of list) {
      for (const pool of ai.lightPools || []) {
        pool.material.opacity = op;
        pool.visible = op > 0.01;
      }
    }
  }

  function update(dt, activeCar, resolveCollisions, onPlayerCarHit) {
    for (const ai of list) {
      if (ai.hitCooldown > 0) ai.hitCooldown -= dt;
      ai.mesh.position.x += Math.sin(ai.mesh.rotation.y) * ai.speed * dt;
      ai.mesh.position.z += Math.cos(ai.mesh.rotation.y) * ai.speed * dt;

      if (ai.mesh.position.z > 410) ai.mesh.position.z = -410;
      if (ai.mesh.position.z < -410) ai.mesh.position.z = 410;
      if (ai.mesh.position.x > 210) ai.mesh.position.x = -410;
      if (ai.mesh.position.x < -410) ai.mesh.position.x = 210;

      if (typeof resolveCollisions === 'function') resolveCollisions(ai.mesh.position, ai.radius);

      if (activeCar && ai.hitCooldown <= 0) {
        const dx = activeCar.mesh.position.x - ai.mesh.position.x;
        const dz = activeCar.mesh.position.z - ai.mesh.position.z;
        const minDist = (activeCar.radius || 2.15) + ai.radius;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq) || 0.001;
          const nx = dx / dist, nz = dz / dist, overlap = minDist - dist;
          activeCar.mesh.position.x += nx * overlap * 0.55;
          activeCar.mesh.position.z += nz * overlap * 0.55;
          ai.mesh.position.x -= nx * overlap * 0.45;
          ai.mesh.position.z -= nz * overlap * 0.45;
          const impactSpeed = Math.abs(activeCar.speed);
          activeCar.speed *= 0.45;
          ai.speed = Math.max(4, ai.speed * 0.35);
          ai.hitCooldown = 1.1;
          if (typeof onPlayerCarHit === 'function' && impactSpeed > 6) onPlayerCarHit(impactSpeed);
        }
      }
    }

    for (const ped of peds) {
      ped.mesh.position.z += ped.dir * ped.speed * dt;
      if (ped.mesh.position.z > 380) { ped.dir = -1; ped.mesh.rotation.y = Math.PI; }
      if (ped.mesh.position.z < -380) { ped.dir = 1; ped.mesh.rotation.y = 0; }

      if (activeCar) {
        const dx = ped.mesh.position.x - activeCar.mesh.position.x;
        const dz = ped.mesh.position.z - activeCar.mesh.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 6.5 && dist > 0.01) ped.mesh.position.x += (dx / dist) * 5.5 * dt;
        else ped.mesh.position.x += (ped.baseX - ped.mesh.position.x) * Math.min(1, dt * 1.5);
      }

      ped.phase += dt * ped.speed * 3.6;
      const swing = Math.sin(ped.phase) * 0.55;
      ped.rig.leftLegPivot.rotation.x = swing;
      ped.rig.rightLegPivot.rotation.x = -swing;
      ped.rig.leftArmPivot.rotation.x = -swing * 0.75;
      ped.rig.rightArmPivot.rotation.x = swing * 0.75;
    }
  }

  return { init, update, setNightFactor, list, peds, createHumanRig };
})();
