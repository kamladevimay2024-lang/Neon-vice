// player.js - Full replacement for Neon Vice Round 11
// Adds: Hip-pivoted animated legs & arms via window.NeonVicePlayer.updateAnim(player, dt, speedRatio, isAirborne)

window.NeonVicePlayer = (function () {
  function init(scene, THREE) {
    const group = new THREE.Group();

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xe0ac69, roughness: 0.6 });
    const jacketMat = new THREE.MeshStandardMaterial({
      color: 0xff2a85,
      emissive: 0x550022,
      emissiveIntensity: 0.35,
      roughness: 0.5
    });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e2736, roughness: 0.8 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x00f5d4, roughness: 0.4 });
    const visorMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });

    const leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(-0.15, 0.74, 0);
    const lLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.68, 0.24), pantsMat);
    lLeg.position.y = -0.34;
    leftLegPivot.add(lLeg);
    const lShoe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.34), shoeMat);
    lShoe.position.set(0, -0.68, 0.05);
    leftLegPivot.add(lShoe);
    group.add(leftLegPivot);

    const rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(0.15, 0.74, 0);
    const rLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.68, 0.24), pantsMat);
    rLeg.position.y = -0.34;
    rightLegPivot.add(rLeg);
    const rShoe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.34), shoeMat);
    rShoe.position.set(0, -0.68, 0.05);
    rightLegPivot.add(rShoe);
    group.add(rightLegPivot);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.68, 0.34), jacketMat);
    torso.position.y = 1.08;
    group.add(torso);

    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.42, 1.36, 0);
    const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 0.18), jacketMat);
    lArm.position.y = -0.26;
    leftArmPivot.add(lArm);
    group.add(leftArmPivot);

    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.42, 1.36, 0);
    const rArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 0.18), jacketMat);
    rArm.position.y = -0.26;
    rightArmPivot.add(rArm);
    group.add(rightArmPivot);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), skinMat);
    head.position.y = 1.62;
    group.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.08), visorMat);
    visor.position.set(0, 1.64, 0.19);
    group.add(visor);

    group.userData.rig = {
      leftLegPivot,
      rightLegPivot,
      leftArmPivot,
      rightArmPivot,
      phase: 0
    };

    group.position.set(0, 0, 0);
    scene.add(group);
    window.__NVPLAYER_LOADED__ = true;
    return group;
  }

  function updateAnim(player, dt, speedRatio, isAirborne) {
    const rig = player && player.userData && player.userData.rig;
    if (!rig) return;

    if (isAirborne) {
      rig.leftLegPivot.rotation.x = 0.45;
      rig.rightLegPivot.rotation.x = -0.35;
      rig.leftArmPivot.rotation.x = -0.5;
      rig.rightArmPivot.rotation.x = 0.5;
      return;
    }

    if (speedRatio > 0.08) {
      rig.phase += dt * (7 + speedRatio * 9);
      const swing = Math.sin(rig.phase) * (0.45 + speedRatio * 0.45);
      rig.leftLegPivot.rotation.x = swing;
      rig.rightLegPivot.rotation.x = -swing;
      rig.leftArmPivot.rotation.x = -swing * 0.7;
      rig.rightArmPivot.rotation.x = swing * 0.7;
    } else {
      rig.leftLegPivot.rotation.x *= 0.8;
      rig.rightLegPivot.rotation.x *= 0.8;
      rig.leftArmPivot.rotation.x *= 0.8;
      rig.rightArmPivot.rotation.x *= 0.8;
    }
  }

  return { init, updateAnim };
})();
