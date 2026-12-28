// traffic.js - Full replacement for Neon Vice Round 9 (Guaranteed Visible Traffic + Peds)
// Exposes: window.NeonViceTraffic = { init(scene, THREE), update(dt, activeCar, resolveCollisions, onPlayerCarHit), list, peds }

window.NeonViceTraffic = (function () {
  const list = [];
  const peds = [];

  let seed = 9001;
  function rand() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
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

    // Neon roof strip so traffic pops against asphalt in day & night
    const roofStrip = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.08, 1.6),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    roofStrip.position.set(0, 1.58, -0.15);
    carGroup.add(roofStrip);

    const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.3, 10);
    wheelGeo.rotateZ(Math.PI * 0.5);
    const wheelMat = new THREE.MeshBasicMaterial({ color: 0x16181d });
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
    const tlMat = new THREE.MeshBasicMaterial({ color: 0xff1e42 });

    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(s * 1.06, 0.38, 1.3);
      carGroup.add(w);
      const w2 = w.clone();
      w2.position.z = -1.3;
      carGroup.add(w2);

      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.12), hlMat);
      hl.position.set(s * 0.66, 0.68, 2.14);
      carGroup.add(hl);
    }

    const tl = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.18, 0.12), tlMat);
    tl.position.set(0, 0.68, -2.14);
    carGroup.add(tl);

    return carGroup;
  }

  function init(scene, THREE) {
    list.length = 0;
    peds.length = 0;
    seed = 9001;

    const group = new THREE.Group();

    const roadXCoords = [-300, -150, 0, 150];
    const roadZCoords = [-300, -150, 0, 150, 300];
    const carColors = [0xff4d6d, 0x38bdf8, 0xfbbf24, 0x34d399, 0xc084fc, 0xf8fafc];

    // Guaranteed visible starter-boulevard traffic so you see cars immediately
    const guaranteedSpawns = [
      { axis: 'NS', lane: 0, laneOffset: 4.2, z: -26, dir: 1, speed: 15, color: 0x38bdf8 },
      { axis: 'NS', lane: 0, laneOffset: -4.2, z: 48, dir: -1, speed: 14, color: 0xfbbf24 },
      { axis: 'NS', lane: 0, laneOffset: 4.2, z: -86, dir: 1, speed: 17, color: 0x34d399 },
      { axis: 'EW', lane: 0, laneOffset: 4.2, x: -45, dir: 1, speed: 16, color: 0xff4d6d }
    ];

    guaranteedSpawns.forEach((sp, i) => {
      const carGroup = buildTrafficCarMesh(THREE, sp.color);
      if (sp.axis === 'NS') {
        carGroup.position.set(sp.lane + sp.laneOffset, 0, sp.z);
        carGroup.rotation.y = sp.dir > 0 ? 0 : Math.PI;
      } else {
        carGroup.position.set(sp.x, 0, sp.lane + sp.laneOffset);
        carGroup.rotation.y = sp.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      }
      group.add(carGroup);
      list.push({
        id: `ai_starter_${i}`,
        axis: sp.axis,
        dir: sp.dir,
        mesh: carGroup,
        speed: sp.speed,
        radius: 2.1,
        hitCooldown: 0
      });
    });

    // Additional grid traffic
    for (let i = 0; i < 20; i++) {
      const axis = i % 2 === 0 ? 'NS' : 'EW';
      const dir = rand() > 0.5 ? 1 : -1;
      const color = carColors[i % carColors.length];
      const carGroup = buildTrafficCarMesh(THREE, color);

      if (axis === 'NS') {
        const lane = roadXCoords[Math.floor(rand() * roadXCoords.length)];
        const z = -340 + rand() * 680;
        carGroup.position.set(lane + dir * 4.2, 0, z);
        carGroup.rotation.y = dir > 0 ? 0 : Math.PI;
        group.add(carGroup);
        list.push({ id: `ai_${i}`, axis, dir, mesh: carGroup, speed: 12 + rand() * 10, radius: 2.1, hitCooldown: 0 });
      } else {
        const lane = roadZCoords[Math.floor(rand() * roadZCoords.length)];
        const x = -340 + rand() * 520;
        carGroup.position.set(x, 0, lane + dir * 4.2);
        carGroup.rotation.y = dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        group.add(carGroup);
        list.push({ id: `ai_${i}`, axis, dir, mesh: carGroup, speed: 12 + rand() * 10, radius: 2.1, hitCooldown: 0 });
      }
    }

    // Sidewalk pedestrians (including 4 near spawn boulevard)
    const pedColors = [0xff2a85, 0x00f5d4, 0xffbe0b, 0x9b5de5, 0xf8fafc];
    for (let p = 0; p < 32; p++) {
      const isStarter = p < 4;
      const roadX = isStarter ? 0 : roadXCoords[p % roadXCoords.length];
      const side = p % 2 === 0 ? -1 : 1;
      const px = roadX + side * 10.6;
      const pz = isStarter ? -12 + p * 9 : -340 + rand() * 680;
      const dir = rand() > 0.5 ? 1 : -1;

      const pedMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 1.75, 0.55),
        new THREE.MeshStandardMaterial({ color: pedColors[p % pedColors.length], roughness: 0.65 })
      );
      pedMesh.position.set(px, 0.87, pz);
      group.add(pedMesh);

      peds.push({ mesh: pedMesh, baseX: px, dir, speed: 2.4 + rand() * 1.6 });
    }

    scene.add(group);
    window.__NVTRAFFIC_LOADED__ = true;
    return { list, peds };
  }

  function update(dt, activeCar, resolveCollisions, onPlayerCarHit) {
    for (const ai of list) {
      if (ai.hitCooldown > 0) ai.hitCooldown -= dt;

      const fx = Math.sin(ai.mesh.rotation.y);
      const fz = Math.cos(ai.mesh.rotation.y);
      ai.mesh.position.x += fx * ai.speed * dt;
      ai.mesh.position.z += fz * ai.speed * dt;

      if (ai.mesh.position.z > 410) ai.mesh.position.z = -410;
      if (ai.mesh.position.z < -410) ai.mesh.position.z = 410;
      if (ai.mesh.position.x > 210) ai.mesh.position.x = -410;
      if (ai.mesh.position.x < -410) ai.mesh.position.x = 210;

      if (typeof resolveCollisions === 'function') {
        resolveCollisions(ai.mesh.position, ai.radius);
      }

      if (activeCar && ai.hitCooldown <= 0) {
        const dx = activeCar.mesh.position.x - ai.mesh.position.x;
        const dz = activeCar.mesh.position.z - ai.mesh.position.z;
        const minDist = (activeCar.radius || 2.15) + ai.radius;
        const distSq = dx * dx + dz * dz;

        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq) || 0.001;
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = minDist - dist;

          activeCar.mesh.position.x += nx * overlap * 0.55;
          activeCar.mesh.position.z += nz * overlap * 0.55;
          ai.mesh.position.x -= nx * overlap * 0.45;
          ai.mesh.position.z -= nz * overlap * 0.45;

          const impactSpeed = Math.abs(activeCar.speed);
          activeCar.speed *= 0.45;
          ai.speed = Math.max(4, ai.speed * 0.35);
          ai.hitCooldown = 1.1;

          if (typeof onPlayerCarHit === 'function' && impactSpeed > 6) {
            onPlayerCarHit(impactSpeed);
          }
        }
      }
    }

    for (const ped of peds) {
      ped.mesh.position.z += ped.dir * ped.speed * dt;
      if (ped.mesh.position.z > 380) ped.dir = -1;
      if (ped.mesh.position.z < -380) ped.dir = 1;

      if (activeCar) {
        const dx = ped.mesh.position.x - activeCar.mesh.position.x;
        const dz = ped.mesh.position.z - activeCar.mesh.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 6.5 && dist > 0.01) {
          ped.mesh.position.x += (dx / dist) * 5.5 * dt;
        } else {
          ped.mesh.position.x += (ped.baseX - ped.mesh.position.x) * Math.min(1, dt * 1.5);
        }
      }
    }
  }

  return { init, update, list, peds };
})();
