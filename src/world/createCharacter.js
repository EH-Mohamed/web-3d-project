import * as THREE from 'three';

/**
 * Creates a stylized 3D explorer character with articulated limbs for walking & idle animations.
 */
export function createCharacter(scene) {
  const root = new THREE.Group();

  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.65 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4c7a1, roughness: 0.7 });
  const packMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.75 });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.78, 0.42), jacketMat);
  torso.position.y = 1.15;
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Explorer backpack
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.56, 0.26), packMat);
  backpack.position.set(0, 1.18, -0.3);
  backpack.castShadow = true;
  bodyGroup.add(backpack);

  // Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.48), skinMat);
  head.position.y = 1.84;
  head.castShadow = true;
  bodyGroup.add(head);

  // Tech explorer cap & visor
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.18, 0.52), jacketMat);
  cap.position.set(0, 2.06, 0);
  cap.castShadow = true;
  bodyGroup.add(cap);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.08), visorMat);
  visor.position.set(0, 1.88, 0.24);
  bodyGroup.add(visor);

  // Arms (pivoted at shoulders)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.46, 1.46, 0);
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.62, 0.22), jacketMat);
  leftArm.position.y = -0.26;
  leftArm.castShadow = true;
  leftArmPivot.add(leftArm);
  bodyGroup.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.46, 1.46, 0);
  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.62, 0.22), jacketMat);
  rightArm.position.y = -0.26;
  rightArm.castShadow = true;
  rightArmPivot.add(rightArm);
  bodyGroup.add(rightArmPivot);

  // Legs (pivoted at hips)
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.18, 0.76, 0);
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.26), pantsMat);
  leftLeg.position.y = -0.36;
  leftLeg.castShadow = true;
  leftLegPivot.add(leftLeg);
  bodyGroup.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.18, 0.76, 0);
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.26), pantsMat);
  rightLeg.position.y = -0.36;
  rightLeg.castShadow = true;
  rightLegPivot.add(rightLeg);
  bodyGroup.add(rightLegPivot);

  scene.add(root);

  let walkPhase = 0;

  function updateAnimation(dt, elapsed, isMoving) {
    if (isMoving) {
      walkPhase += dt * 11;
      const swing = Math.sin(walkPhase) * 0.65;
      leftLegPivot.rotation.x = swing;
      rightLegPivot.rotation.x = -swing;
      leftArmPivot.rotation.x = -swing * 0.8;
      rightArmPivot.rotation.x = swing * 0.8;
      bodyGroup.position.y = Math.abs(Math.cos(walkPhase)) * 0.08;
    } else {
      leftLegPivot.rotation.x *= 0.82;
      rightLegPivot.rotation.x *= 0.82;
      leftArmPivot.rotation.x *= 0.82;
      rightArmPivot.rotation.x *= 0.82;
      bodyGroup.position.y = Math.sin(elapsed * 2.2) * 0.03;
    }
  }

  return { root, updateAnimation };
}
