// cars.js - Full replacement for Neon Vice Round 18
// Adds: Detailed multi-part Bikes, Cars, Helicopters, Planes, and Boats.
// No shadow maps or castShadow/receiveShadow flags (zero-shadow mobile pipeline).
// Preserves: NeonViceCars.init, update, setNightFactor, getExitPosition, list, lastImpact.

window.NeonViceCars = (function () {
  const cars = [];
  let flashTime = 0;
  let lastImpact = 0;

  function createWheel(THREE, radius, width, tireMat, rimMat) {
    const pivot = new THREE.Group();
    const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 14);
    tireGeo.rotateZ(Math.PI * 0.5);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    pivot.add(tire);

    const hubGeo = new THREE.CylinderGeometry(radius * 0.5, radius * 0.5, width * 1.08, 8);
    hubGeo.rotateZ(Math.PI * 0.5);
    const hub = new THREE.Mesh(hubGeo, rimMat);
    pivot.add(hub);
    return { pivot, tire };
  }

  function createBikeMesh(THREE, spec) {
    const group = new THREE.Group();
    const bodyPivot = new THREE.Group();
    bodyPivot.position.y = 0.36;
    group.add(bodyPivot);

    const bodyMat = new THREE.MeshStandardMaterial({ color: spec.bodyColor, roughness: 0.28, metalness: 0.72 });
    const trimMat = new THREE.MeshStandardMaterial({ color: spec.trimColor, emissive: spec.trimColor, emissiveIntensity: 0.55, roughness: 0.25 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.7, metalness: 0.4 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x121418, roughness: 0.88 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 });

    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.36, 1.25), bodyMat);
    tank.position.set(0, 0.56, 0.28);
    bodyPivot.add(tank);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.32, 0.7), bodyMat);
    nose.position.set(0, 0.5, 1.05);
    nose.rotation.x = 0.35;
    bodyPivot.add(nose);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.95), darkMat);
    seat.position.set(0, 0.54, -0.58);
    bodyPivot.add(seat);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.65), trimMat);
    tail.position.set(0, 0.62, -1.18);
    tail.rotation.x = -0.2;
    bodyPivot.add(tail);

    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.95, 6), rimMat);
    fork.position.set(0, 0.38, 1.12);
    fork.rotation.x = -0.32;
    bodyPivot.add(fork);

    const bars = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.06, 0.06), rimMat);
    bars.position.set(0, 0.86, 0.88);
    bodyPivot.add(bars);

    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), new THREE.MeshBasicMaterial({ color: 0xfff8dc }));
    hl.position.set(0, 0.66, 1.38);
    bodyPivot.add(hl);

    const tailBar = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.08), new THREE.MeshBasicMaterial({ color: 0xff1e42 }));
    tailBar.position.set(0, 0.64, -1.52);
    bodyPivot.add(tailBar);

    const frontW = createWheel(THREE, 0.36, 0.2, tireMat, rimMat);
    frontW.pivot.position.set(0, 0.36, 1.32);
    group.add(frontW.pivot);

    const rearW = createWheel(THREE, 0.36, 0.26, tireMat, rimMat);
    rearW.pivot.position.set(0, 0.36, -1.25);
    group.add(rearW.pivot);

    return {
      group,
      bodyPivot,
      frontPivots: [frontW.pivot],
      spinWheels: [frontW.tire, rearW.tire],
      wheelRadius: 0.36,
      trimMat,
      headlights: [hl],
      tailBar,
      taillightMat: tailBar.material,
      lightPools: [],
      rotors: null
    };
  }

  function createCarMesh(THREE, spec) {
    const group = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: spec.bodyColor, roughness: 0.32, metalness: 0.68 });
    const trimMat = new THREE.MeshStandardMaterial({ color: spec.trimColor, emissive: spec.trimColor, emissiveIntensity: 0.45, roughness: 0.25, metalness: 0.5 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0d1522, roughness: 0.1, metalness: 0.9 });
    const bumperMat = new THREE.MeshStandardMaterial({ color: 0x111520, roughness: 0.65, metalness: 0.4 });
    const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
    const taillightMat = new THREE.MeshBasicMaterial({ color: 0xff1e42 });

    const bodyPivot = new THREE.Group();
    bodyPivot.position.y = 0.42;
    group.add(bodyPivot);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(spec.width, spec.height, spec.length), bodyMat);
    chassis.position.y = spec.height * 0.5 - 0.14;
    bodyPivot.add(chassis);

    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.98, 0.24, 0.26), bumperMat);
    frontBumper.position.set(0, -0.06, spec.length * 0.5 + 0.08);
    bodyPivot.add(frontBumper);

    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.98, 0.24, 0.26), bumperMat);
    rearBumper.position.set(0, -0.06, -spec.length * 0.5 - 0.08);
    bodyPivot.add(rearBumper);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.82, spec.height * 0.58, spec.length * 0.46), glassMat);
    cabin.position.set(0, spec.height - 0.02, -spec.length * 0.08);
    bodyPivot.add(cabin);

    const roofPanel = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.74, 0.08, spec.length * 0.36), bodyMat);
    roofPanel.position.set(0, spec.height + 0.28, -spec.length * 0.09);
    bodyPivot.add(roofPanel);

    const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.45, 0.08, spec.length * 0.36), trimMat);
    hoodStripe.position.set(0, spec.height - 0.12, spec.length * 0.26);
    bodyPivot.add(hoodStripe);

    let sirenLeft = null, sirenRight = null;
    if (spec.isPolice) {
      sirenLeft = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 0.35), new THREE.MeshBasicMaterial({ color: 0xff1e42 }));
      sirenLeft.position.set(-0.36, spec.height + 0.38, -spec.length * 0.08);
      bodyPivot.add(sirenLeft);
      sirenRight = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 0.35), new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
      sirenRight.position.set(0.36, spec.height + 0.38, -spec.length * 0.08);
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

    const tireMat = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.85 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.3 });
    const xOff = spec.width * 0.5 + 0.06, zOff = spec.length * 0.32;

    const frontPivots = [], spinWheels = [];
    for (const [wx, wy, wz, front] of [
      [-xOff, 0.42, zOff, true],
      [xOff, 0.42, zOff, true],
      [-xOff, 0.42, -zOff, false],
      [xOff, 0.42, -zOff, false]
    ]) {
      const w = createWheel(THREE, 0.42, 0.32, tireMat, rimMat);
      w.pivot.position.set(wx, wy, wz);
      group.add(w.pivot);
      spinWheels.push(w.tire);
      if (front) frontPivots.push(w.pivot);
    }

    return { group, bodyPivot, frontPivots, spinWheels, wheelRadius: 0.42, trimMat, headlights, tailBar, taillightMat, lightPools, sirenLeft, sirenRight, rotors: null };
  }

  function createHeliMesh(THREE, spec) {
    const group = new THREE.Group();
    const bodyPivot = new THREE.Group();
    bodyPivot.position.y = 1.4;
    group.add(bodyPivot);

    const bodyMat = new THREE.MeshStandardMaterial({ color: spec.bodyColor, roughness: 0.3, metalness: 0.72 });
    const trimMat = new THREE.MeshStandardMaterial({ color: spec.trimColor, emissive: spec.trimColor, emissiveIntensity: 0.55, roughness: 0.25 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.85 });
    const skidMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.4 });

    const fuselage = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.55, 4.6), bodyMat);
    bodyPivot.add(fuselage);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.15, 1.8), glassMat);
    canopy.position.set(0, 0.05, 1.85);
    bodyPivot.add(canopy);

    const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.52, 4.4), trimMat);
    tailBoom.position.set(0, 0.35, -4.1);
    bodyPivot.add(tailBoom);

    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.5, 0.9), bodyMat);
    tailFin.position.set(0, 0.95, -6.0);
    bodyPivot.add(tailFin);

    for (const side of [-1, 1]) {
      const skid = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 4.2), skidMat);
      skid.position.set(side * 1.05, -1.25, 0);
      group.add(skid);
      for (const sz of [-1.2, 1.2]) {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.65, 6), skidMat);
        strut.position.set(side * 0.95, -0.95, sz);
        strut.rotation.z = side * 0.28;
        group.add(strut);
      }
    }

    const mainRotor = new THREE.Group();
    mainRotor.position.set(0, 1.05, 0.15);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.55, 8), skidMat);
    mainRotor.add(mast);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.06, 0.34), new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }));
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 8.6), new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }));
    mainRotor.add(blade1, blade2);
    bodyPivot.add(mainRotor);

    const tailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.35, 0.2), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    tailRotor.position.set(0.22, 1.0, -6.15);
    bodyPivot.add(tailRotor);

    const tailBar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.16, 0.1), new THREE.MeshBasicMaterial({ color: 0xff1e42 }));
    tailBar.position.set(0, -0.2, -2.35);
    bodyPivot.add(tailBar);

    return { group, bodyPivot, frontPivots: [], spinWheels: [], wheelRadius: 0.42, trimMat, headlights: [], tailBar, taillightMat: tailBar.material, lightPools: [], rotors: { mainRotor, tailRotor } };
  }

  function createPlaneMesh(THREE, spec) {
    const group = new THREE.Group();
    const bodyPivot = new THREE.Group();
    bodyPivot.position.y = 1.05;
    group.add(bodyPivot);

    const bodyMat = new THREE.MeshStandardMaterial({ color: spec.bodyColor, roughness: 0.28, metalness: 0.65 });
    const trimMat = new THREE.MeshStandardMaterial({ color: spec.trimColor, emissive: spec.trimColor, emissiveIntensity: 0.45, roughness: 0.3 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.9 });
    const gearMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });

    const fuselage = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.45, 7.6), bodyMat);
    bodyPivot.add(fuselage);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(1.05, 2.1, 6), trimMat);
    nose.rotation.x = Math.PI * 0.5;
    nose.position.set(0, 0, 4.8);
    bodyPivot.add(nose);

    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.72, 2.3), glassMat);
    cockpit.position.set(0, 0.85, 0.85);
    bodyPivot.add(cockpit);

    const mainWing = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.22, 2.2), bodyMat);
    mainWing.position.set(0, 0.12, 0.45);
    bodyPivot.add(mainWing);

    const wingTipL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.85, 1.4), trimMat);
    wingTipL.position.set(-5.7, 0.5, 0.35);
    const wingTipR = wingTipL.clone();
    wingTipR.position.x = 5.7;
    bodyPivot.add(wingTipL, wingTipR);

    const tailWing = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.16, 1.15), bodyMat);
    tailWing.position.set(0, 0.25, -3.45);
    const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.1, 1.55), trimMat);
    vTail.position.set(0, 1.1, -3.35);
    bodyPivot.add(tailWing, vTail);

    const propGroup = new THREE.Group();
    propGroup.position.set(0, 0, 5.9);
    const propBlade = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.2, 0.08), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
    propGroup.add(propBlade);
    bodyPivot.add(propGroup);

    const spinWheels = [];
    for (const [gx, gz] of [[-1.6, 1.4], [1.6, 1.4], [0, -2.5]]) {
      const w = createWheel(THREE, 0.42, 0.28, gearMat, trimMat);
      w.pivot.position.set(gx, 0.42, gz);
      group.add(w.pivot);
      spinWheels.push(w.tire);
    }

    const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.1), new THREE.MeshBasicMaterial({ color: 0xff1e42 }));
    tailBar.position.set(0, -0.1, -3.85);
    bodyPivot.add(tailBar);

    return { group, bodyPivot, frontPivots: [], spinWheels, wheelRadius: 0.42, trimMat, headlights: [], tailBar, taillightMat: tailBar.material, lightPools: [], rotors: { mainRotor: propGroup, tailRotor: null } };
  }

  function createBoatMesh(THREE, spec) {
    const group = new THREE.Group();
    const bodyPivot = new THREE.Group();
    bodyPivot.position.y = 0.25;
    group.add(bodyPivot);

    const hullMat = new THREE.MeshStandardMaterial({ color: spec.bodyColor, roughness: 0.26, metalness: 0.55 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
    const trimMat = new THREE.MeshStandardMaterial({ color: spec.trimColor, emissive: spec.trimColor, emissiveIntensity: 0.55, roughness: 0.25 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.9 });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.05, 7.2), hullMat);
    hull.position.y = 0.35;
    bodyPivot.add(hull);

    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.98, 2.6, 4), hullMat);
    bow.rotation.x = Math.PI * 0.5;
    bow.rotation.y = Math.PI * 0.25;
    bow.scale.set(1, 0.45, 1);
    bow.position.set(0, 0.48, 4.7);
    bodyPivot.add(bow);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.18, 6.4), deckMat);
    deck.position.set(0, 0.92, -0.1);
    bodyPivot.add(deck);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.95, 1.15, 2.4), glassMat);
    cabin.position.set(0, 1.52, -0.35);
    bodyPivot.add(cabin);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.22, 6.8), trimMat);
    stripe.position.set(0, 0.68, 0);
    bodyPivot.add(stripe);

    const motor = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.1, 0.9), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.3 }));
    motor.position.set(0, 0.75, -4.05);
    bodyPivot.add(motor);

    const wake = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 7.5),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    wake.rotation.x = -Math.PI * 0.5;
    wake.position.set(0, -0.12, -7.2);
    bodyPivot.add(wake);

    const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 0.1), new THREE.MeshBasicMaterial({ color: 0xff1e42 }));
    tailBar.position.set(0, 0.9, -3.65);
    bodyPivot.add(tailBar);

    return { group, bodyPivot, frontPivots: [], spinWheels: [], wheelRadius: 0.42, trimMat, headlights: [], tailBar, taillightMat: tailBar.material, lightPools: [], rotors: null };
  }

  function init(scene, THREE) {
    cars.length = 0;
    lastImpact = 0;

    const specs = [
      { id: 'neon_bike', type: 'bike', name: 'Neon Bike', x: 21.5, y: 0, z: 18, yaw: 0, width: 1.1, height: 1.0, length: 2.6, maxSpeed: 44, accel: 56, turnRate: 3.3, grip: 7.2, driftGrip: 3.1, radius: 1.45, bodyColor: 0x00f5d4, trimColor: 0xff2a85, isPolice: false },
      { id: 'vice_coupe', type: 'car', name: 'Vice Coupe', x: 25.5, y: 0, z: 18, yaw: 0, width: 2.1, height: 0.85, length: 4.4, maxSpeed: 38, accel: 46, turnRate: 2.65, grip: 5.8, driftGrip: 2.2, radius: 2.15, bodyColor: 0xff2a85, trimColor: 0x00f5d4, isPolice: false },
      { id: 'ocean_cruiser', type: 'car', name: 'Ocean Cruiser', x: 30.5, y: 0.02, z: 18, yaw: 0, width: 2.7, height: 1.05, length: 5.8, maxSpeed: 31, accel: 34, turnRate: 1.95, grip: 4.6, driftGrip: 1.8, radius: 2.8, bodyColor: 0x1b4965, trimColor: 0xffbe0b, isPolice: false },
      { id: 'cop_1', type: 'car', name: 'NVPD Cruiser', x: -26, y: 0, z: -68, yaw: 0, width: 2.15, height: 0.9, length: 4.6, maxSpeed: 36, accel: 42, turnRate: 2.5, grip: 5.4, driftGrip: 2.0, radius: 2.2, bodyColor: 0x0f172a, trimColor: 0xf8fafc, isPolice: true },
      { id: 'cop_2', type: 'car', name: 'NVPD Interceptor', x: -26, y: 0, z: -76, yaw: Math.PI, width: 2.15, height: 0.9, length: 4.6, maxSpeed: 39, accel: 45, turnRate: 2.55, grip: 5.6, driftGrip: 2.1, radius: 2.2, bodyColor: 0x0f172a, trimColor: 0xf8fafc, isPolice: true },
      { id: 'vice_heli', type: 'heli', name: 'Vice Chopper', x: -75, y: 0, z: 75, yaw: 0.4, width: 2.4, height: 2.2, length: 7.4, maxSpeed: 46, accel: 30, turnRate: 2.1, grip: 4.2, driftGrip: 2.5, radius: 3.1, bodyColor: 0x1e293b, trimColor: 0xffbe0b, isPolice: false },
      { id: 'coastal_plane', type: 'plane', name: 'Coastal Jet', x: 150, y: 0, z: -120, yaw: 0, width: 4.5, height: 2.1, length: 8.2, maxSpeed: 64, accel: 36, turnRate: 1.75, grip: 3.8, driftGrip: 2.2, radius: 3.4, bodyColor: 0xf1f5f9, trimColor: 0x00f5d4, isPolice: false },
      { id: 'bay_boat', type: 'boat', name: 'Bay Speedboat', x: 315, y: 0, z: 24, yaw: -Math.PI * 0.5, width: 3.0, height: 1.6, length: 8.0, maxSpeed: 42, accel: 32, turnRate: 1.85, grip: 4.0, driftGrip: 2.0, radius: 3.3, bodyColor: 0x0284c7, trimColor: 0xffbe0b, isPolice: false }
    ];

    for (const spec of specs) {
      let built;
      if (spec.type === 'bike') built = createBikeMesh(THREE, spec);
      else if (spec.type === 'heli') built = createHeliMesh(THREE, spec);
      else if (spec.type === 'plane') built = createPlaneMesh(THREE, spec);
      else if (spec.type === 'boat') built = createBoatMesh(THREE, spec);
      else built = createCarMesh(THREE, spec);

      built.group.position.set(spec.x, spec.y, spec.z);
      built.group.rotation.y = spec.yaw;
      scene.add(built.group);

      cars.push({
        ...spec,
        mesh: built.group,
        bodyPivot: built.bodyPivot,
        frontPivots: built.frontPivots,
        spinWheels: built.spinWheels,
        wheelRadius: built.wheelRadius || 0.42,
        trimMat: built.trimMat,
        headlights: built.headlights,
        tailBar: built.tailBar,
        taillightMat: built.taillightMat,
        lightPools: built.lightPools,
        sirenLeft: built.sirenLeft || null,
        sirenRight: built.sirenRight || null,
        rotors: built.rotors,
        speed: 0,
        velYaw: spec.yaw,
        steerAngle: 0,
        pitch: 0,
        roll: 0,
        wheelSpin: 0,
        altitude: 0,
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
    const yaw = car.mesh.rotation.y;
    const dist = car.width * 0.5 + 1.6;
    const candidates = [-1, 1];
    for (const side of candidates) {
      const offset = new THREE.Vector3(side * dist, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      const pos = car.mesh.position.clone().add(offset);
      const blockedByCar = cars.some((other) => other.id !== car.id && other.mesh.position.distanceTo(pos) < (other.radius || 2.0) * 0.85);
      if (!blockedByCar) {
        if (window.NeonViceCity && typeof window.NeonViceCity.getGroundY === 'function') {
          pos.y = window.NeonViceCity.getGroundY(pos.x, pos.z);
        }
        return pos;
      }
    }
    const fallback = new THREE.Vector3(-dist, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    return car.mesh.position.clone().add(fallback);
  }

  function shortestAngleDiff(target, current) {
    let diff = (target - current) % (Math.PI * 2);
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  function getSurfaceY(x, z) {
    if (carTypeIsWater(x, z)) return 0;
    if (window.NeonViceCity && typeof window.NeonViceCity.getGroundY === 'function') {
      return window.NeonViceCity.getGroundY(x, z);
    }
    return 0;
  }

  function carTypeIsWater(x, z) {
    return x > 245;
  }

  function resolveCarCollisions() {
    for (let i = 0; i < cars.length; i++) {
      for (let j = i + 1; j < cars.length; j++) {
        const a = cars[i], b = cars[j];
        if (Math.abs(a.mesh.position.y - b.mesh.position.y) > 4.5) continue;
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
          a.speed *= 0.6;
          b.speed *= 0.6;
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
      const braking = isDriven && !!(input && input.brake);
      const throttle = isDriven && input ? (input.moveY || 0) : 0;
      const steerInput = isDriven && input ? (input.moveX || 0) : 0;
      const prevSpeed = car.speed;

      if (car.rotors && car.rotors.mainRotor) {
        const rotorSpeed = isDriven ? 26 : (car.type === 'heli' ? 6 : 2);
        car.rotors.mainRotor.rotation.y += rotorSpeed * safeDt;
        if (car.rotors.tailRotor) car.rotors.tailRotor.rotation.x += rotorSpeed * 1.4 * safeDt;
      }

      const groundY = car.type === 'boat' ? 0 : getSurfaceY(car.mesh.position.x, car.mesh.position.z);

      if (isDriven) {
        if (braking) car.speed *= Math.pow(0.3, safeDt);
        else if (Math.abs(throttle) > 0.04) {
          const speedRatio = Math.abs(car.speed) / car.maxSpeed;
          const torque = throttle > 0 ? Math.max(0.32, 1.0 - speedRatio * 0.55) : 0.85;
          car.speed += throttle * car.accel * torque * safeDt;
        } else car.speed *= Math.pow(0.45, safeDt);

        const minSpd = (car.type === 'heli' || car.type === 'plane') ? 0 : -car.maxSpeed * 0.42;
        car.speed = Math.max(minSpd, Math.min(car.maxSpeed, car.speed));

        const speedNorm = Math.min(1, Math.abs(car.speed) / 14);
        const speedScale = 0.65 + (1 - speedNorm * 0.3) * 0.45;
        const dirSign = car.speed >= -0.2 ? 1 : -1;
        const targetSteer = -steerInput * 0.48;
        car.steerAngle += (targetSteer - car.steerAngle) * Math.min(1, safeDt * 12);

        if (Math.abs(car.speed) > 0.35 || car.type === 'heli') {
          const rate = car.type === 'heli' ? car.turnRate * 0.72 : car.turnRate * speedScale * (braking ? 1.48 : 1.0);
          const inputYaw = car.type === 'heli' ? -steerInput : -steerInput * dirSign;
          car.mesh.rotation.y += inputYaw * rate * safeDt;
        }

        const activeGrip = braking ? car.driftGrip : car.grip;
        car.velYaw += shortestAngleDiff(car.mesh.rotation.y, car.velYaw) * Math.min(1, activeGrip * safeDt);

        if (car.type === 'heli') {
          const liftDelta = (throttle > 0.25 ? 1 : (braking ? -1 : 0)) * 14 * safeDt;
          car.altitude = Math.max(groundY, Math.min(95, car.altitude + liftDelta));
        } else if (car.type === 'plane') {
          const climb = car.speed > 26 ? (throttle > 0.25 ? 12 : (braking ? -10 : 0)) : -16;
          car.altitude = Math.max(groundY, Math.min(115, car.altitude + climb * safeDt));
        } else {
          car.altitude = groundY;
        }
      } else {
        car.speed *= Math.pow(0.18, safeDt);
        car.steerAngle *= Math.pow(0.05, safeDt);
        car.altitude = Math.max(groundY, car.altitude - 18 * safeDt);
        car.velYaw += shortestAngleDiff(car.mesh.rotation.y, car.velYaw) * Math.min(1, 6 * safeDt);
      }

      const prevX = car.mesh.position.x, prevZ = car.mesh.position.z;
      car.mesh.position.x += Math.sin(car.velYaw) * car.speed * safeDt;
      car.mesh.position.z += Math.cos(car.velYaw) * car.speed * safeDt;
      car.mesh.position.y += (car.altitude - car.mesh.position.y) * Math.min(1, safeDt * 6);

      const airborne = (car.type === 'heli' || car.type === 'plane') && car.mesh.position.y > groundY + 4.5;
      if (!airborne && typeof collisionResolver === 'function') {
        const hit = collisionResolver(car.mesh.position, car.radius || 2.0);
        if (hit) {
          const moved = Math.hypot(car.mesh.position.x - prevX, car.mesh.position.z - prevZ);
          const impactMag = Math.min(1, Math.abs(prevSpeed) / 22);
          if (impactMag > 0.22) { car.lastImpact = Math.max(car.lastImpact, impactMag); lastImpact = Math.max(lastImpact, impactMag); }
          if (moved < 0.08 || Math.abs(car.speed) > 3) { car.speed *= -0.25; car.velYaw = car.mesh.rotation.y; }
        }
      }

      const accelRate = (car.speed - prevSpeed) / Math.max(0.001, safeDt);
      const slipAngle = shortestAngleDiff(car.mesh.rotation.y, car.velYaw);
      const rollGain = car.type === 'bike' ? 1.35 : (car.type === 'heli' ? 0.75 : 0.42);
      const targetPitch = airborne ? (throttle > 0.25 ? -0.14 : 0.04) : Math.max(-0.08, Math.min(0.07, -accelRate * 0.0045 - (braking ? 0.04 : 0)));
      const targetRoll = Math.max(-0.34, Math.min(0.34, slipAngle * rollGain + steerInput * Math.min(1, Math.abs(car.speed) / 24) * (car.type === 'bike' ? 0.2 : 0.045)));

      car.pitch += (targetPitch - car.pitch) * Math.min(1, safeDt * 10);
      car.roll += (targetRoll - car.roll) * Math.min(1, safeDt * 10);
      if (car.bodyPivot) { car.bodyPivot.rotation.x = car.pitch; car.bodyPivot.rotation.z = car.roll; }

      for (const pivot of car.frontPivots || []) pivot.rotation.y = car.steerAngle;
      car.wheelSpin += (car.speed * safeDt) / (car.wheelRadius || 0.42);
      for (const wheel of car.spinWheels || []) wheel.rotation.x = car.wheelSpin;

      if (car.taillightMat) {
        if (isDriven && throttle < -0.05 && car.speed < 0.5) car.taillightMat.color.setHex(0xf8fafc);
        else if (braking || (isDriven && throttle < -0.1 && car.speed > 1.5)) car.taillightMat.color.setHex(0xff002b);
        else car.taillightMat.color.setHex(0xff1e42);
      }
    }

    resolveCarCollisions();
    if (typeof collisionResolver === 'function') {
      for (const car of cars) {
        const gY = car.type === 'boat' ? 0 : getSurfaceY(car.mesh.position.x, car.mesh.position.z);
        const airborne = (car.type === 'heli' || car.type === 'plane') && car.mesh.position.y > gY + 4.5;
        if (!airborne) collisionResolver(car.mesh.position, car.radius || 2.0);
      }
    }
  }

  return { init, update, setNightFactor, getExitPosition, list: cars, get lastImpact() { return lastImpact; } };
})();
