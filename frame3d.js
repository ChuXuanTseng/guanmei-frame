// 冠美相框｜3D 即時預覽核心（three.js）
// 以毫米為單位：牆面在 z = 0，框背貼牆，框面朝 +z。
// 每一邊框條都由真實剖面（外牆、圓角、平面、段差、銀色內緣、內牆）沿長度擠出，
// 兩端切 45 度接角；框面貼的是從實拍框條照片剪出來的整段木紋。
// 這個檔案不碰 DOM，瀏覽器版與測試版共用。

export const GRAIN_FRAMES = {
  '101-small-coffee': { family: '101', step: 2.3, bead: 1.6 },
  '101-small-teak': { family: '101', step: 2.3, bead: 1.6 },
  '101-small-red': { family: '101', step: 2.3, bead: 1.6 },
  '101-middle-red': { family: '101', step: 2.7, bead: 2.0 },
  '101-middle-coffee': { family: '101', step: 2.7, bead: 2.0 },
  '101-middle-teak': { family: '101', step: 2.7, bead: 2.0 },
  '101-large-coffee': { family: '101', step: 3.0, bead: 2.3 },
  '101-large-green': { family: '101', step: 3.0, bead: 2.3 },
  '101-large-red': { family: '101', step: 3.0, bead: 2.3 },
  '101-large-purple': { family: '101', step: 3.0, bead: 2.3 },
  '101-large-teak': { family: '101', step: 3.0, bead: 2.3 },
  '101-large-blue': { family: '101', step: 3.0, bead: 2.3 },
  '101-large-plain': { family: '101', step: 3.0, bead: 2.3 },
  '102-black': { family: '102', step: 4.5 }
};

// 木紋貼圖一整段代表的框條長度（mm），由貼圖寬高比與框面寬推得。
export function grainRepeatMm(info, faceMm) {
  return (info.w / info.h) * faceMm * 0.92;
}

const MAT_WOOD = 0;
const MAT_SILVER = 1;
const MAT_DARK = 2;
const MAT_GROOVE = 3;

function arc(cx, cz, r, a0, a1, n) {
  const pts = [];
  for (let i = 0; i <= n; i += 1) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]);
  }
  return pts;
}

// 剖面：u 由外緣（0）量到內緣開口（W），z 為高度。每點帶「從這點到下一點」的材質。
export function frameProfile(frameId, W, H) {
  const info = GRAIN_FRAMES[frameId] || { family: '101', step: 4 };
  const pts = [];
  const push = (list, mat) => list.forEach(([u, z]) => pts.push([u, z, mat]));
  if (info.family === '102') {
    // 102：外緣較低、往內緣斜升，內緣再下一個黑色小段差。
    const lowZ = H - 6.5;
    const s = info.step;
    push([[0, 0]], MAT_WOOD);
    push(arc(0.9, lowZ - 0.9, 0.9, Math.PI, Math.PI / 2, 4), MAT_WOOD);
    push([[W - s - 0.8, H - 0.1]], MAT_WOOD);
    push(arc(W - s - 0.8, H - 0.9, 0.8, Math.PI / 2, 0, 3), MAT_DARK);
    push([[W - s, H - 2.6], [W - 0.8, H - 2.6]], MAT_DARK);
    push(arc(W - 0.8, H - 3.2, 0.6, Math.PI / 2, 0, 2), MAT_DARK);
    const artZ = H - 6.2;
    push([[W, artZ]], MAT_DARK);
    return { pts, artZ, glassZ: artZ + 1.2 };
  }
  // 101：方正外緣、平面框面，靠內緣下一道暗色凹槽，再一條銀色圓邊內線。
  const s = info.step;
  const bead = info.bead || 2;
  const floorZ = H - 3.0;
  const beadZ = H - 1.7;
  push([[0, 0]], MAT_WOOD);
  push(arc(1.0, H - 1.0, 1.0, Math.PI, Math.PI / 2, 4), MAT_WOOD);
  push([[W - s - 0.45, H]], MAT_WOOD);
  push(arc(W - s - 0.45, H - 0.45, 0.45, Math.PI / 2, 0, 2), MAT_GROOVE);
  push([[W - s, floorZ]], MAT_GROOVE);
  push([[W - bead, floorZ]], MAT_SILVER);
  push([[W - bead, beadZ - 0.5]], MAT_SILVER);
  push(arc(W - bead + 0.5, beadZ - 0.5, 0.5, Math.PI, Math.PI / 2, 2), MAT_SILVER);
  push(arc(W - 0.6, beadZ - 0.6, 0.6, Math.PI / 2, 0, 3), MAT_SILVER);
  const artZ = beadZ - 3.6;
  push([[W, artZ]], MAT_WOOD);
  return { pts, artZ, glassZ: artZ + 1.2 };
}

// 一邊框條：沿 x 長度，y = b - u（外緣在 y = b），兩端依 u 收成 45 度接角。
function sideGeometry(THREE, profile, a, b, faceMm, repeatMm, offsetMm, flipU, tone = 1) {
  const pts = profile.pts;
  // 以剖面弧長決定貼圖 v：外牆用貼圖最外側幾列，框面用整張。
  let topStart = 0;
  for (let i = 1; i < pts.length; i += 1) {
    if (pts[i][1] >= pts[0][1] + 0.5 && pts[i][0] > 0.05) { topStart = i - 1; break; }
  }
  const len = [0];
  for (let i = 1; i < pts.length; i += 1) {
    len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  const faceStart = len[Math.max(0, topStart)];
  const faceSpan = Math.max(1, faceMm);
  const vOf = (i) => {
    const s = len[i] - faceStart;
    const t = s < 0 ? (s / faceSpan) * 0.25 : s / faceSpan;
    return 1 - Math.min(0.999, Math.max(0.001, 0.02 + t * 0.96));
  };
  const position = [];
  const normal = [];
  const uv = [];
  const color = [];
  const index = [];
  const groups = [];
  let v0 = 0;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const [u1, z1, mat] = pts[i];
    const [u2, z2] = pts[i + 1];
    if (Math.hypot(u2 - u1, z2 - z1) < 1e-4) continue;
    // 法線：剖面切線 (du, dz) 在世界中是 (dy = -du, dz)，往外（+y）往上旋轉。
    const dy = -(u2 - u1);
    const dz = z2 - z1;
    const l = Math.hypot(dy, dz);
    let ny = dz / l;
    let nz = -dy / l;
    if (nz < -0.001 || (Math.abs(nz) < 0.001 && ny < 0)) { ny = -ny; nz = -nz; }
    const ends = [[u1, z1, vOf(i)], [u2, z2, vOf(i + 1)]];
    const startIndex = v0;
    // 長度方向切幾段；兩端各多一個點，讓 45 度接縫有一條細細的暗線。
    const mid = Math.max(1, Math.min(24, Math.round((2 * a) / 40)));
    const segs = mid + 2;
    ends.forEach(([u, z, v]) => {
      const half = Math.max(0, a - u);
      const seam = Math.min(0.45, half * 0.5);
      const xs = [-half];
      for (let k = 0; k <= mid; k += 1) xs.push(-half + seam + ((2 * half - 2 * seam) * k) / mid);
      xs.push(half);
      xs.forEach((x, k) => {
        position.push(x, b - u, z);
        normal.push(0, ny, nz);
        uv.push(((flipU ? -x : x) + offsetMm) / repeatMm, v);
        const edge = k === 0 || k === xs.length - 1;
        const c = (edge ? 0.42 : 1) * tone;
        color.push(c, c, c);
      });
    });
    for (let k = 0; k < segs; k += 1) {
      const p = startIndex + k;
      const q = startIndex + segs + 1 + k;
      index.push(p, q, p + 1, p + 1, q, q + 1);
    }
    groups.push({ start: index.length - segs * 6, count: segs * 6, mat });
    v0 += (segs + 1) * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geo.setIndex(index);
  // 合併相同材質的連續群組
  let cur = null;
  groups.forEach((g) => {
    if (cur && cur.mat === g.mat && cur.start + cur.count === g.start) cur.count += g.count;
    else { if (cur) geo.addGroup(cur.start, cur.count, cur.mat); cur = { ...g }; }
  });
  if (cur) geo.addGroup(cur.start, cur.count, cur.mat);
  return geo;
}

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}

export function createFramePreview3D(THREE, options) {
  const { renderer, loadGrain, makeCanvas, makeCanvasTexture } = options;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 10, 20000);
  const world = new THREE.Group();
  scene.add(world);

  // 光：左上前方的主光（投出右下方的影子），加上整體環境光。
  const hemi = new THREE.HemisphereLight(0xfffbf3, 0xd9cfc2, 1.35);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfffaf2, 2.1);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.6;
  key.shadow.radius = 4;
  scene.add(key);
  scene.add(key.target);

  // 牆面只畫影子，背景沿用網頁原本的米色牆。
  const wallMat = new THREE.ShadowMaterial({ color: 0x3a2618, opacity: 0.3 });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), wallMat);
  wall.receiveShadow = true;
  world.add(wall);

  // 柔和的大面積落影（模擬框和牆之間的漫射陰影）
  const softCanvas = makeCanvas(256, 256);
  {
    const c = softCanvas.getContext('2d');
    c.clearRect(0, 0, 256, 256);
    // 用 shadowBlur 畫出邊緣柔和的矩形影子（各家瀏覽器都支援）
    c.shadowColor = 'rgba(40, 24, 12, 1)';
    c.shadowBlur = 26;
    c.shadowOffsetX = 1000;
    c.fillStyle = 'rgba(40, 24, 12, 1)';
    c.fillRect(46 - 1000, 46, 164, 164);
  }
  const softTex = makeCanvasTexture(softCanvas, false);
  const softMat = new THREE.MeshBasicMaterial({ map: softTex, transparent: true, opacity: 0.5, depthWrite: false, color: 0xffffff });
  const soft = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), softMat);
  world.add(soft);

  const silverMat = new THREE.MeshStandardMaterial({ color: 0xe9ebec, metalness: 0, roughness: 0.22, emissive: 0x3c3f42 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1614, roughness: 0.7 });
  const grooveMat = new THREE.MeshStandardMaterial({ color: 0x2a221c, roughness: 0.6 });
  const blackLipMat = new THREE.MeshStandardMaterial({ color: 0x0b0a0a, roughness: 0.45 });
  const sideMeshes = [];
  const grainCache = new Map();

  const artCanvas = makeCanvas(1024, 1024);
  let artTex = null;
  const artMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const art = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), artMat);
  art.receiveShadow = true;
  world.add(art);

  const glassCanvas = makeCanvas(256, 256);
  {
    const c = glassCanvas.getContext('2d');
    const g = c.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, 'rgba(255,255,255,0.10)');
    g.addColorStop(0.32, 'rgba(255,255,255,0.03)');
    g.addColorStop(0.38, 'rgba(255,255,255,0.12)');
    g.addColorStop(0.46, 'rgba(255,255,255,0.02)');
    g.addColorStop(1, 'rgba(255,255,255,0.0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  }
  const glassMat = new THREE.MeshBasicMaterial({ map: makeCanvasTexture(glassCanvas, true), transparent: true, depthWrite: false });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glassMat);
  world.add(glass);

  const state = {
    frameId: null, faceMm: 45, depthMm: 15, artW: 400, artH: 300, image: null,
    yaw: 0, pitch: 0, viewW: 600, viewH: 400, pxPerMm: 1, cx: 0, cy: 0, imageKey: ''
  };
  let onChange = () => {};

  function grainMaterial(frameId) {
    if (grainCache.has(frameId)) return grainCache.get(frameId);
    const isBlack = frameId === '102-black';
    // 木紋漆面的反光比一般塑膠弱，黑框尤其不能有一層灰白的反光
    const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: isBlack ? 0.6 : 0.58, metalness: 0, specularIntensity: isBlack ? 0.22 : 0.4, vertexColors: true });
    const entry = { mat, info: null, ready: false };
    grainCache.set(frameId, entry);
    loadGrain(frameId).then(({ texture, info }) => {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      texture.needsUpdate = true;
      mat.map = texture;
      mat.bumpMap = texture;
      mat.bumpScale = 0.9;
      mat.needsUpdate = true;
      entry.info = info;
      entry.ready = true;
      if (state.frameId === frameId) rebuild();
      onChange();
    }).catch(() => { entry.failed = true; onChange(); });
    return entry;
  }

  function drawArtwork() {
    const W = state.artW;
    const H = state.artH;
    const scale = Math.min(1024 / W, 1024 / H);
    const cw = Math.max(8, Math.round(W * scale));
    const ch = Math.max(8, Math.round(H * scale));
    artCanvas.width = cw;
    artCanvas.height = ch;
    const c = artCanvas.getContext('2d');
    c.fillStyle = '#f7f5f0';
    c.fillRect(0, 0, cw, ch);
    const img = state.image;
    if (img && img.width > 0) {
      const r = Math.min(cw / img.width, ch / img.height);
      const w = img.width * r;
      const h = img.height * r;
      c.drawImage(img.source || img, (cw - w) / 2, (ch - h) / 2, w, h);
    } else {
      c.fillStyle = '#efebe3';
      c.fillRect(0, 0, cw, ch);
      c.fillStyle = '#b2603f';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const fs = Math.max(14, Math.round(Math.min(cw, ch) * 0.06));
      c.font = `${Math.round(fs * 1.2)}px serif`;
      c.fillText('✦', cw / 2, ch / 2 - fs * 1.4);
      c.fillStyle = '#7d7268';
      c.font = `500 ${fs}px "Noto Serif TC", serif`;
      c.fillText('你的作品會顯示在這裡', cw / 2, ch / 2);
      c.font = `${Math.round(fs * 0.62)}px sans-serif`;
      c.fillText('先上傳一張照片或作品圖', cw / 2, ch / 2 + fs * 1.2);
    }
    if (artTex) artTex.dispose();
    artTex = makeCanvasTexture(artCanvas, true);
    artMat.map = artTex;
    artMat.needsUpdate = true;
  }

  function rebuild() {
    sideMeshes.forEach((m) => { world.remove(m); m.geometry.dispose(); });
    sideMeshes.length = 0;
    const { frameId, faceMm: W, depthMm: D, artW, artH } = state;
    const entry = grainMaterial(frameId);
    const profile = frameProfile(frameId, W, D);
    const Wo = artW + 2 * W;
    const Ho = artH + 2 * W;
    const repeatMm = entry.info ? grainRepeatMm(entry.info, W) : 600;
    const rand = hash(`${frameId}|${Math.round(Wo)}|${Math.round(Ho)}`);
    const isBlack = GRAIN_FRAMES[frameId]?.family === '102';
    const mats = [entry.mat, silverMat, isBlack ? blackLipMat : darkMat, grooveMat];
    const sides = [
      // tone：實拍照裡左右兩支框條因木紋方向不同，反光亮度略有差異
      { a: Wo / 2, b: Ho / 2, rot: 0, flip: false, tone: 1 },
      { a: Ho / 2, b: Wo / 2, rot: -Math.PI / 2, flip: true, tone: 0.94 },
      { a: Wo / 2, b: Ho / 2, rot: Math.PI, flip: false, tone: 0.97 },
      { a: Ho / 2, b: Wo / 2, rot: Math.PI / 2, flip: true, tone: 1.05 }
    ];
    sides.forEach((s) => {
      const geo = sideGeometry(THREE, profile, s.a, s.b, W, repeatMm, rand() * repeatMm, s.flip, s.tone);
      const mesh = new THREE.Mesh(geo, mats);
      mesh.rotation.z = s.rot;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      world.add(mesh);
      sideMeshes.push(mesh);
    });
    art.geometry.dispose();
    art.geometry = new THREE.PlaneGeometry(artW + 6, artH + 6);
    art.position.set(0, 0, profile.artZ);
    // 貼圖只給開口範圍，外圍 3 mm 藏在框下
    if (artMat.map) {
      artMat.map.repeat.set(1, 1);
    }
    art.scale.set(1, 1, 1);
    art.geometry.dispose();
    art.geometry = new THREE.PlaneGeometry(artW, artH);
    glass.geometry.dispose();
    glass.geometry = new THREE.PlaneGeometry(artW, artH);
    glass.position.set(0, 0, profile.glassZ);
    wall.geometry.dispose();
    wall.geometry = new THREE.PlaneGeometry(Wo * 4, Ho * 4);
    soft.geometry.dispose();
    soft.geometry = new THREE.PlaneGeometry(Wo * 1.55, Ho * 1.55);
    soft.position.set(D * 0.5, -D * 1.0, 0.05);
    // 主光：從左上前方，距離依框大小調整，陰影相機包住整個框。
    const R = Math.max(Wo, Ho);
    key.position.set(-0.32 * R * 2, 0.62 * R * 2, 1.0 * R * 2);
    key.target.position.set(0, 0, 0);
    const sc = key.shadow.camera;
    sc.left = -R * 0.75; sc.right = R * 0.75; sc.top = R * 0.75; sc.bottom = -R * 0.75;
    sc.near = R * 0.5; sc.far = R * 5;
    sc.updateProjectionMatrix();
    key.shadow.needsUpdate = true;
  }

  function updateCamera() {
    const { viewW, viewH, pxPerMm, cx, cy, yaw, pitch } = state;
    camera.aspect = viewW / viewH;
    const visH = viewH / pxPerMm;
    const fov = camera.fov * Math.PI / 180;
    const d = (visH / 2) / Math.tan(fov / 2);
    // 讓框中心落在畫面中 (cx, cy) 的位置：把整個場景平移
    world.position.set((cx - viewW / 2) / pxPerMm, -(cy - viewH / 2) / pxPerMm, 0);
    const target = world.position.clone();
    target.z = state.depthMm * 0.5;
    camera.position.set(
      target.x + d * Math.sin(yaw) * Math.cos(pitch),
      target.y + d * Math.sin(pitch),
      target.z + d * Math.cos(yaw) * Math.cos(pitch)
    );
    camera.near = d * 0.2;
    camera.far = d * 4;
    camera.lookAt(target);
    camera.updateProjectionMatrix();
  }

  return {
    scene,
    camera,
    hasGrain: (frameId) => Boolean(GRAIN_FRAMES[frameId]),
    isReady: () => Boolean(state.frameId && grainCache.get(state.frameId)?.ready),
    onChange(fn) { onChange = fn; },
    // 先在背景把所有框型的木紋載好，之後點哪一個都能馬上換
    preloadAll() { Object.keys(GRAIN_FRAMES).forEach((id) => grainMaterial(id)); },
    update(next) {
      const prev = { ...state };
      Object.assign(state, next);
      // 換框型時，新框的木紋還沒載好就先留著舊框，等載好再換，避免中間閃一個白框
      const want = state.frameId;
      if (want && prev.frameId && want !== prev.frameId && grainCache.get(prev.frameId)?.ready && !grainMaterial(want).ready && !grainCache.get(want).failed) {
        state.frameId = prev.frameId;
        state.faceMm = prev.faceMm;
        state.depthMm = prev.depthMm;
      }
      const geomChanged = prev.frameId !== state.frameId || prev.faceMm !== state.faceMm || prev.depthMm !== state.depthMm || prev.artW !== state.artW || prev.artH !== state.artH;
      const imgChanged = prev.imageKey !== state.imageKey || prev.artW !== state.artW || prev.artH !== state.artH || !artTex;
      if (imgChanged) drawArtwork();
      if (geomChanged) rebuild();
    },
    setView(view) { Object.assign(state, view); },
    render() {
      updateCamera();
      renderer.render(scene, camera);
    }
  };
}
