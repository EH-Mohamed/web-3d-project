import * as THREE from 'three';

/**
 * Creates the 3D forest environment, lighting, terrain, trees, rocks, and fireflies.
 * Returns colliders and an update(elapsed) animation callback.
 */
export function createForest(scene) {
  const colliders = [];

  // Atmosphere & Fog
  scene.background = new THREE.Color(0x0b1f1a);
  scene.fog = new THREE.FogExp2(0x0b1f1a, 0.017);

  // Lighting
  const hemiLight = new THREE.HemisphereLight(0x88f5c8, 0x162b1f, 0.95);
  hemiLight.position.set(0, 30, 0);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff1c9, 1.85);
  sunLight.position.set(22, 34, 18);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 90;
  const d = 34;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  // Forest ground
  const groundGeo = new THREE.CircleGeometry(65, 64);
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x1a3a2a,
    roughness: 0.95,
    metalness: 0.05,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.name = 'ground';
  scene.add(ground);

  // Central clearing ring
  const clearingGeo = new THREE.CircleGeometry(6.5, 40);
  const clearingMat = new THREE.MeshStandardMaterial({
    color: 0x254d38,
    roughness: 0.92,
  });
  const clearing = new THREE.Mesh(clearingGeo, clearingMat);
  clearing.rotation.x = -Math.PI / 2;
  clearing.position.y = 0.01;
  clearing.receiveShadow = true;
  clearing.name = 'ground';
  scene.add(clearing);

  // Decorative stone paths leading toward the 3 stations
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x4b5e57,
    roughness: 0.85,
  });
  const stationAngles = [
    Math.PI * 0.75, // Python
    Math.PI * 0.12, // JavaScript
    -Math.PI * 0.52, // HTML
  ];
  for (const angle of stationAngles) {
    for (let step = 2.6; step <= 12.2; step += 1.45) {
      const jitter = (Math.sin(step * 4.3 + angle) * 0.25);
      const x = Math.cos(angle) * step + jitter;
      const z = Math.sin(angle) * step - jitter;
      const stone = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.48, 0.08, 7),
        stoneMat
      );
      stone.position.set(x, 0.03, z);
      stone.rotation.y = step;
      stone.receiveShadow = true;
      stone.name = 'ground';
      scene.add(stone);
    }
  }

  // Reusable materials for trees and rocks
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: 0.9 });
  const pineMats = [
    new THREE.MeshStandardMaterial({ color: 0x165b3c, roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: 0x1e6f49, roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: 0x134e34, roughness: 0.85 }),
  ];
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x3b4944, roughness: 0.9 });

  const animatedTrees = [];

  function addTree(x, z, scale = 1) {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * scale, 0.36 * scale, 2.1 * scale, 7), trunkMat);
    trunk.position.y = 1.05 * scale;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    const leafMat = pineMats[Math.floor(Math.abs(Math.sin(x * 12.9898 + z * 78.233)) * pineMats.length) % pineMats.length];
    const layers = [
      { r: 1.55 * scale, h: 2.3 * scale, y: 2.6 * scale },
      { r: 1.2 * scale, h: 2.0 * scale, y: 3.9 * scale },
      { r: 0.82 * scale, h: 1.6 * scale, y: 5.0 * scale },
    ];
    for (const l of layers) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(l.r, l.h, 7), leafMat);
      cone.position.y = l.y;
      cone.castShadow = true;
      cone.receiveShadow = true;
      tree.add(cone);
    }

    tree.position.set(x, 0, z);
    tree.userData.phase = x * 0.37 + z * 0.51;
    scene.add(tree);
    animatedTrees.push(tree);
    colliders.push({ x, z, radius: 0.75 * scale });
  }

  // Place outer forest ring & scattered mid-forest trees avoiding clearing and station plazas
  const stationPositions = [
    { x: Math.cos(stationAngles[0]) * 14, z: Math.sin(stationAngles[0]) * 14 },
    { x: Math.cos(stationAngles[1]) * 14, z: Math.sin(stationAngles[1]) * 14 },
    { x: Math.cos(stationAngles[2]) * 14, z: Math.sin(stationAngles[2]) * 14 },
  ];

  function isClearArea(x, z) {
    if (Math.hypot(x, z) < 7.2) return false;
    for (const st of stationPositions) {
      if (Math.hypot(x - st.x, z - st.z) < 4.5) return false;
    }
    return true;
  }

  // Deterministic pseudo-random placement so layout is balanced every load
  for (let i = 0; i < 95; i++) {
    const angle = i * 2.39996; // Golden angle
    const radius = 8.5 + Math.sqrt(i / 95) * 32;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (!isClearArea(x, z)) continue;
    const scale = 0.85 + ((i * 17) % 10) * 0.06;
    addTree(x, z, scale);
  }

  // Rocks & bushes for visual richness
  for (let i = 0; i < 28; i++) {
    const angle = i * 1.93 + 0.4;
    const radius = 6.8 + ((i * 7) % 24);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (!isClearArea(x, z)) continue;

    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.45 + (i % 3) * 0.18, 0),
      rockMat
    );
    rock.position.set(x, 0.25, z);
    rock.rotation.set(i, i * 0.5, 0);
    rock.scale.y = 0.7;
    rock.castShadow = true;
    rock.receiveShadow = true;
    scene.add(rock);
    colliders.push({ x, z, radius: 0.65 });
  }

  // Glowing fireflies particle system
  const fireflyCount = 90;
  const fireflyGeo = new THREE.BufferGeometry();
  const fireflyPositions = new Float32Array(fireflyCount * 3);
  const fireflySeeds = new Float32Array(fireflyCount);

  for (let i = 0; i < fireflyCount; i++) {
    const a = i * 2.4;
    const r = 3 + ((i * 13) % 24);
    fireflyPositions[i * 3] = Math.cos(a) * r;
    fireflyPositions[i * 3 + 1] = 0.8 + ((i * 7) % 30) * 0.12;
    fireflyPositions[i * 3 + 2] = Math.sin(a) * r;
    fireflySeeds[i] = i * 0.73;
  }

  fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPositions, 3));
  const fireflyMat = new THREE.PointsMaterial({
    color: 0xa7f3d0,
    size: 0.18,
    transparent: true,
    opacity: 0.85,
  });
  const fireflies = new THREE.Points(fireflyGeo, fireflyMat);
  scene.add(fireflies);

  function update(elapsed) {
    for (const tree of animatedTrees) {
      tree.rotation.z = Math.sin(elapsed * 0.9 + tree.userData.phase) * 0.018;
    }

    const posAttr = fireflyGeo.getAttribute('position');
    for (let i = 0; i < fireflyCount; i++) {
      const seed = fireflySeeds[i];
      posAttr.array[i * 3 + 1] += Math.sin(elapsed * 1.6 + seed) * 0.004;
    }
    posAttr.needsUpdate = true;
  }

  return { ground, colliders, stationPositions, update };
}
