import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

// --- CONFIGURAZIONE ARCHITETTONICA DELLA GALLERIA ---
const CONFIG = {
  hallWidth: 8.4,
  hallHeight: 4.5,
  eyeHeight: 1.65,
  playerRadius: 0.48,
  moveSpeed: 3.6,
  paintingSpacingZ: 4.6,
  roomPaddingStart: 3.6,
  roomPaddingEnd: 3.6,
  archThickness: 0.42,
  archOpeningWidth: 3.8,
  archOpeningHeight: 3.55,
  paintingCenterY: 1.85,
  defaultPaintingWidth: 2.1,
  defaultPaintingHeight: 1.55
};

// Palette sobrie da museo per i segnaposto automatici
const PLACEHOLDER_PALETTES = [
  { bg: '#2f4538', accent: '#c9a66b', soft: '#567562', motif: 'hills' },
  { bg: '#2c3e55', accent: '#d9b36c', soft: '#5a7696', motif: 'paradox' },
  { bg: '#3e3546', accent: '#d6c3a5', soft: '#6c5f78', motif: 'principia' },
  { bg: '#4a3531', accent: '#d1b08a', soft: '#7d5a53', motif: 'peace' },
  { bg: '#5a4626', accent: '#f0d28c', soft: '#8c6f3e', motif: 'medal' },
  { bg: '#263f4a', accent: '#8ecae6', soft: '#4a7080', motif: 'atom' }
];

// --- STATO APPLICAZIONE ---
const state = {
  opere: [],
  roomsMeta: [],
  archways: [],
  interactiveMeshes: [],
  minZ: -15,
  maxZ: 2.5,
  yaw: 0,
  pitch: 0,
  keys: Object.create(null),
  joyX: 0,
  joyY: 0,
  isModalOpen: false,
  isHelpOpen: false,
  isTouchDevice: ('ontouchstart' in window) || (navigator.maxTouchPoints > 0)
};

// Riferimenti DOM
const dom = {
  container: document.getElementById('canvas-container'),
  loadingScreen: document.getElementById('loading-screen'),
  loadingStatus: document.getElementById('loading-status'),
  hudRoom: document.getElementById('hud-room'),
  hudHint: document.getElementById('hud-hint'),
  btnHelp: document.getElementById('btn-help'),
  helpOverlay: document.getElementById('help-overlay'),
  btnStart: document.getElementById('btn-start'),
  joystickZone: document.getElementById('joystick-zone'),
  joystickBase: document.getElementById('joystick-base'),
  joystickStick: document.getElementById('joystick-stick'),
  modal: document.getElementById('artwork-modal'),
  btnCloseModal: document.getElementById('btn-close-modal'),
  modalYear: document.getElementById('modal-year'),
  modalRoom: document.getElementById('modal-room'),
  modalTitle: document.getElementById('modal-title'),
  modalImage: document.getElementById('modal-image'),
  modalText: document.getElementById('modal-text'),
  modalVideoSection: document.getElementById('modal-video-section'),
  modalVideoContainer: document.getElementById('modal-video-container')
};

// Variabili Three.js
let scene;
let camera;
let renderer;
let raycaster;
let clock;

// --- AVVIO ---
init();

async function init() {
  try {
    dom.loadingStatus.textContent = 'Caricamento dei contenuti della mostra…';
    const data = await loadContenuti();
    state.opere = Array.isArray(data.opere) ? data.opere : [];

    if (state.opere.length === 0) {
      throw new Error('Nessuna opera trovata nel file contenuti.json.');
    }

    dom.loadingStatus.textContent = 'Costruzione delle sale espositive…';
    setupThree();
    buildGallery(state.opere);
    setupControls();
    setupUI();

    if (state.isTouchDevice) {
      dom.joystickZone.classList.remove('hidden');
    }

    // Avvio loop di rendering
    clock = new THREE.Clock();
    animate();

    // Mostra la guida comandi alla prima apertura
    dom.loadingScreen.classList.add('hidden');
    openHelp();
  } catch (err) {
    console.error(err);
    dom.loadingStatus.textContent =
      'Errore nel caricamento della mostra: ' + err.message +
      ' (Verifica che il sito sia aperto via GitHub Pages o server locale e che contenuti.json sia valido).';
  }
}

async function loadContenuti() {
  const response = await fetch('contenuti.json', { cache: 'no-store' });
  if (!response.ok) {
    throw new Error('Impossibile leggere contenuti.json (stato ' + response.status + ')');
  }
  return response.json();
}

// --- SETUP THREE.JS ---
function setupThree() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xeceae4);
  scene.fog = new THREE.Fog(0xeceae4, 24, 65);

  const width = window.innerWidth;
  const height = window.innerHeight;

  camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 80);
  camera.rotation.order = 'YXZ';
  camera.position.set(0, CONFIG.eyeHeight, 1.8);

  renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance'
  });
  // Limita il pixel ratio su iPad/mobile per mantenere 60 fps fluidi
  const maxDpr = state.isTouchDevice ? 1.5 : 2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  dom.container.appendChild(renderer.domElement);
  raycaster = new THREE.Raycaster();

  // Illuminazione museale morbida e bilanciata (nessuna luce bruciata)
  const hemiLight = new THREE.HemisphereLight(0xfffdf8, 0xd9d2c5, 0.95);
  hemiLight.position.set(0, CONFIG.hallHeight, 0);
  scene.add(hemiLight);

  const ambientLight = new THREE.AmbientLight(0xffffff, 0.25);
  scene.add(ambientLight);

  const dirLight1 = new THREE.DirectionalLight(0xfffaf0, 0.35);
  dirLight1.position.set(4, 9, 6);
  scene.add(dirLight1);

  const dirLight2 = new THREE.DirectionalLight(0xf4f7ff, 0.2);
  dirLight2.position.set(-4, 7, -8);
  scene.add(dirLight2);

  window.addEventListener('resize', onWindowResize);
}

function onWindowResize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}

// --- COSTRUZIONE DINAMICA DELLA GALLERIA ---
function groupOpereByRoom(opere) {
  const groups = [];
  opere.forEach((opera, index) => {
    const roomName = (opera.sala && opera.sala.trim()) ? opera.sala.trim() : 'Galleria Principale';
    const lastGroup = groups[groups.length - 1];
    if (lastGroup && lastGroup.name === roomName) {
      lastGroup.items.push({ opera, index });
    } else {
      groups.push({ name: roomName, items: [{ opera, index }] });
    }
  });
  return groups;
}

function buildGallery(opere) {
  const rooms = groupOpereByRoom(opere);
  const hallW = CONFIG.hallWidth;
  const hallH = CONFIG.hallHeight;

  const startZ = 3.2;
  let currentZ = startZ;

  // Calcola layout di ciascuna sala e posizioni delle opere
  const paintingPlacements = [];

  rooms.forEach((room, roomIdx) => {
    const roomStartZ = currentZ;
    const pairsCount = Math.ceil(room.items.length / 2);
    const roomLength =
      CONFIG.roomPaddingStart +
      Math.max(1, pairsCount) * CONFIG.paintingSpacingZ +
      CONFIG.roomPaddingEnd -
      CONFIG.paintingSpacingZ * 0.4;

    const firstPaintingZ = roomStartZ - CONFIG.roomPaddingStart;

    room.items.forEach((entry, localIdx) => {
      const pairIndex = Math.floor(localIdx / 2);
      const isLeft = localIdx % 2 === 0;
      const zPos = firstPaintingZ - pairIndex * CONFIG.paintingSpacingZ;

      paintingPlacements.push({
        opera: entry.opera,
        index: entry.index,
        roomName: room.name,
        side: isLeft ? 'left' : 'right',
        z: zPos
      });
    });

    const roomEndZ = roomStartZ - roomLength;

    state.roomsMeta.push({
      name: room.name,
      startZ: roomStartZ,
      endZ: roomEndZ
    });

    // Se ci sono altre sale dopo questa, inserisci un arco divisorio
    if (roomIdx < rooms.length - 1) {
      state.archways.push({
        z: roomEndZ,
        nextRoomName: rooms[roomIdx + 1].name
      });
    }

    currentZ = roomEndZ;
  });

  const endZ = currentZ;
  const totalLength = startZ - endZ;
  const centerZ = (startZ + endZ) / 2;

  // Limiti di movimento del visitatore
  state.maxZ = startZ - CONFIG.playerRadius - 0.3;
  state.minZ = endZ + CONFIG.playerRadius + 0.3;

  // Posizione iniziale della camera rivolta verso l'interno della mostra
  camera.position.set(0, CONFIG.eyeHeight, startZ - 1.5);
  state.yaw = 0;
  state.pitch = 0;

  // Materiali architettura (texture procedurali su Canvas, zero SVG)
  const floorTex = createFloorTexture(hallW, totalLength);
  const floorMat = new THREE.MeshLambertMaterial({ map: floorTex });
  const wallMat = new THREE.MeshLambertMaterial({ color: 0xf4f2ec });
  const ceilingMat = new THREE.MeshLambertMaterial({ color: 0xfaf9f5 });
  const baseboardMat = new THREE.MeshLambertMaterial({ color: 0xd9d3c7 });
  const skylightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const benchWoodMat = new THREE.MeshLambertMaterial({ color: 0x8f7053 });
  const benchLegMat = new THREE.MeshLambertMaterial({ color: 0x3a3f46 });

  // Pavimento
  const floorGeo = new THREE.PlaneGeometry(hallW, totalLength);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, centerZ);
  scene.add(floor);

  // Soffitto
  const ceilingGeo = new THREE.PlaneGeometry(hallW, totalLength);
  const ceiling = new THREE.Mesh(ceilingGeo, ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, hallH, centerZ);
  scene.add(ceiling);

  // Lucernari diffusi sul soffitto
  const baySpacing = 6.2;
  const numBays = Math.max(1, Math.floor(totalLength / baySpacing));
  for (let i = 0; i < numBays; i++) {
    const zBay = startZ - (i + 0.5) * (totalLength / numBays);
    const skylight = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.2), skylightMat);
    skylight.rotation.x = Math.PI / 2;
    skylight.position.set(0, hallH - 0.015, zBay);
    scene.add(skylight);

    // Cornice sottile del lucernario
    const skyBorder = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.06, 2.4), baseboardMat);
    skyBorder.position.set(0, hallH - 0.01, zBay);
    scene.add(skyBorder);
  }

  // Parete sinistra e destra
  const sideWallGeo = new THREE.PlaneGeometry(totalLength, hallH);

  const leftWall = new THREE.Mesh(sideWallGeo, wallMat);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-hallW / 2, hallH / 2, centerZ);
  scene.add(leftWall);

  const rightWall = new THREE.Mesh(sideWallGeo, wallMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(hallW / 2, hallH / 2, centerZ);
  scene.add(rightWall);

  // Parete ingresso (alle spalle) e parete di fondo
  const endWallGeo = new THREE.PlaneGeometry(hallW, hallH);

  const backWall = new THREE.Mesh(endWallGeo, wallMat);
  backWall.position.set(0, hallH / 2, endZ);
  scene.add(backWall);

  const entranceWall = new THREE.Mesh(endWallGeo, wallMat);
  entranceWall.rotation.y = Math.PI;
  entranceWall.position.set(0, hallH / 2, startZ);
  scene.add(entranceWall);

  // Battiscopa per realismo sobrio
  const sideBaseGeo = new THREE.BoxGeometry(0.06, 0.14, totalLength);
  const leftBase = new THREE.Mesh(sideBaseGeo, baseboardMat);
  leftBase.position.set(-hallW / 2 + 0.03, 0.07, centerZ);
  scene.add(leftBase);

  const rightBase = new THREE.Mesh(sideBaseGeo, baseboardMat);
  rightBase.position.set(hallW / 2 - 0.03, 0.07, centerZ);
  scene.add(rightBase);

  const endBaseGeo = new THREE.BoxGeometry(hallW, 0.14, 0.06);
  const backBase = new THREE.Mesh(endBaseGeo, baseboardMat);
  backBase.position.set(0, 0.07, endZ + 0.03);
  scene.add(backBase);

  const frontBase = new THREE.Mesh(endBaseGeo, baseboardMat);
  frontBase.position.set(0, 0.07, startZ - 0.03);
  scene.add(frontBase);

  // Pannello titolo introduttivo sulla parete di fondo
  buildEndWallBanner(endZ);

  // Archi divisori tra sale diverse (se presenti in contenuti.json)
  state.archways.forEach((arch) => {
    buildArchway(arch.z, arch.nextRoomName, wallMat, baseboardMat);
  });

  // Panche da museo discrete al centro delle sale più lunghe
  state.roomsMeta.forEach((room) => {
    const len = room.startZ - room.endZ;
    if (len >= 9) {
      const benchZ = (room.startZ + room.endZ) / 2;
      buildBench(benchZ, benchWoodMat, benchLegMat);
    }
  });

  // Posizionamento dei quadri
  const textureLoader = new THREE.TextureLoader();
  paintingPlacements.forEach((placement) => {
    buildArtwork(placement, textureLoader);
  });

  updateCurrentRoomHUD();
}

function buildEndWallBanner(endZ) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f4f2ec';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#c8bfb0';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

  ctx.fillStyle = '#2d3a4b';
  ctx.textAlign = 'center';
  ctx.font = 'italic 30px Georgia, serif';
  ctx.fillText('«Tre passioni, semplici ma irresistibilmente forti,', canvas.width / 2, 130);
  ctx.fillText('hanno governato la mia vita: il desiderio d’amore,', canvas.width / 2, 175);
  ctx.fillText('la ricerca della conoscenza e una pena insopportabile', canvas.width / 2, 220);
  ctx.fillText('per le sofferenze dell’umanità.»', canvas.width / 2, 265);

  ctx.fillStyle = '#7a6855';
  ctx.font = 'bold 22px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('— BERTRAND RUSSELL, AUTOBIOGRAFIA', canvas.width / 2, 315);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 1.55),
    new THREE.MeshBasicMaterial({ map: tex })
  );
  banner.position.set(0, 2.15, endZ + 0.04);
  scene.add(banner);
}

function buildArchway(zPos, roomLabel, wallMat, trimMat) {
  const hallW = CONFIG.hallWidth;
  const hallH = CONFIG.hallHeight;
  const thick = CONFIG.archThickness;
  const openW = CONFIG.archOpeningWidth;
  const openH = CONFIG.archOpeningHeight;
  const pillarW = (hallW - openW) / 2;
  const lintelH = hallH - openH;

  // Pilastro sinistro
  const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(pillarW, hallH, thick), wallMat);
  leftPillar.position.set(-hallW / 2 + pillarW / 2, hallH / 2, zPos);
  scene.add(leftPillar);

  // Pilastro destro
  const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(pillarW, hallH, thick), wallMat);
  rightPillar.position.set(hallW / 2 - pillarW / 2, hallH / 2, zPos);
  scene.add(rightPillar);

  // Architrave superiore
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(openW, lintelH, thick), wallMat);
  lintel.position.set(0, openH + lintelH / 2, zPos);
  scene.add(lintel);

  // Cornice chiara dell'arco
  const trimTop = new THREE.Mesh(new THREE.BoxGeometry(openW + 0.12, 0.08, thick + 0.04), trimMat);
  trimTop.position.set(0, openH, zPos);
  scene.add(trimTop);

  // Insegna con il nome della sala successiva
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 768;
  signCanvas.height = 140;
  const ctx = signCanvas.getContext('2d');

  ctx.fillStyle = '#2d3a4b';
  ctx.fillRect(0, 0, signCanvas.width, signCanvas.height);
  ctx.strokeStyle = '#c9a66b';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, signCanvas.width - 20, signCanvas.height - 20);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 38px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(roomLabel, signCanvas.width / 2, signCanvas.height / 2);

  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 0.48),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  signMesh.position.set(0, openH + lintelH / 2, zPos + thick / 2 + 0.02);
  scene.add(signMesh);
}

function buildBench(zPos, woodMat, legMat) {
  const group = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 2.2), woodMat);
  seat.position.y = 0.46;
  group.add(seat);

  const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 0.08), legMat);
  leg1.position.set(0, 0.22, 0.82);
  group.add(leg1);

  const leg2 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 0.08), legMat);
  leg2.position.set(0, 0.22, -0.82);
  group.add(leg2);

  group.position.set(0, 0, zPos);
  scene.add(group);
}

// --- CREAZIONE QUADRI E SEGNAPOSTO ---
function buildArtwork(placement, textureLoader) {
  const { opera, index, side, z } = placement;
  const group = new THREE.Group();

  const isLeft = side === 'left';
  const xPos = isLeft ? -CONFIG.hallWidth / 2 + 0.06 : CONFIG.hallWidth / 2 - 0.06;
  group.position.set(xPos, CONFIG.paintingCenterY, z);
  group.rotation.y = isLeft ? Math.PI / 2 : -Math.PI / 2;

  // Genera sempre un segnaposto artistico su Canvas (funziona subito e fa da fallback)
  const placeholderCanvas = createPlaceholderCanvas(opera, index);
  const placeholderDataUrl = placeholderCanvas.toDataURL('image/png');
  opera._resolvedImage = placeholderDataUrl;

  const placeholderTex = new THREE.CanvasTexture(placeholderCanvas);
  placeholderTex.colorSpace = THREE.SRGBColorSpace;

  const w = CONFIG.defaultPaintingWidth;
  const h = CONFIG.defaultPaintingHeight;
  const matBorder = 0.09;
  const frameBorder = 0.08;

  // Cornice scura elegante
  const frameMat = new THREE.MeshLambertMaterial({ color: 0x352c26 });
  const frameMesh = new THREE.Mesh(
    new THREE.BoxGeometry(w + (matBorder + frameBorder) * 2, h + (matBorder + frameBorder) * 2, 0.07),
    frameMat
  );
  frameMesh.position.z = 0.01;
  frameMesh.userData.operaIndex = index;
  group.add(frameMesh);

  // Passe-partout chiaro
  const matBoardMat = new THREE.MeshLambertMaterial({ color: 0xfbfaf6 });
  const matBoardMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w + matBorder * 2, h + matBorder * 2),
    matBoardMat
  );
  matBoardMesh.position.z = 0.048;
  matBoardMesh.userData.operaIndex = index;
  group.add(matBoardMesh);

  // Tela dell'opera (MeshBasicMaterial = colori 100% fedeli e mai bruciati)
  const artMaterial = new THREE.MeshBasicMaterial({ map: placeholderTex });
  const artMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), artMaterial);
  artMesh.position.z = 0.054;
  artMesh.userData.operaIndex = index;
  group.add(artMesh);

  // Targhetta museale sotto il quadro
  const plaqueTex = createPlaqueTexture(opera.anno || '', opera.titolo || 'Senza titolo');
  const plaqueMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.28),
    new THREE.MeshBasicMaterial({ map: plaqueTex })
  );
  plaqueMesh.position.set(0, -(h / 2 + matBorder + frameBorder + 0.24), 0.02);
  plaqueMesh.userData.operaIndex = index;
  group.add(plaqueMesh);

  // Registra come elementi cliccabili
  state.interactiveMeshes.push(frameMesh, matBoardMesh, artMesh, plaqueMesh);
  scene.add(group);

  // Se contenuti.json indica un file immagine reale, caricalo e adatta la cornice alle proporzioni
  const imgPath = resolveImagePath(opera.immagine);
  if (imgPath) {
    textureLoader.load(
      imgPath,
      (loadedTex) => {
        loadedTex.colorSpace = THREE.SRGBColorSpace;
        loadedTex.generateMipmaps = true;
        loadedTex.minFilter = THREE.LinearMipmapLinearFilter;

        artMaterial.map = loadedTex;
        artMaterial.needsUpdate = true;
        opera._resolvedImage = imgPath;

        // Adatta dimensioni cornice alle proporzioni reali dell'immagine
        if (loadedTex.image && loadedTex.image.width && loadedTex.image.height) {
          const aspect = loadedTex.image.width / loadedTex.image.height;
          let newW = CONFIG.defaultPaintingWidth;
          let newH = newW / aspect;

          if (newH > 1.85) {
            newH = 1.85;
            newW = newH * aspect;
          }
          if (newW > 2.45) {
            newW = 2.45;
            newH = newW / aspect;
          }

          artMesh.geometry.dispose();
          artMesh.geometry = new THREE.PlaneGeometry(newW, newH);

          matBoardMesh.geometry.dispose();
          matBoardMesh.geometry = new THREE.PlaneGeometry(newW + matBorder * 2, newH + matBorder * 2);

          frameMesh.geometry.dispose();
          frameMesh.geometry = new THREE.BoxGeometry(
            newW + (matBorder + frameBorder) * 2,
            newH + (matBorder + frameBorder) * 2,
            0.07
          );

          plaqueMesh.position.y = -(newH / 2 + matBorder + frameBorder + 0.24);
        }
      },
      undefined,
      () => {
        console.warn('Immagine non trovata, uso il segnaposto automatico per:', opera.titolo);
      }
    );
  }
}

function resolveImagePath(rawPath) {
  if (!rawPath || typeof rawPath !== 'string') return '';
  const trimmed = rawPath.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) || trimmed.includes('/')) {
    return trimmed;
  }
  return 'immagini/' + trimmed;
}

// --- TEXTURE PROCEDURALI SU CANVAS (COMPATIBILI AL 100% CON SAFARI/IPADOS) ---
function createFloorTexture(hallW, totalLength) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Parquet chiaro/pietra calda museale
  ctx.fillStyle = '#ddd5c7';
  ctx.fillRect(0, 0, 512, 512);

  const plankW = 64;
  const plankH = 256;
  for (let x = 0; x < 512; x += plankW) {
    const offset = ((x / plankW) % 2) * 128;
    for (let y = -128; y < 512; y += plankH) {
      const shade = ((x * 7 + y * 13) % 14) - 7;
      ctx.fillStyle = `rgb(${217 + shade}, ${206 + shade}, ${189 + shade})`;
      ctx.fillRect(x + 1, y + offset + 1, plankW - 2, plankH - 2);
    }
  }

  ctx.strokeStyle = 'rgba(130, 115, 95, 0.18)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 512; x += plankW) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(Math.max(2, Math.round(hallW / 2.2)), Math.max(4, Math.round(totalLength / 2.2)));
  return tex;
}

function createPlaqueTexture(anno, titolo) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 152;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#d4cfc5';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

  ctx.fillStyle = '#8b5a2b';
  ctx.font = 'bold 26px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(anno, canvas.width / 2, 48);

  ctx.fillStyle = '#1f2328';
  ctx.font = '600 28px Georgia, serif';
  const cleanTitle = titolo.length > 34 ? titolo.slice(0, 32) + '…' : titolo;
  ctx.fillText(cleanTitle, canvas.width / 2, 102);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPlaceholderCanvas(opera, index) {
  const canvas = document.createElement('canvas');
  canvas.width = 840;
  canvas.height = 620;
  const ctx = canvas.getContext('2d');
  const pal = PLACEHOLDER_PALETTES[index % PLACEHOLDER_PALETTES.length];

  // Sfondo
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Cornice grafica interna
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);

  // Motivo geometrico tematico minimalista
  ctx.save();
  ctx.strokeStyle = pal.accent;
  ctx.fillStyle = pal.soft;
  ctx.lineWidth = 5;

  if (pal.motif === 'hills') {
    ctx.beginPath();
    ctx.arc(420, 210, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(80, 380);
    ctx.quadraticCurveTo(250, 220, 440, 350);
    ctx.quadraticCurveTo(600, 240, 760, 380);
    ctx.stroke();
  } else if (pal.motif === 'paradox') {
    ctx.beginPath();
    ctx.arc(365, 255, 95, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(475, 255, 95, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = pal.accent;
    ctx.font = 'bold 58px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('R ∉ R ?', 420, 275);
  } else if (pal.motif === 'principia') {
    ctx.strokeRect(280, 155, 280, 195);
    ctx.fillStyle = pal.accent;
    ctx.font = 'italic 54px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('⊢ p ⊃ q', 420, 270);
  } else if (pal.motif === 'peace') {
    for (let x = 280; x <= 560; x += 56) {
      ctx.beginPath();
      ctx.moveTo(x, 145);
      ctx.lineTo(x, 345);
      ctx.stroke();
    }
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.arc(420, 245, 42, 0, Math.PI * 2);
    ctx.fill();
  } else if (pal.motif === 'medal') {
    ctx.beginPath();
    ctx.arc(420, 245, 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(420, 245, 70, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.bg;
    ctx.font = 'bold 46px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('1950', 420, 262);
  } else {
    for (let r = 0; r < 3; r++) {
      ctx.save();
      ctx.translate(420, 245);
      ctx.rotate((r * Math.PI) / 3);
      ctx.beginPath();
      ctx.ellipse(0, 0, 120, 42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.arc(420, 245, 16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Fascia inferiore con anno e titolo
  ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
  ctx.fillRect(28, 415, canvas.width - 56, 177);

  ctx.fillStyle = pal.accent;
  ctx.font = 'bold 30px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(opera.anno || '', canvas.width / 2, 468);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 38px Georgia, serif';
  drawWrappedText(ctx, opera.titolo || 'Opera', canvas.width / 2, 522, canvas.width - 120, 44);

  return canvas;
}

function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let currentY = y;
  let lineCount = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line + (line ? ' ' : '') + words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
      lineCount++;
      if (lineCount >= 2) break;
    } else {
      line = testLine;
    }
  }
  if (line && lineCount < 2) {
    ctx.fillText(line, x, currentY);
  }
}

// --- CONTROLLI DESKTOP E TOUCH (MULTI-TOUCH IPAD) ---
function setupControls() {
  const canvasEl = renderer.domElement;

  // 1. Tastiera (WASD + Frecce)
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (state.isModalOpen) closeModal();
      else if (state.isHelpOpen) closeHelp();
      return;
    }
    if (state.isModalOpen || state.isHelpOpen) return;

    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      e.preventDefault();
      state.keys[k] = true;
    }
  });

  window.addEventListener('keyup', (e) => {
    state.keys[e.key.toLowerCase()] = false;
  });

  window.addEventListener('blur', () => {
    state.keys = Object.create(null);
    state.joyX = 0;
    state.joyY = 0;
  });

  // 2. Mouse su desktop: trascina per guardare, clic breve per aprire un quadro
  let mouseDown = false;
  let mouseStartX = 0;
  let mouseStartY = 0;
  let mouseLastX = 0;
  let mouseLastY = 0;
  let mouseMovedDist = 0;

  canvasEl.addEventListener('mousedown', (e) => {
    if (state.isModalOpen || state.isHelpOpen || e.button !== 0) return;
    mouseDown = true;
    mouseStartX = e.clientX;
    mouseStartY = e.clientY;
    mouseLastX = e.clientX;
    mouseLastY = e.clientY;
    mouseMovedDist = 0;
    canvasEl.classList.add('is-dragging');
  });

  window.addEventListener('mousemove', (e) => {
    if (state.isModalOpen || state.isHelpOpen) return;

    if (mouseDown) {
      const dx = e.clientX - mouseLastX;
      const dy = e.clientY - mouseLastY;
      mouseLastX = e.clientX;
      mouseLastY = e.clientY;
      mouseMovedDist += Math.hypot(dx, dy);

      applyLookDelta(dx, dy, 0.0032);
    } else if (!state.isTouchDevice) {
      const hit = pickArtwork(e.clientX, e.clientY);
      canvasEl.classList.toggle('is-hovering', hit !== null);
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (!mouseDown) return;
    mouseDown = false;
    canvasEl.classList.remove('is-dragging');

    // Distingue il clic su un quadro dal trascinamento
    if (mouseMovedDist < 7 && !state.isModalOpen && !state.isHelpOpen) {
      const operaIndex = pickArtwork(e.clientX, e.clientY);
      if (operaIndex !== null) {
        openModal(operaIndex);
      }
    }
  });

  // 3. Touch sulla scena 3D: trascinamento per guardare, tocco breve per aprire un quadro
  let lookTouchId = null;
  let touchStartX = 0;
  let touchStartY = 0;
  let touchLastX = 0;
  let touchLastY = 0;
  let touchMovedDist = 0;
  let touchStartTime = 0;

  canvasEl.addEventListener(
    'touchstart',
    (e) => {
      if (state.isModalOpen || state.isHelpOpen) return;
      // Mostra il joystick anche su dispositivi ibridi al primo tocco
      dom.joystickZone.classList.remove('hidden');

      if (lookTouchId !== null) return;
      const touch = e.changedTouches[0];
      if (!touch) return;

      e.preventDefault();
      lookTouchId = touch.identifier;
      touchStartX = touch.clientX;
      touchStartY = touch.clientY;
      touchLastX = touch.clientX;
      touchLastY = touch.clientY;
      touchMovedDist = 0;
      touchStartTime = performance.now();
    },
    { passive: false }
  );

  canvasEl.addEventListener(
    'touchmove',
    (e) => {
      if (lookTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === lookTouchId) {
          e.preventDefault();
          const dx = t.clientX - touchLastX;
          const dy = t.clientY - touchLastY;
          touchLastX = t.clientX;
          touchLastY = t.clientY;
          touchMovedDist += Math.hypot(dx, dy);

          applyLookDelta(dx, dy, 0.0044);
          break;
        }
      }
    },
    { passive: false }
  );

  function handleLookTouchEnd(e, cancelled) {
    if (lookTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchId) {
        lookTouchId = null;
        const duration = performance.now() - touchStartTime;
        const totalDist = Math.hypot(t.clientX - touchStartX, t.clientY - touchStartY);

        // Tocco intenzionale su un quadro: movimento minimo e durata breve
        if (!cancelled && touchMovedDist < 14 && totalDist < 14 && duration < 450) {
          const operaIndex = pickArtwork(t.clientX, t.clientY);
          if (operaIndex !== null) {
            openModal(operaIndex);
          }
        }
        break;
      }
    }
  }

  canvasEl.addEventListener('touchend', (e) => handleLookTouchEnd(e, false), { passive: true });
  canvasEl.addEventListener('touchcancel', (e) => handleLookTouchEnd(e, true), { passive: true });

  // 4. Joystick virtuale (indipendente dal dito usato per guardarsi intorno)
  let joyTouchId = null;
  let joyCenterX = 0;
  let joyCenterY = 0;
  const maxRadius = 38;

  function updateJoystick(clientX, clientY) {
    const dx = clientX - joyCenterX;
    const dy = clientY - joyCenterY;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);

    const stickX = Math.cos(angle) * clampedDist;
    const stickY = Math.sin(angle) * clampedDist;
    dom.joystickStick.style.transform = `translate(${stickX}px, ${stickY}px)`;

    state.joyX = stickX / maxRadius;
    state.joyY = stickY / maxRadius;
  }

  function resetJoystick() {
    joyTouchId = null;
    state.joyX = 0;
    state.joyY = 0;
    dom.joystickStick.style.transform = 'translate(0px, 0px)';
  }

  dom.joystickZone.addEventListener(
    'touchstart',
    (e) => {
      if (state.isModalOpen || state.isHelpOpen) return;
      if (joyTouchId !== null) return;
      const t = e.changedTouches[0];
      if (!t) return;

      e.preventDefault();
      e.stopPropagation();
      joyTouchId = t.identifier;
      const rect = dom.joystickBase.getBoundingClientRect();
      joyCenterX = rect.left + rect.width / 2;
      joyCenterY = rect.top + rect.height / 2;
      updateJoystick(t.clientX, t.clientY);
    },
    { passive: false }
  );

  dom.joystickZone.addEventListener(
    'touchmove',
    (e) => {
      if (joyTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === joyTouchId) {
          e.preventDefault();
          e.stopPropagation();
          updateJoystick(t.clientX, t.clientY);
          break;
        }
      }
    },
    { passive: false }
  );

  dom.joystickZone.addEventListener('touchend', (e) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchId) {
        resetJoystick();
        break;
      }
    }
  });

  dom.joystickZone.addEventListener('touchcancel', resetJoystick);
}

function applyLookDelta(dx, dy, sensitivity) {
  state.yaw += dx * sensitivity;
  state.pitch += dy * sensitivity;
  const maxPitch = Math.PI / 3.2;
  state.pitch = Math.max(-maxPitch, Math.min(maxPitch, state.pitch));
}

function pickArtwork(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  const pointer = new THREE.Vector2(
    ((clientX - rect.left) / rect.width) * 2 - 1,
    -((clientY - rect.top) / rect.height) * 2 + 1
  );

  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(state.interactiveMeshes, false);

  if (hits.length > 0 && hits[0].distance <= 12) {
    const idx = hits[0].object.userData.operaIndex;
    return typeof idx === 'number' ? idx : null;
  }
  return null;
}

// --- MOVIMENTO E COLLISIONI ---
function updateMovement(delta) {
  if (state.isModalOpen || state.isHelpOpen) return;

  let forwardInput = 0;
  let rightInput = 0;

  if (state.keys['w'] || state.keys['arrowup']) forwardInput += 1;
  if (state.keys['s'] || state.keys['arrowdown']) forwardInput -= 1;
  if (state.keys['d'] || state.keys['arrowright']) rightInput += 1;
  if (state.keys['a'] || state.keys['arrowleft']) rightInput -= 1;

  // Integra joystick virtuale (con piccola zona morta)
  if (Math.abs(state.joyY) > 0.12) forwardInput -= state.joyY;
  if (Math.abs(state.joyX) > 0.12) rightInput += state.joyX;

  const mag = Math.hypot(forwardInput, rightInput);
  if (mag > 1) {
    forwardInput /= mag;
    rightInput /= mag;
  }

  if (mag > 0.01) {
    const forwardX = -Math.sin(state.yaw);
    const forwardZ = -Math.cos(state.yaw);
    const rightX = Math.cos(state.yaw);
    const rightZ = -Math.sin(state.yaw);

    const step = CONFIG.moveSpeed * delta;
    const dx = (forwardX * forwardInput + rightX * rightInput) * step;
    const dz = (forwardZ * forwardInput + rightZ * rightInput) * step;

    const tryX = camera.position.x + dx;
    if (!isPositionBlocked(tryX, camera.position.z)) {
      camera.position.x = tryX;
    }

    const tryZ = camera.position.z + dz;
    if (!isPositionBlocked(camera.position.x, tryZ)) {
      camera.position.z = tryZ;
    }

    updateCurrentRoomHUD();
  }
}

function isPositionBlocked(x, z) {
  const maxX = CONFIG.hallWidth / 2 - CONFIG.playerRadius - 0.18;
  if (Math.abs(x) > maxX) return true;
  if (z < state.minZ || z > state.maxZ) return true;

  // Controllo pilastri degli archi tra una sala e l'altra
  const archHalfThick = CONFIG.archThickness / 2 + CONFIG.playerRadius;
  const doorHalfW = CONFIG.archOpeningWidth / 2 - CONFIG.playerRadius;

  for (let i = 0; i < state.archways.length; i++) {
    const archZ = state.archways[i].z;
    if (Math.abs(z - archZ) < archHalfThick && Math.abs(x) > doorHalfW) {
      return true;
    }
  }
  return false;
}

function updateCurrentRoomHUD() {
  const z = camera.position.z;
  for (let i = 0; i < state.roomsMeta.length; i++) {
    const r = state.roomsMeta[i];
    if (z <= r.startZ + 0.5 && z >= r.endZ - 0.5) {
      dom.hudRoom.textContent = r.name;
      return;
    }
  }
}

// --- LOOP PRINCIPALE ---
function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);

  updateMovement(delta);

  camera.rotation.y = state.yaw;
  camera.rotation.x = state.pitch;

  renderer.render(scene, camera);
}

// --- INTERFACCIA, PANNELLO OPERA E GESTIONE VIDEO ---
function setupUI() {
  dom.btnHelp.addEventListener('click', openHelp);
  dom.btnStart.addEventListener('click', closeHelp);
  dom.btnCloseModal.addEventListener('click', closeModal);

  // Chiudi pannello cliccando sullo sfondo scuro esterno
  dom.modal.addEventListener('click', (e) => {
    if (e.target === dom.modal) {
      closeModal();
    }
  });
}

function openHelp() {
  state.isHelpOpen = true;
  state.keys = Object.create(null);
  dom.helpOverlay.classList.remove('hidden');
}

function closeHelp() {
  state.isHelpOpen = false;
  dom.helpOverlay.classList.add('hidden');
}

function openModal(operaIndex) {
  const opera = state.opere[operaIndex];
  if (!opera) return;

  state.isModalOpen = true;
  state.keys = Object.create(null);
  state.joyX = 0;
  state.joyY = 0;
  dom.joystickStick.style.transform = 'translate(0px, 0px)';

  dom.modalYear.textContent = opera.anno || '';
  if (opera.sala && opera.sala.trim()) {
    dom.modalRoom.textContent = opera.sala.trim();
    dom.modalRoom.classList.remove('hidden');
  } else {
    dom.modalRoom.classList.add('hidden');
  }

  dom.modalTitle.textContent = opera.titolo || '';
  dom.modalText.textContent = opera.testo || '';
  dom.modalImage.src = opera._resolvedImage || '';
  dom.modalImage.alt = opera.titolo || 'Opera della mostra';

  // Caricamento video solo all'apertura del pannello (mai all'avvio)
  clearVideoPlayer();
  const videoValue = opera.video ? opera.video.trim() : '';
  if (videoValue) {
    renderVideoPlayer(videoValue);
    dom.modalVideoSection.classList.remove('hidden');
  } else {
    dom.modalVideoSection.classList.add('hidden');
  }

  dom.modal.classList.remove('hidden');
  dom.modal.querySelector('.modal-body').scrollTop = 0;
}

function closeModal() {
  state.isModalOpen = false;
  clearVideoPlayer();
  dom.modal.classList.add('hidden');
}

function clearVideoPlayer() {
  const activeVideo = dom.modalVideoContainer.querySelector('video');
  if (activeVideo) {
    try {
      activeVideo.pause();
      activeVideo.removeAttribute('src');
      activeVideo.load();
    } catch (_) {
      // Ignora eventuali errori in chiusura
    }
  }
  dom.modalVideoContainer.innerHTML = '';
  dom.modalVideoContainer.classList.remove('is-embed');
}

function renderVideoPlayer(videoInput) {
  // 1. Verifica link YouTube
  const youtubeId = extractYouTubeId(videoInput);
  if (youtubeId) {
    dom.modalVideoContainer.classList.add('is-embed');
    const iframe = document.createElement('iframe');
    iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeId)}?playsinline=1&rel=0`;
    iframe.title = 'Video YouTube';
    iframe.allow = 'accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.allowFullscreen = true;
    dom.modalVideoContainer.appendChild(iframe);
    return;
  }

  // 2. Verifica link Vimeo
  const vimeoId = extractVimeoId(videoInput);
  if (vimeoId) {
    dom.modalVideoContainer.classList.add('is-embed');
    const iframe = document.createElement('iframe');
    iframe.src = `https://player.vimeo.com/video/${encodeURIComponent(vimeoId)}?playsinline=1&dnt=1`;
    iframe.title = 'Video Vimeo';
    iframe.allow = 'fullscreen; picture-in-picture';
    iframe.allowFullscreen = true;
    dom.modalVideoContainer.appendChild(iframe);
    return;
  }

  // 3. File video locale (es. intervista.mp4 nella cartella video/)
  const localSrc = (/^https?:\/\//i.test(videoInput) || videoInput.includes('/'))
    ? videoInput
    : 'video/' + videoInput;

  const video = document.createElement('video');
  video.controls = true;
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');
  video.preload = 'metadata';

  const source = document.createElement('source');
  source.src = localSrc;
  source.type = 'video/mp4';
  video.appendChild(source);

  video.addEventListener('error', () => {
    dom.modalVideoContainer.innerHTML =
      '<div class="video-error">Impossibile riprodurre il video. Verifica il nome del file MP4 (H.264/AAC) o il link inserito.</div>';
  });

  dom.modalVideoContainer.appendChild(video);
}

function extractYouTubeId(url) {
  const patterns = [
    /(?:youtube\.com\/watch\?.*v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/
  ];
  for (let i = 0; i < patterns.length; i++) {
    const match = url.match(patterns[i]);
    if (match && match[1]) return match[1];
  }
  return null;
}

function extractVimeoId(url) {
  const match = url.match(/vimeo\.com\/(?:video\/|channels\/[^/]+\/|groups\/[^/]+\/videos\/)?(\d+)/);
  return match && match[1] ? match[1] : null;
}
