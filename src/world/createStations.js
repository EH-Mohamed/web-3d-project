import * as THREE from 'three';

function createLabelSprite(text, accentHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = 'rgba(7, 22, 17, 0.86)';
  ctx.beginPath();
  ctx.roundRect(16, 16, 480, 128, 28);
  ctx.fill();

  ctx.lineWidth = 6;
  ctx.strokeStyle = accentHex;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px Cairo, Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 82);

  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(3.4, 1.05, 1);
  return sprite;
}

/**
 * Creates the 3 interactive learning stations (Python, JavaScript, HTML) in the forest.
 */
export function createStations(scene, positions) {
  const configs = [
    { id: 'python', label: 'Python', color: 0x10b981, hex: '#10b981', pos: positions[0] },
    { id: 'javascript', label: 'JavaScript', color: 0xf59e0b, hex: '#f59e0b', pos: positions[1] },
    { id: 'html', label: 'HTML', color: 0xf97316, hex: '#f97316', pos: positions[2] },
  ];

  const stations = [];

  for (const cfg of configs) {
    const group = new THREE.Group();
    group.position.set(cfg.pos.x, 0, cfg.pos.z);

    // Stone pedestal
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 1.75, 0.65, 8),
      new THREE.MeshStandardMaterial({ color: 0x263832, roughness: 0.8 })
    );
    pedestal.position.y = 0.32;
    pedestal.receiveShadow = true;
    pedestal.castShadow = true;
    pedestal.userData.stationId = cfg.id;
    group.add(pedestal);

    // Glowing ring on ground
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.9, 2.2, 32),
      new THREE.MeshBasicMaterial({
        color: cfg.color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    group.add(ring);

    // Floating crystal
    const crystalMat = new THREE.MeshStandardMaterial({
      color: cfg.color,
      emissive: cfg.color,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.2,
    });
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), crystalMat);
    crystal.position.y = 1.95;
    crystal.castShadow = true;
    crystal.userData.stationId = cfg.id;
    group.add(crystal);

    // Orbiting halo ring
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.055, 10, 32),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: cfg.color,
        emissiveIntensity: 0.7,
      })
    );
    halo.position.y = 1.95;
    halo.rotation.x = Math.PI * 0.32;
    group.add(halo);

    // Point light
    const light = new THREE.PointLight(cfg.color, 2.4, 9);
    light.position.y = 2.2;
    group.add(light);

    // 3D floating sign
    const label = createLabelSprite(cfg.label, cfg.hex);
    label.position.y = 3.55;
    label.userData.stationId = cfg.id;
    group.add(label);

    scene.add(group);
    stations.push({
      id: cfg.id,
      group,
      crystal,
      halo,
      ring,
      light,
      completed: false,
      position: new THREE.Vector3(cfg.pos.x, 0, cfg.pos.z),
    });
  }

  function update(elapsed) {
    for (let i = 0; i < stations.length; i++) {
      const st = stations[i];
      const bob = Math.sin(elapsed * 2 + i * 1.4) * 0.16;
      st.crystal.position.y = 1.95 + bob;
      st.crystal.rotation.y = elapsed * (st.completed ? 1.8 : 0.9);
      st.halo.position.y = 1.95 + bob;
      st.halo.rotation.z = elapsed * 0.7;
      st.ring.material.opacity = st.completed ? 0.9 : 0.4 + Math.sin(elapsed * 3 + i) * 0.15;
    }
  }

  function markCompleted(id) {
    const st = stations.find((s) => s.id === id);
    if (!st) return;
    st.completed = true;
    st.crystal.material.emissiveIntensity = 1.1;
    st.light.intensity = 3.8;
  }

  return { stations, update, markCompleted };
}
