// traffic.js - Full file for Neon Vice Round 8 (AI Traffic + Pedestrians)
// Exposes: window.NeonViceTraffic = { init(scene, THREE, cityData), update(dt, playerCar, resolveCollisions, nightFactor), list, peds }

window.NeonViceTraffic = (function () {
  const list = [];
  const peds = [];

  let seed = 9001;
  function rand() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function init(scene, THREE) {
    list.length = 0;
    peds.length = 0;
    seed = 9001;

    const group = new THREE.Group();

    const roadXCoords = [-300, -150, 0, 150];
    const roadZCoords = [-300, -150, 0, 150, 300];

    const carColors = [0xe63946, 0x4cc9f0, 0xf77f00, 0x8ac926, 0xb5179e, 0xe9ecef];
    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 10);
    wheelGeo.rotateZ(Math.PI * 0.5);
    const wheelMat = new THREE.MeshBasicMaterial({ color: 0x16181d });
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
    const tlMat = new THREE.MeshBasicMaterial({ color: 0xff1e42 });

    // Spawn 18 AI traffic cars along the avenues
    for (let i = 0; i < 18; i++) {
      const axis = i % 2 === 0 ? 'NS' : 'EW';
      const dir = rand() > 0.5 ? 1 : -1;
      const color = carColors[i % carColors.length];

      const carGroup = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.95, 0.85, 4.1),
        new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.5 })
      );
      body.position.y = 0.62;
      carGroup.add(body);

      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 0.52, 2.0),
        new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.15, metalness: 0.8 })
      );
      cabin.position.set(0, 1.22, -0.15);
      carGroup.add(cabin);

      for (const s of [-1, 1]) {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.position.set(s * 1.02, 0.36, 1.25);
        carGroup.add(w);
        const w2 = w.clone();
        w2.position.z = -1.25;
        carGroup.add(w2);

        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.1), hlMat);
        hl.position.set(s * 0.62, 0.65, 2.08);
        carGroup.add(hl);
      }

      const tl = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.15, 0.1), tlMat);
      tl.position.set(0, 0.65, -2.08);
      carGroup.add(tl);

      let x = 0;
      let z = 0;
      let yaw = 0;

      if (axis === 'NS') {
        const lane = roadXCoords[Math.floor(rand() * roadXCoords.length)];
        x = lane + dir * 3.6;
        z = -360 + rand() * 720;
        yaw = dir > 0 ? 0 : Math.PI;
      } else {
        const lane = roadZCoords[Math.floor(rand() * roadZCoords.length)];
        x = -360 + rand() * 540;
        z = lane + dir * 3.6;
        yaw = dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      }

      carGroup.position.set(x, 0, z);
      carGroup.rotation.y = yaw;
      group.add(carGroup);

      list.push({
        id: `ai_${i}`,
        axis,
        dir,
        mesh: carGroup,
        speed: 12 + rand() * 10,
        radius: 2.0,
        hitCooldown: 0
      });
    }

    // Spawn 28 sidewalk pedestrians
    const pedColors = [0xff2a85, 0x00f5d4, 0xffbe0b, 0x9b5de5, 0xf1faee];
    for (let p = 0; p < 28; p++) {
      const roadX = roadXCoords[p % roadXCoords.length];
      const side = p % 2 === 0 ? -1 : 1;
      const px = roadX + side * 10.6;
      const pz = -340 + rand() * 680;
      const dir = rand() > 0.5 ? 1 : -1;

      const pedMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 1.65, 0.45),
        new THREE.MeshStandardMaterial({ color: pedColors[p % pedColors.length], roughness: 0.7 })
      );
      pedMesh.position.set(px, 0.82, pz);
      group.add(pedMesh);

      peds.push({
        mesh: pedMesh,
        baseX: px,
        dir,
        speed: 2.2 + rand() * 1.8
      });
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

      // Wrap around city bounds
      if (ai.mesh.position.z > 410) ai.mesh.position.z = -410;
      if (ai.mesh.position.z < -410) ai.mesh.position.z = 410;
      if (ai.mesh.position.x > 210) ai.mesh.position.x = -410;
      if (ai.mesh.position.x < -410) ai.mesh.position.x = 210;

      if (typeof resolveCollisions === 'function') {
        resolveCollisions(ai.mesh.position, ai.radius);
      }

      // Collision with player's driven car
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
