// player.js - Full replacement for Neon Vice Round 3
// Exposes: window.NeonVicePlayer.init(scene, THREE)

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

    // Legs
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.24), pantsMat);
      leg.position.set(side * 0.15, 0.36, 0);
      group.add(leg);

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.34), shoeMat);
      shoe.position.set(side * 0.15, 0.06, 0.05);
      group.add(shoe);
    }

    // Torso / neon jacket
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.68, 0.34), jacketMat);
    torso.position.y = 1.04;
    group.add(torso);

    // Arms
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.58, 0.18), jacketMat);
      arm.position.set(side * 0.42, 1.04, 0);
      group.add(arm);
    }

    // Head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), skinMat);
    head.position.y = 1.58;
    group.add(head);

    // Glowing visor/sunglasses on FRONT (+Z) so facing direction is clear
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.08), visorMat);
    visor.position.set(0, 1.6, 0.19);
    group.add(visor);

    group.position.set(0, 0, 0);
    scene.add(group);

    window.__NVPLAYER_LOADED__ = true;
    return group;
  }

  return { init };
})();
