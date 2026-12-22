// 冠美相框｜把 3D 框接到網頁上的即時預覽區。
// 先照常顯示 2D 預覽；瀏覽器支援 WebGL、預覽區快捲到畫面時才載入 three.js，
// 木紋貼圖載好後才換成 3D，失敗就一直維持 2D，不會讓預覽區空白。
const REV = '20261218-std3';

const stage = document.querySelector('#preview-stage');
const frameEl = document.querySelector('#preview-frame');
const artworkImage = document.querySelector('#preview-artwork-image');
const widthInput = document.querySelector('#artwork-width');
const heightInput = document.querySelector('#artwork-height');
const matInput = document.querySelector('#artwork-mat');

function clampCm(input, fallback) {
  const value = Number(input?.value);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(200, Math.max(5, value));
}

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch (error) {
    return false;
  }
}

async function start() {
  const [THREE, core] = await Promise.all([
    import('./assets/vendor/three.module.min.js'),
    import(`./frame3d.js?v=20261221-fit`)
  ]);
  core.registerFrames(window.GUANMEI_FRAMES);
  const grainUrl = (id) => (window.guanmeiGrainUrl && core.GRAIN_FRAMES[id]?.lazy ? window.guanmeiGrainUrl(id) : `assets/frames/grain/${id}-grain.jpg?v=${REV}`);
  const sizes = await fetch(`assets/frames/grain/sizes.json?v=${REV}`).then((r) => r.json());

  const canvas = document.createElement('canvas');
  canvas.className = 'preview-3d-canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', '3D 相框即時預覽，可拖曳轉動');
  stage.prepend(canvas);
  const hint = document.createElement('p');
  hint.className = 'preview-3d-hint';
  const HINT_NORMAL = '拖曳可轉動；雙指或按 ＋ 放大看細節';
  const HINT_ZOOMED = '拖曳移動位置；按「還原」回到原本大小';
  hint.textContent = HINT_NORMAL;
  stage.append(hint);
  const zoomBar = document.createElement('div');
  zoomBar.className = 'preview-zoom';
  zoomBar.innerHTML = '<button type="button" data-zoom="out" aria-label="縮小預覽">－</button><button type="button" data-zoom="in" aria-label="放大預覽看細節">＋</button><button type="button" data-zoom="reset" class="preview-zoom-reset" aria-label="回到原本大小" hidden>還原</button>';
  stage.append(zoomBar);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch (error) {
    canvas.remove();
    hint.remove();
    return;
  }
  const loader = new THREE.TextureLoader();
  const preview = core.createFramePreview3D(THREE, {
    renderer,
    makeCanvas: (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }),
    makeCanvasTexture: (cv) => {
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    },
    loadGrain: (id) => loader.loadAsync(grainUrl(id)).then((texture) => ({ texture, info: sizes[id] || { w: texture.image.width, h: texture.image.height } }))
  });

  const view = { yaw: 0, pitch: 0, tYaw: 0, tPitch: 0 };
  // 放大看細節：z 是倍率，x / y 是畫面平移（CSS 像素）；t 開頭的是動畫目標值
  const MAX_ZOOM = 5;
  const zoom = { z: 1, x: 0, y: 0, tz: 1, tx: 0, ty: 0 };
  const base = { cx: 0, cy: 0, w: 1, h: 1 };
  const isZoomed = () => zoom.tz > 1.01;
  let active = false;
  let frameRaf = 0;
  let animating = false;

  function setActive(on) {
    active = on;
    stage.classList.toggle('is-3d', on);
  }

  function measure() {
    // 手機螢幕多半是 3 倍密度，照實際密度畫才不會糊；預覽區不大，畫 3 倍也不重
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const s = stage.getBoundingClientRect();
    const f = frameEl.getBoundingClientRect();
    if (s.width < 10 || f.width < 10) return null;
    renderer.setPixelRatio(dpr);
    renderer.setSize(Math.round(s.width), Math.round(s.height), false);
    return { s, f };
  }

  function draw() {
    frameRaf = 0;
    const selected = document.querySelector('.frame-option.is-selected');
    const frameId = frameEl.dataset.frame;
    if (!selected || !preview.hasGrain(frameId)) { setActive(false); return; }
    const faceMm = Number(selected.dataset.width) || 30;
    const depthMm = Number(selected.dataset.height) || 15;
    // 留白（卡紙）每邊寬度：框的開口 = 作品 + 兩邊留白
    const matMm = Math.min(300, Math.max(0, Number(matInput?.value) || 0)) * 10;
    const artW = clampCm(widthInput, 40) * 10 + matMm * 2;
    const artH = clampCm(heightInput, 30) * 10 + matMm * 2;
    const hasImage = artworkImage && !artworkImage.hidden && artworkImage.complete && artworkImage.naturalWidth > 0;
    const m = measure();
    if (!m) return;
    preview.update({
      frameId, faceMm, depthMm, artW, artH, matMm,
      image: hasImage ? { width: artworkImage.naturalWidth, height: artworkImage.naturalHeight, source: artworkImage } : null,
      imageKey: hasImage ? (artworkImage.currentSrc || artworkImage.src) + '|' + (window.guanmeiFitMode || '') : ''
    });
    const outerW = artW + 2 * faceMm;
    preview.setView({
      viewW: m.s.width,
      viewH: m.s.height,
      pxPerMm: (m.f.width / outerW) * zoom.z,
      cx: (base.cx = m.s.width / 2),
      cy: (base.cy = m.s.height / 2),
      panX: zoom.x,
      panY: zoom.y,
      yaw: view.yaw,
      pitch: view.pitch
    });
    base.w = m.f.width;
    base.h = m.f.height;
    preview.render();
    if (preview.isReady()) { setActive(true); sharpen(frameId); }
  }

  // 選到的款式若原圖夠細，再補載一張高解析貼圖
  const hdSet = new Set(window.GUANMEI_HD || []);
  const hdAsked = new Set();
  function sharpen(id) {
    if (!hdSet.has(id) || hdAsked.has(id) || !preview.isGrainReady(id)) return;
    hdAsked.add(id);
    loader.loadAsync(window.guanmeiHdUrl?.(id) || `assets/frames/grain-hd/${id}-grain.jpg?v=${REV}`).then((texture) => preview.upgrade(id, texture)).catch(() => {});
  }

  function request() {
    if (!frameRaf) frameRaf = requestAnimationFrame(draw);
  }

  function animate() {
    const k = 0.14;
    view.yaw += (view.tYaw - view.yaw) * k;
    view.pitch += (view.tPitch - view.pitch) * k;
    zoom.z += (zoom.tz - zoom.z) * 0.22;
    zoom.x += (zoom.tx - zoom.x) * 0.22;
    zoom.y += (zoom.ty - zoom.y) * 0.22;
    const zoomDone = Math.abs(zoom.tz - zoom.z) < 0.002 && Math.abs(zoom.tx - zoom.x) < 0.3 && Math.abs(zoom.ty - zoom.y) < 0.3;
    const done = zoomDone && Math.abs(view.tYaw - view.yaw) < 0.0008 && Math.abs(view.tPitch - view.pitch) < 0.0008;
    if (done) { view.yaw = view.tYaw; view.pitch = view.tPitch; zoom.z = zoom.tz; zoom.x = zoom.tx; zoom.y = zoom.ty; }
    draw();
    if (!done) requestAnimationFrame(animate);
    else animating = false;
  }
  function animateTo(yaw, pitch) {
    view.tYaw = yaw;
    view.tPitch = pitch;
    if (!animating) { animating = true; requestAnimationFrame(animate); }
  }

  function kick() {
    if (!animating) { animating = true; requestAnimationFrame(animate); }
  }
  function clampPan() {
    const limX = (base.w * zoom.tz) / 2;
    const limY = (base.h * zoom.tz) / 2;
    zoom.tx = Math.max(-limX, Math.min(limX, zoom.tx));
    zoom.ty = Math.max(-limY, Math.min(limY, zoom.ty));
  }
  // 以畫面上的 (px, py) 為中心放大或縮小；instant 用在雙指與滾輪，直接跟手不做動畫
  function zoomTo(next, px, py, instant) {
    const tz = Math.max(1, Math.min(MAX_ZOOM, next));
    if (tz <= 1.01) { zoom.tz = 1; zoom.tx = 0; zoom.ty = 0; }
    else {
      const k = tz / zoom.tz;
      zoom.tx = (px - base.cx) - (px - base.cx - zoom.tx) * k;
      zoom.ty = (py - base.cy) - (py - base.cy - zoom.ty) * k;
      zoom.tz = tz;
      clampPan();
    }
    if (instant) { zoom.z = zoom.tz; zoom.x = zoom.tx; zoom.y = zoom.ty; }
    const on = isZoomed();
    stage.classList.toggle('is-zoomed', on);
    zoomBar.querySelector('[data-zoom="reset"]').hidden = !on;
    hint.textContent = on ? HINT_ZOOMED : HINT_NORMAL;
    if (on) { clearTimeout(backTimer); hint.classList.remove('is-hidden'); }
    kick();
  }
  const stagePoint = (event) => {
    const r = canvas.getBoundingClientRect();
    return [event.clientX - r.left, event.clientY - r.top];
  };
  zoomBar.addEventListener('click', (event) => {
    const kind = event.target.closest('button')?.dataset.zoom;
    if (!kind || !active) return;
    const r = canvas.getBoundingClientRect();
    if (kind === 'reset') zoomTo(1, 0, 0);
    else { const step = document.querySelector('.preview-workspace.pv3') ? 1.25 : 1.6; zoomTo(zoom.tz * (kind === 'in' ? step : 1 / step), r.width / 2, r.height / 2); }
  });
  canvas.addEventListener('wheel', (event) => {
    // 平常讓頁面照常捲動；已經放大，或是觸控板雙指開合（ctrl + 滾輪）時才縮放
    if (!active || !(event.ctrlKey || isZoomed())) return;
    event.preventDefault();
    const [px, py] = stagePoint(event);
    zoomTo(zoom.tz * Math.exp(-event.deltaY * (event.ctrlKey ? 0.012 : 0.0025)), px, py, true);
  }, { passive: false });
  canvas.addEventListener('dblclick', (event) => {
    if (!active) return;
    const [px, py] = stagePoint(event);
    zoomTo(isZoomed() ? 1 : 2.6, px, py);
  });

  // 拖曳轉動；放開後慢慢回到正面。滑鼠移過去時有一點點立體視差。放大後拖曳改成移動位置。
  let drag = null;
  let backTimer = 0;
  const touches = new Map();
  let pinch = null;
  const pinchState = () => {
    const [a, b] = [...touches.values()];
    const r = canvas.getBoundingClientRect();
    return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2 - r.left, my: (a.y + b.y) / 2 - r.top };
  };
  canvas.addEventListener('pointerdown', (event) => {
    if (!active) return;
    if (event.pointerType === 'touch') {
      touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (touches.size === 2) {
        drag = null;
        pinch = { ...pinchState(), z: zoom.tz };
        try { touches.forEach((_, id) => canvas.setPointerCapture(id)); } catch (error) { /* ignore */ }
        return;
      }
    }
    drag = { x: event.clientX, y: event.clientY, yaw: view.tYaw, pitch: view.tPitch, id: event.pointerId, moved: false, panX: zoom.tx, panY: zoom.ty };
    clearTimeout(backTimer);
    stage.classList.add('is-dragging');
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!active) return;
    if (touches.has(event.pointerId)) touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinch && touches.size === 2) {
      const now = pinchState();
      zoomTo(pinch.z * (now.d / pinch.d), now.mx, now.my, true);
      if (isZoomed()) {
        zoom.tx += now.mx - pinch.mx; zoom.ty += now.my - pinch.my;
        clampPan();
        zoom.x = zoom.tx; zoom.y = zoom.ty;
      }
      pinch = { ...now, z: zoom.tz };
      return;
    }
    if (drag && event.pointerId === drag.id && isZoomed()) {
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 4) {
        drag.moved = true;
        try { canvas.setPointerCapture(event.pointerId); } catch (error) { /* ignore */ }
      }
      if (!drag.moved) return;
      zoom.tx = drag.panX + dx; zoom.ty = drag.panY + dy;
      clampPan();
      zoom.x = zoom.tx; zoom.y = zoom.ty;
      kick();
      return;
    }
    if (drag && event.pointerId === drag.id) {
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) > 4) {
        drag.moved = true;
        try { canvas.setPointerCapture(event.pointerId); } catch (error) { /* ignore */ }
        hint.classList.add('is-hidden');
      }
      if (!drag.moved) return;
      const yaw = Math.max(-0.75, Math.min(0.75, drag.yaw - dx * 0.006));
      const pitch = event.pointerType === 'mouse' ? Math.max(-0.45, Math.min(0.45, drag.pitch + dy * 0.005)) : drag.pitch;
      animateTo(yaw, pitch);
      return;
    }
    if (event.pointerType === 'mouse' && !isZoomed()) {
      const r = canvas.getBoundingClientRect();
      const nx = (event.clientX - r.left) / r.width - 0.5;
      const ny = (event.clientY - r.top) / r.height - 0.5;
      animateTo(-nx * 0.16, ny * 0.1);
    }
  });
  const release = (event) => {
    if (event) touches.delete(event.pointerId);
    if (touches.size < 2) pinch = null;
    if (!drag || (event && event.pointerId !== drag.id)) return;
    drag = null;
    stage.classList.remove('is-dragging');
    clearTimeout(backTimer);
    // 放大時保留目前的角度，方便先轉好角度再放大細看
    if (!isZoomed()) backTimer = setTimeout(() => { if (!isZoomed()) animateTo(0, 0); }, 1800);
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'mouse' && !drag && !isZoomed()) animateTo(0, 0);
  });
  canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); setActive(false); });
  canvas.addEventListener('webglcontextrestored', () => request());

  preview.onChange(request);
  setTimeout(() => preview.preloadAll(), 1500);
  // 型錄款式：滑鼠移到或手指碰到縮圖時先把貼圖載好，點下去就能馬上換
  const warm = (event) => { const id = event.target.closest?.('.frame-option')?.dataset.frame; if (id) preview.preload(id); };
  document.querySelector('.frame-options')?.addEventListener('pointerover', warm, { passive: true });
  document.querySelector('.frame-options')?.addEventListener('focusin', warm);
  new ResizeObserver(request).observe(stage);
  window.guanmeiPreview3D = { sync: request };
  request();
}

if (stage && frameEl && webglAvailable() && 'IntersectionObserver' in window && 'ResizeObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      io.disconnect();
      start().catch(() => stage.classList.remove('is-3d'));
    }
  }, { rootMargin: '600px 0px' });
  io.observe(stage);
}
