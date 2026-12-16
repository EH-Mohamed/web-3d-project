import * as THREE from 'three';
import './style.css';
import { UI_TEXT, LESSONS } from './data/lessons.js';
import { createForest } from './world/createForest.js';
import { createCharacter } from './world/createCharacter.js';
import { createStations } from './world/createStations.js';

// State
let currentLang = 'ar';
let activeStationId = null;
let nearbyStationId = null;
const completedStations = new Set();

// DOM elements
const canvas = document.getElementById('scene-canvas');
const hudTitle = document.getElementById('hud-title');
const hudSubtitle = document.getElementById('hud-subtitle');
const progressLabel = document.getElementById('progress-label');
const progressCount = document.getElementById('progress-count');
const langToggle = document.getElementById('lang-toggle');
const controlsHint = document.getElementById('controls-hint');
const proximityPrompt = document.getElementById('proximity-prompt');
const proximityText = document.getElementById('proximity-text');

const lessonModal = document.getElementById('lesson-modal');
const closeModalBtn = document.getElementById('close-modal');
const modalTag = document.getElementById('modal-tag');
const modalTitle = document.getElementById('modal-title');
const lessonDesc = document.getElementById('lesson-desc');
const conceptsGrid = document.getElementById('concepts-grid');
const playgroundLabel = document.getElementById('playground-label');
const runCodeBtn = document.getElementById('run-code-btn');
const codeEditor = document.getElementById('code-editor');
const codeOutput = document.getElementById('code-output');
const htmlPreview = document.getElementById('html-preview');
const quizHeading = document.getElementById('quiz-heading');
const quizQuestion = document.getElementById('quiz-question');
const quizOptions = document.getElementById('quiz-options');
const quizFeedback = document.getElementById('quiz-feedback');

// Three.js Setup
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 140);

const forest = createForest(scene);
const character = createCharacter(scene);
const { stations, update: updateStations, markCompleted } = createStations(
  scene,
  forest.stationPositions
);

// Add station pedestals as colliders
for (const st of stations) {
  forest.colliders.push({ x: st.position.x, z: st.position.z, radius: 1.85 });
}

// Camera orbit state
let camYaw = 0;
let camPitch = 0.48;
let camDistance = 9.5;
let isDragging = false;
let dragMoved = false;
let prevPointer = { x: 0, y: 0 };

// Movement state
const keys = new Set();
let walkTarget = null;
let pendingOpenStation = null;

// Raycaster for ground/station clicks
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();

function applyLanguage() {
  const ui = UI_TEXT[currentLang];
  document.documentElement.lang = ui.lang;
  document.documentElement.dir = ui.dir;
  hudTitle.textContent = ui.title;
  hudSubtitle.textContent = ui.subtitle;
  progressLabel.textContent = ui.progress;
  langToggle.textContent = ui.toggleBtn;
  controlsHint.innerHTML = ui.controls;
  playgroundLabel.textContent = ui.playgroundLabel;
  runCodeBtn.textContent = ui.runBtn;
  quizHeading.textContent = ui.quizHeading;

  if (nearbyStationId) {
    proximityText.textContent = ui.openPrompt(LESSONS[nearbyStationId][currentLang].name);
  }
  if (activeStationId) {
    renderLessonModal(activeStationId);
  }
}

function updateProgressHUD() {
  progressCount.textContent = `${completedStations.size} / 3`;
  for (const id of ['python', 'javascript', 'html']) {
    const pill = document.getElementById(`pill-${id}`);
    pill.classList.toggle('completed', completedStations.has(id));
  }
}

/**
 * Minimal safe Python subset evaluator for print(), variable assignment, and simple for-loops.
 */
function runSimplePython(code) {
  const env = {};
  const logs = [];
  const lines = code.split('\n');

  const evalExpr = (expr) => {
    const trimmed = expr.trim();
    if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
      return trimmed.slice(1, -1);
    }
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      return trimmed
        .slice(1, -1)
        .split(',')
        .map((item) => evalExpr(item))
        .filter((v) => v !== '');
    }
    if (trimmed in env) return env[trimmed];
    if (!Number.isNaN(Number(trimmed)) && trimmed !== '') return Number(trimmed);
    return trimmed;
  };

  const execStatement = (stmt) => {
    const line = stmt.trim();
    if (!line || line.startsWith('#')) return;

    const printMatch = line.match(/^print\((.*)\)$/);
    if (printMatch) {
      const args = printMatch[1].split(',').map((a) => evalExpr(a));
      logs.push(args.join(' '));
      return;
    }

    const assignMatch = line.match(/^([a-zA-Z_]\w*)\s*=\s*(.+)$/);
    if (assignMatch) {
      env[assignMatch[1]] = evalExpr(assignMatch[2]);
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const forMatch = raw.match(/^for\s+([a-zA-Z_]\w*)\s+in\s+(.+):$/);
    if (forMatch) {
      const varName = forMatch[1];
      const iterable = evalExpr(forMatch[2]);
      const body = [];
      while (i + 1 < lines.length && /^\s+/.test(lines[i + 1])) {
        i++;
        body.push(lines[i]);
      }
      if (Array.isArray(iterable)) {
        for (const item of iterable) {
          env[varName] = item;
          for (const b of body) execStatement(b);
        }
      }
      continue;
    }
    execStatement(raw);
  }

  return logs.length ? logs.join('\n') : '(No output)';
}

function runPlaygroundCode() {
  const code = codeEditor.value;
  if (activeStationId === 'html') {
    codeOutput.classList.add('hidden');
    htmlPreview.classList.remove('hidden');
    htmlPreview.srcdoc = code;
    return;
  }

  htmlPreview.classList.add('hidden');
  codeOutput.classList.remove('hidden');

  if (activeStationId === 'javascript') {
    const logs = [];
    const mockConsole = {
      log: (...args) => logs.push(args.map((a) => String(a)).join(' ')),
    };
    try {
      const fn = new Function('console', code);
      fn(mockConsole);
      codeOutput.textContent = logs.length ? logs.join('\n') : '(No console output)';
    } catch (err) {
      codeOutput.textContent = `Error: ${err.message}`;
    }
    return;
  }

  if (activeStationId === 'python') {
    codeOutput.textContent = runSimplePython(code);
  }
}

function renderLessonModal(stationId) {
  const lesson = LESSONS[stationId];
  const content = lesson[currentLang];
  const ui = UI_TEXT[currentLang];

  modalTag.textContent = lesson.tag;
  modalTag.style.borderColor = lesson.color;
  modalTitle.textContent = content.name;
  lessonDesc.textContent = content.desc;

  conceptsGrid.innerHTML = '';
  for (const c of content.concepts) {
    const card = document.createElement('div');
    card.className = 'concept-item';
    const heading = document.createElement('h4');
    heading.textContent = c.title;
    const body = document.createElement('p');
    body.textContent = c.body;
    card.append(heading, body);
    conceptsGrid.appendChild(card);
  }

  codeEditor.value = content.starterCode;
  runPlaygroundCode();

  quizQuestion.textContent = content.quizQuestion;
  quizOptions.innerHTML = '';
  quizFeedback.textContent = completedStations.has(stationId) ? ui.quizCorrect : '';

  content.options.forEach((optText, index) => {
    const btn = document.createElement('button');
    btn.className = 'quiz-option';
    btn.textContent = optText;
    if (completedStations.has(stationId) && index === content.answerIndex) {
      btn.classList.add('correct');
    }
    btn.addEventListener('click', () => {
      const allBtns = quizOptions.querySelectorAll('.quiz-option');
      allBtns.forEach((b) => b.classList.remove('correct', 'wrong'));
      if (index === content.answerIndex) {
        btn.classList.add('correct');
        quizFeedback.textContent = ui.quizCorrect;
        completedStations.add(stationId);
        markCompleted(stationId);
        updateProgressHUD();
      } else {
        btn.classList.add('wrong');
        quizFeedback.textContent = ui.quizWrong;
      }
    });
    quizOptions.appendChild(btn);
  });
}

function openStation(stationId) {
  activeStationId = stationId;
  walkTarget = null;
  pendingOpenStation = null;
  renderLessonModal(stationId);
  lessonModal.classList.remove('hidden');
}

function closeModal() {
  activeStationId = null;
  lessonModal.classList.add('hidden');
}

// Event Listeners
langToggle.addEventListener('click', () => {
  currentLang = currentLang === 'ar' ? 'en' : 'ar';
  applyLanguage();
});

closeModalBtn.addEventListener('click', closeModal);
lessonModal.addEventListener('click', (e) => {
  if (e.target === lessonModal) closeModal();
});
runCodeBtn.addEventListener('click', runPlaygroundCode);

proximityPrompt.addEventListener('click', () => {
  if (nearbyStationId) openStation(nearbyStationId);
});

for (const id of ['python', 'javascript', 'html']) {
  document.getElementById(`pill-${id}`).addEventListener('click', () => {
    const st = stations.find((s) => s.id === id);
    if (!st) return;
    const dist = character.root.position.distanceTo(st.position);
    if (dist <= 3.6) {
      openStation(id);
    } else {
      // Walk to a spot right in front of the station, then open it
      const dirToCenter = st.position.clone().negate().normalize();
      walkTarget = st.position.clone().addScaledVector(dirToCenter, 2.7);
      pendingOpenStation = id;
    }
  });
}

window.addEventListener('keydown', (e) => {
  if (activeStationId) {
    if (e.key === 'Escape') closeModal();
    return;
  }
  keys.add(e.key.toLowerCase());
  if ((e.key === 'e' || e.key === 'E') && nearbyStationId) {
    openStation(nearbyStationId);
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.key.toLowerCase());
});

canvas.addEventListener('pointerdown', (e) => {
  isDragging = true;
  dragMoved = false;
  prevPointer = { x: e.clientX, y: e.clientY };
});

window.addEventListener('pointermove', (e) => {
  if (!isDragging) return;
  const dx = e.clientX - prevPointer.x;
  const dy = e.clientY - prevPointer.y;
  if (Math.hypot(dx, dy) > 4) dragMoved = true;
  camYaw -= dx * 0.006;
  camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.005, 0.2, 1.15);
  prevPointer = { x: e.clientX, y: e.clientY };
});

window.addEventListener('pointerup', (e) => {
  if (!isDragging) return;
  isDragging = false;
  if (dragMoved || activeStationId) return;

  // Click-to-move or click station
  pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);

  const hits = raycaster.intersectObjects(scene.children, true);
  for (const hit of hits) {
    const stId = hit.object.userData?.stationId;
    if (stId) {
      const st = stations.find((s) => s.id === stId);
      const dist = character.root.position.distanceTo(st.position);
      if (dist <= 3.8) {
        openStation(stId);
      } else {
        const dirToCenter = st.position.clone().negate().normalize();
        walkTarget = st.position.clone().addScaledVector(dirToCenter, 2.7);
        pendingOpenStation = stId;
      }
      return;
    }
    if (hit.object.name === 'ground') {
      walkTarget = new THREE.Vector3(hit.point.x, 0, hit.point.z);
      pendingOpenStation = null;
      return;
    }
  }
});

canvas.addEventListener(
  'wheel',
  (e) => {
    camDistance = THREE.MathUtils.clamp(camDistance + e.deltaY * 0.008, 5, 18);
  },
  { passive: true }
);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Helper: resolve circle collisions
function resolveCollisions(pos) {
  const charRadius = 0.55;
  for (const col of forest.colliders) {
    const dx = pos.x - col.x;
    const dz = pos.z - col.z;
    const dist = Math.hypot(dx, dz);
    const minDist = col.radius + charRadius;
    if (dist < minDist && dist > 0.0001) {
      const push = (minDist - dist) / dist;
      pos.x += dx * push;
      pos.z += dz * push;
    }
  }
  const r = Math.hypot(pos.x, pos.z);
  if (r > 27) {
    pos.x *= 27 / r;
    pos.z *= 27 / r;
  }
}

// Main animation loop
const clock = new THREE.Clock();
applyLanguage();
updateProgressHUD();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  const moveDir = new THREE.Vector3();
  if (!activeStationId) {
    const forward = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
    const right = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw));

    if (keys.has('w') || keys.has('arrowup')) moveDir.add(forward);
    if (keys.has('s') || keys.has('arrowdown')) moveDir.sub(forward);
    if (keys.has('d') || keys.has('arrowright')) moveDir.add(right);
    if (keys.has('a') || keys.has('arrowleft')) moveDir.sub(right);

    if (moveDir.lengthSq() > 0) {
      walkTarget = null;
      pendingOpenStation = null;
    } else if (walkTarget) {
      const toTarget = walkTarget.clone().sub(character.root.position);
      toTarget.y = 0;
      if (toTarget.length() > 0.25) {
        moveDir.copy(toTarget.normalize());
      } else {
        walkTarget = null;
        if (pendingOpenStation) {
          openStation(pendingOpenStation);
        }
      }
    }
  }

  const isMoving = moveDir.lengthSq() > 0.001;
  if (isMoving) {
    moveDir.normalize();
    const speed = 5.8;
    character.root.position.addScaledVector(moveDir, speed * dt);
    resolveCollisions(character.root.position);

    const targetAngle = Math.atan2(moveDir.x, moveDir.z);
    let diff = targetAngle - character.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    character.root.rotation.y += diff * Math.min(1, dt * 12);
  }

  character.updateAnimation(dt, elapsed, isMoving);
  forest.update(elapsed);
  updateStations(elapsed);

  // Proximity check
  let closestId = null;
  let closestDist = Infinity;
  for (const st of stations) {
    const dist = character.root.position.distanceTo(st.position);
    if (dist < 3.6 && dist < closestDist) {
      closestDist = dist;
      closestId = st.id;
    }
  }
  nearbyStationId = closestId;
  if (nearbyStationId && !activeStationId) {
    proximityText.textContent = UI_TEXT[currentLang].openPrompt(
      LESSONS[nearbyStationId][currentLang].name
    );
    proximityPrompt.classList.remove('hidden');
  } else {
    proximityPrompt.classList.add('hidden');
  }

  // Smooth third-person camera
  const targetLookAt = new THREE.Vector3(
    character.root.position.x,
    1.55,
    character.root.position.z
  );
  const desiredCamPos = new THREE.Vector3(
    targetLookAt.x + Math.sin(camYaw) * Math.cos(camPitch) * camDistance,
    targetLookAt.y + Math.sin(camPitch) * camDistance,
    targetLookAt.z + Math.cos(camYaw) * Math.cos(camPitch) * camDistance
  );
  camera.position.lerp(desiredCamPos, Math.min(1, dt * 8));
  camera.lookAt(targetLookAt);

  renderer.render(scene, camera);
}

animate();
