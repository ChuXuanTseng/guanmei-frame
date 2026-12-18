// 冠美相框｜把 3D 框接到網頁上的即時預覽區。
// 先照常顯示 2D 預覽；瀏覽器支援 WebGL、預覽區快捲到畫面時才載入 three.js，
// 木紋貼圖載好後才換成 3D，失敗就一直維持 2D，不會讓預覽區空白。
const REV = '20261218-catalog1';

const stage = document.querySelector('#preview-stage');
const frameEl = document.querySelector('#preview-frame');
const artworkImage = document.querySelector('#preview-artwork-image');
const widthInput = document.querySelector('#artwork-width');
const heightInput = document.querySelector('#artwork-height');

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
    import(`./frame3d.js?v=${REV}`)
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
  hint.textContent = '左右拖曳可轉動，看框的厚度和側面';
  stage.append(hint);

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
    const artW = clampCm(widthInput, 40) * 10;
    const artH = clampCm(heightInput, 30) * 10;
    const hasImage = artworkImage && !artworkImage.hidden && artworkImage.complete && artworkImage.naturalWidth > 0;
    const m = measure();
    if (!m) return;
    preview.update({
      frameId, faceMm, depthMm, artW, artH,
      image: hasImage ? { width: artworkImage.naturalWidth, height: artworkImage.naturalHeight, source: artworkImage } : null,
      imageKey: hasImage ? artworkImage.currentSrc || artworkImage.src : ''
    });
    const outerW = artW + 2 * faceMm;
    preview.setView({
      viewW: m.s.width,
      viewH: m.s.height,
      pxPerMm: m.f.width / outerW,
      cx: m.f.left + m.f.width / 2 - m.s.left,
      cy: m.f.top + m.f.height / 2 - m.s.top,
      yaw: view.yaw,
      pitch: view.pitch
    });
    preview.render();
    if (preview.isReady()) setActive(true);
  }

  function request() {
    if (!frameRaf) frameRaf = requestAnimationFrame(draw);
  }

  function animate() {
    const k = 0.14;
    view.yaw += (view.tYaw - view.yaw) * k;
    view.pitch += (view.tPitch - view.pitch) * k;
    const done = Math.abs(view.tYaw - view.yaw) < 0.0008 && Math.abs(view.tPitch - view.pitch) < 0.0008;
    if (done) { view.yaw = view.tYaw; view.pitch = view.tPitch; }
    draw();
    if (!done) requestAnimationFrame(animate);
    else animating = false;
  }
  function animateTo(yaw, pitch) {
    view.tYaw = yaw;
    view.tPitch = pitch;
    if (!animating) { animating = true; requestAnimationFrame(animate); }
  }

  // 拖曳轉動；放開後慢慢回到正面。滑鼠移過去時有一點點立體視差。
  let drag = null;
  let backTimer = 0;
  canvas.addEventListener('pointerdown', (event) => {
    if (!active) return;
    drag = { x: event.clientX, y: event.clientY, yaw: view.tYaw, pitch: view.tPitch, id: event.pointerId, moved: false };
    clearTimeout(backTimer);
    stage.classList.add('is-dragging');
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!active) return;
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
    if (event.pointerType === 'mouse') {
      const r = canvas.getBoundingClientRect();
      const nx = (event.clientX - r.left) / r.width - 0.5;
      const ny = (event.clientY - r.top) / r.height - 0.5;
      animateTo(-nx * 0.16, ny * 0.1);
    }
  });
  const release = (event) => {
    if (!drag || (event && event.pointerId !== drag.id)) return;
    drag = null;
    stage.classList.remove('is-dragging');
    clearTimeout(backTimer);
    backTimer = setTimeout(() => animateTo(0, 0), 1800);
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'mouse' && !drag) animateTo(0, 0);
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
