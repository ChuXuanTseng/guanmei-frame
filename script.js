const menuButton = document.querySelector('.menu-button');
const mainNav = document.querySelector('.main-nav');
const form = document.querySelector('#order-form');
const success = document.querySelector('#success-message');
const quoteNumber = document.querySelector('#quote-number');
const newOrderButton = document.querySelector('#new-order');
const sendOrderLineButton = document.querySelector('#send-order-line');
const lineSendNote = document.querySelector('#line-send-note');
const orderNotificationEndpoint = document.querySelector('meta[name="guanmei-order-notification-endpoint"]')?.content.trim();
const referenceField = document.querySelector('#reference-example');
const referenceNote = document.querySelector('#reference-note');
const referenceName = document.querySelector('#reference-name');
const artworkUpload = document.querySelector('#artwork-upload');
const previewArtworkImage = document.querySelector('#preview-artwork-image');
const previewPlaceholder = document.querySelector('#preview-placeholder');
const uploadStatus = document.querySelector('#upload-status');
const previewFrame = document.querySelector('#preview-frame');
const previewStage = document.querySelector('#preview-stage');
const texturePreviewCanvas = document.querySelector('#texture-preview-canvas');
const texturePreviewContext = texturePreviewCanvas?.getContext('2d');
const selectedFrameName = document.querySelector('#selected-frame-name');
const artworkWidthInput = document.querySelector('#artwork-width');
const artworkHeightInput = document.querySelector('#artwork-height');
const artworkMatInput = document.querySelector('#artwork-mat');
const artworkMatRange = document.querySelector('#artwork-mat-range');
const previewMatField = document.querySelector('#preview-mat');
const previewWidthMeasure = document.querySelector('#preview-width-measure');
const previewHeightMeasure = document.querySelector('#preview-height-measure');
const previewSizeSummary = document.querySelector('#preview-size-summary');
const frameCodeField = document.querySelector('#frame-code');
const frameSpecField = document.querySelector('#frame-spec');
const uploadedFileNameField = document.querySelector('#uploaded-file-name');
let previewImageUrl = null;
let pendingOrderNotification = null;
let orderNotificationQueued = false;
// 每個框型的框條「剖面貼圖」：從 assets/frames/options 的實物轉角照片轉正後取出，
// 第 0 列是框的外緣、最後一列是靠作品的內緣（含小框的銀白內線），木紋沿著框條方向延伸。
const frameProfileIds = [
  '101-small-coffee', '101-small-teak', '101-small-red',
  '101-middle-red', '101-middle-coffee', '101-middle-teak',
  '101-large-coffee', '101-large-green', '101-large-red', '101-large-purple',
  '101-large-teak', '101-large-blue', '101-large-plain', '102-black'
];
const frameTextureSources = Object.fromEntries(frameProfileIds.map((id) => [id, `assets/frames/textures/${id}-profile.webp`]));
// 雕花框：2D 備援用的是同一張從實拍照整理出來的雕花貼圖
const carvedFrameIds = ['842-white', '842-silver', '842-gold', '705-blue', '705-gold', '802-gold', '802-silver', '704-gold'];
carvedFrameIds.forEach((id) => { frameTextureSources[id] = `assets/frames/textures/${id}-face-tile.webp`; });
const frameTextureRevision = '20261218-1';

// 小框的貼圖本身已含銀白內線；其餘框型由程式補上內緣的細邊與陰影。
const frameProfileHasLip = new Set(['101-small-coffee', '101-small-teak', '101-small-red']);
const frameBaseColors = {
  '101-small-coffee': '#463f3a', '101-small-teak': '#a2713f', '101-small-red': '#7e3a38',
  '101-middle-red': '#7a2219', '101-middle-coffee': '#1f140f', '101-middle-teak': '#9f4d24',
  '101-large-coffee': '#262427', '101-large-green': '#5f9a72', '101-large-red': '#6f3c3c',
  '101-large-purple': '#665a78', '101-large-teak': '#b07434', '101-large-blue': '#4f8186',
  '101-large-plain': '#efe08a', '102-black': '#0f0e0e', '842-white': '#e9e5da', '842-silver': '#aeb4b6', '842-gold': '#b9772c', '705-blue': '#b3bcc0', '705-gold': '#d9a326', '802-gold': '#c2a552', '802-silver': '#c9c7b8', '704-gold': '#b8912c'
};

const frameTextures = Object.fromEntries(Object.entries(frameTextureSources).map(([frame, source]) => {
  const texture = new Image();
  texture.decoding = 'async';
  texture.src = `${source}?v=${frameTextureRevision}`;
  return [frame, texture];
}));

const PREVIEW_SHADOW_PAD = 44;

function drawTexturedFramePreview() {
  // 3D 預覽（preview3d.js）載入後會接手畫面；這裡通知它跟著更新。
  window.guanmeiPreview3D?.sync();
  if (!previewFrame || !texturePreviewCanvas || !texturePreviewContext) return;

  const selected = document.querySelector('.frame-option.is-selected');
  const selectedFrame = selected?.dataset.frame;
  let frameTexture = frameTextures[selectedFrame];
  if (!frameTexture && window.guanmeiFrameIndex?.[selectedFrame]) {
    // 型錄款式數量多，貼圖選到才載入
    frameTexture = new Image();
    frameTexture.decoding = 'async';
    frameTexture.addEventListener('load', () => drawTexturedFramePreview());
    frameTexture.src = window.guanmeiGrainUrl(selectedFrame);
    frameTextures[selectedFrame] = frameTexture;
  }
  const usesRealTexture = Boolean(frameTexture?.complete && frameTexture.naturalWidth > 0);
  if (!usesRealTexture) {
    texturePreviewCanvas.hidden = true;
    previewFrame.classList.remove('is-texture-preview');
    return;
  }

  previewFrame.classList.add('is-texture-preview');
  const frameStyle = getComputedStyle(previewFrame);
  const width = previewFrame.offsetWidth;
  const height = previewFrame.offsetHeight;
  if (width < 1 || height < 1) return;
  const borderLeft = Number.parseFloat(frameStyle.borderLeftWidth) || 0;
  const borderTop = Number.parseFloat(frameStyle.borderTopWidth) || 0;

  // 畫布比框大一圈，讓掛在牆上的投影不會被切掉。
  const pad = PREVIEW_SHADOW_PAD;
  const cssWidth = width + pad * 2;
  const cssHeight = height + pad * 2;
  Object.assign(texturePreviewCanvas.style, {
    inset: 'auto',
    left: `${-borderLeft - pad}px`,
    top: `${-borderTop - pad}px`,
    width: `${cssWidth}px`,
    height: `${cssHeight}px`
  });

  const deviceScale = Math.min(window.devicePixelRatio || 1, 3);
  const canvasWidth = Math.round(cssWidth * deviceScale);
  const canvasHeight = Math.round(cssHeight * deviceScale);
  if (texturePreviewCanvas.width !== canvasWidth || texturePreviewCanvas.height !== canvasHeight) {
    texturePreviewCanvas.width = canvasWidth;
    texturePreviewCanvas.height = canvasHeight;
  }
  texturePreviewCanvas.hidden = false;

  const ctx = texturePreviewContext;
  ctx.setTransform(deviceScale, 0, 0, deviceScale, 0, 0);
  ctx.clearRect(0, 0, cssWidth, cssHeight);
  ctx.translate(pad, pad);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const frameSize = Math.max(9, Number.parseFloat(previewFrame.style.getPropertyValue('--frame-size')) || 18);
  const faceMm = Number(selected?.dataset.width) || 21;
  const depthMm = Number(selected?.dataset.height) || 14;
  const pxPerMm = frameSize / faceMm;
  const depth = Math.max(3, depthMm * pxPerMm);
  const base = frameBaseColors[selectedFrame] || window.guanmeiFrameIndex?.[selectedFrame]?.[5] || '#5a3a2e';
  const innerX = frameSize;
  const innerY = frameSize;
  const innerWidth = width - frameSize * 2;
  const innerHeight = height - frameSize * 2;

  // 1. 牆面投影：一層貼牆的接觸陰影，加一層依框厚度放大的柔和落影（光從左上方來）。
  ctx.save();
  ctx.fillStyle = base;
  ctx.shadowColor = 'rgba(38, 26, 17, .46)';
  ctx.shadowBlur = 12 + depth * 1.3;
  ctx.shadowOffsetX = depth * .22;
  ctx.shadowOffsetY = 6 + depth * .7;
  ctx.fillRect(0, 0, width, height);
  ctx.shadowColor = 'rgba(30, 20, 12, .42)';
  ctx.shadowBlur = 3;
  ctx.shadowOffsetX = .5;
  ctx.shadowOffsetY = 1.5;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  // 2. 作品：依作品比例完整放進框內，不拉伸、不變形。
  const matPx = Math.max(0, Number(previewFrame.dataset.matRatio) || 0) * innerWidth;
  ctx.fillStyle = matPx > 0 ? '#fbfaf6' : '#f6f3ec';
  ctx.fillRect(innerX, innerY, innerWidth, innerHeight);
  const artX = innerX + matPx;
  const artY = innerY + matPx;
  const artBoxWidth = Math.max(4, innerWidth - matPx * 2);
  const artBoxHeight = Math.max(4, innerHeight - matPx * 2);
  if (matPx > 0) {
    // 卡紙開窗：作品範圍底色略深，邊緣一圈細細的斜切線
    ctx.fillStyle = '#f1ede4';
    ctx.fillRect(artX, artY, artBoxWidth, artBoxHeight);
  }
  const hasArtwork = previewArtworkImage && !previewArtworkImage.hidden && previewArtworkImage.complete && previewArtworkImage.naturalWidth > 0;
  if (hasArtwork) {
    const imageRatio = previewArtworkImage.naturalWidth / previewArtworkImage.naturalHeight;
    const targetRatio = artBoxWidth / artBoxHeight;
    let drawWidth = artBoxWidth;
    let drawHeight = artBoxHeight;
    const fill = window.guanmeiFitMode === 'cover';
    if ((imageRatio > targetRatio) !== fill) drawHeight = artBoxWidth / imageRatio;
    else drawWidth = artBoxHeight * imageRatio;
    const drawX = artX + (artBoxWidth - drawWidth) / 2;
    const drawY = artY + (artBoxHeight - drawHeight) / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(artX, artY, artBoxWidth, artBoxHeight);
    ctx.clip();
    ctx.drawImage(previewArtworkImage, drawX, drawY, drawWidth, drawHeight);
    ctx.restore();
  } else {
    ctx.fillStyle = '#8c8175';
    ctx.textAlign = 'center';
    ctx.font = `500 ${Math.max(11, Math.min(15, innerWidth / 18))}px ${document.documentElement.classList.contains('gm-sans') ? '"Noto Sans TC", sans-serif' : '"Noto Serif TC", serif'}`;
    ctx.fillText('你的作品會顯示在這裡', width / 2, height / 2 - 2);
    ctx.font = `${Math.max(9, Math.min(10, innerWidth / 26))}px "Noto Sans TC", sans-serif`;
    ctx.fillStyle = '#9b9187';
    ctx.fillText('先上傳一張照片或作品圖', width / 2, height / 2 + 18);
  }

  if (matPx > 0) {
    ctx.strokeStyle = 'rgba(120, 104, 86, .38)';
    ctx.lineWidth = 1;
    ctx.strokeRect(artX + .5, artY + .5, artBoxWidth - 1, artBoxHeight - 1);
  }

  // 3. 框條厚度投在作品上的內陰影：上緣與左緣較深，下緣與右緣只有一點點。
  ctx.save();
  ctx.beginPath();
  ctx.rect(innerX, innerY, innerWidth, innerHeight);
  ctx.clip();
  const shadowReach = Math.min(Math.max(4, depth * .75), Math.min(innerWidth, innerHeight) / 4);
  const innerShadow = (x0, y0, x1, y1, alpha) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, `rgba(25, 17, 10, ${alpha})`);
    g.addColorStop(.35, `rgba(25, 17, 10, ${alpha * .35})`);
    g.addColorStop(1, 'rgba(25, 17, 10, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(innerX, innerY, innerWidth, innerHeight);
  };
  innerShadow(0, innerY, 0, innerY + shadowReach, .55);
  innerShadow(innerX, 0, innerX + shadowReach * .8, 0, .40);
  innerShadow(innerX + innerWidth, 0, innerX + innerWidth - shadowReach * .35, 0, .12);
  innerShadow(0, innerY + innerHeight, 0, innerY + innerHeight - shadowReach * .3, .10);
  // 玻璃的淡淡反光。
  const glass = ctx.createLinearGradient(innerX, innerY, innerX + innerWidth, innerY + innerHeight);
  glass.addColorStop(0, 'rgba(255,255,255,.10)');
  glass.addColorStop(.28, 'rgba(255,255,255,.02)');
  glass.addColorStop(.5, 'rgba(255,255,255,0)');
  glass.addColorStop(.62, 'rgba(255,255,255,.05)');
  glass.addColorStop(.7, 'rgba(255,255,255,0)');
  ctx.fillStyle = glass;
  ctx.fillRect(innerX, innerY, innerWidth, innerHeight);
  ctx.restore();

  // 4. 四支框條：45 度斜接，木紋沿各自方向延伸，外緣朝外。
  const textureScale = frameSize / frameTexture.naturalHeight;
  const pattern = ctx.createPattern(frameTexture, 'repeat-x');
  const sides = [
    { // 上
      points: [[0, 0], [width, 0], [width - frameSize, frameSize], [frameSize, frameSize]],
      origin: [0, 0], rotation: 0, length: width, offset: .13, light: 'rgba(255, 250, 240, .07)'
    },
    { // 右
      points: [[width, 0], [width, height], [width - frameSize, height - frameSize], [width - frameSize, frameSize]],
      origin: [width, 0], rotation: Math.PI / 2, length: height, offset: .58, light: 'rgba(0, 0, 0, .10)'
    },
    { // 下
      points: [[width, height], [0, height], [frameSize, height - frameSize], [width - frameSize, height - frameSize]],
      origin: [width, height], rotation: Math.PI, length: width, offset: .31, light: 'rgba(0, 0, 0, .17)'
    },
    { // 左
      points: [[0, height], [0, 0], [frameSize, frameSize], [frameSize, height - frameSize]],
      origin: [0, height], rotation: -Math.PI / 2, length: height, offset: .82, light: 'rgba(255, 250, 240, .02)'
    }
  ];
  const tracePolygon = (points) => {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    points.slice(1).forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.closePath();
  };
  sides.forEach((side) => {
    ctx.save();
    tracePolygon(side.points);
    ctx.clip();
    ctx.fillStyle = base;
    ctx.fillRect(-1, -1, width + 2, height + 2);
    ctx.save();
    ctx.translate(side.origin[0], side.origin[1]);
    ctx.rotate(side.rotation);
    ctx.scale(textureScale, textureScale);
    const tileWidth = frameTexture.naturalWidth;
    ctx.translate(-tileWidth * side.offset, 0);
    ctx.fillStyle = pattern || base;
    ctx.fillRect(0, 0, (side.length / textureScale) + tileWidth * 2, frameTexture.naturalHeight);
    ctx.restore();
    // 各邊受光不同：上、左亮，右、下暗，像門市照片裡的實物。
    ctx.fillStyle = side.light;
    ctx.fillRect(-1, -1, width + 2, height + 2);
    ctx.restore();
  });

  // 5. 斜接縫：一條細暗線加一點反光。
  const miters = [
    [[0, 0], [frameSize, frameSize]],
    [[width, 0], [width - frameSize, frameSize]],
    [[width, height], [width - frameSize, height - frameSize]],
    [[0, height], [frameSize, height - frameSize]]
  ];
  ctx.save();
  ctx.lineCap = 'round';
  miters.forEach(([a, b]) => {
    ctx.strokeStyle = 'rgba(12, 6, 3, .42)';
    ctx.lineWidth = .9;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 248, 235, .10)';
    ctx.lineWidth = .6;
    ctx.beginPath(); ctx.moveTo(a[0] + .8, a[1]); ctx.lineTo(b[0] + .8, b[1]); ctx.stroke();
  });
  ctx.restore();

  // 6. 外緣倒角：最外圈一條暗邊，上、左再壓一條細亮線。
  ctx.save();
  ctx.strokeStyle = 'rgba(15, 9, 5, .62)';
  ctx.lineWidth = 1;
  ctx.strokeRect(.5, .5, width - 1, height - 1);
  ctx.strokeStyle = 'rgba(255, 250, 240, .20)';
  ctx.beginPath();
  ctx.moveTo(1.5, height - 2); ctx.lineTo(1.5, 1.5); ctx.lineTo(width - 2, 1.5);
  ctx.stroke();
  ctx.restore();

  // 7. 內緣：門市照片裡 101、102 框靠作品那一圈都有一道銀白色的內線。
  //    小框的貼圖已經含這道線；其他框型依實際約 1.8 mm 的寬度畫上去。
  ctx.save();
  if (!frameProfileHasLip.has(selectedFrame)) {
    const lip = Math.max(1.6, 1.8 * pxPerMm);
    const ringPath = (grow) => {
      ctx.beginPath();
      ctx.rect(innerX - grow, innerY - grow, innerWidth + grow * 2, innerHeight + grow * 2);
      ctx.rect(innerX, innerY, innerWidth, innerHeight);
    };
    // 銀白內線（上、左稍亮，下、右稍暗）
    ringPath(lip);
    const lipShade = ctx.createLinearGradient(innerX - lip, innerY - lip, innerX + innerWidth + lip, innerY + innerHeight + lip);
    lipShade.addColorStop(0, '#f7f6f1');
    lipShade.addColorStop(.5, '#e3e4e0');
    lipShade.addColorStop(1, '#b9bcba');
    ctx.fillStyle = lipShade;
    ctx.fill('evenodd');
    // 內線外側與框面交界的細暗縫
    ctx.strokeStyle = 'rgba(15, 9, 5, .55)';
    ctx.lineWidth = .8;
    ctx.strokeRect(innerX - lip - .4, innerY - lip - .4, innerWidth + lip * 2 + .8, innerHeight + lip * 2 + .8);
    // 內線中間一道很細的灰線，讓它像照片裡有階梯的銀邊
    if (lip >= 2.6) {
      ctx.strokeStyle = 'rgba(90, 92, 90, .45)';
      ctx.lineWidth = .6;
      const mid = lip * .45;
      ctx.strokeRect(innerX - mid, innerY - mid, innerWidth + mid * 2, innerHeight + mid * 2);
    }
  }
  ctx.strokeStyle = 'rgba(20, 12, 6, .6)';
  ctx.lineWidth = .8;
  ctx.strokeRect(innerX + .4, innerY + .4, innerWidth - .8, innerHeight - .8);
  ctx.restore();
}

Object.values(frameTextures).forEach((texture) => texture.addEventListener('load', drawTexturedFramePreview));
let fitArtworkSizeOnLoad = false;
previewArtworkImage?.addEventListener('load', () => {
  // 第一次載入照片時，保留目前的寬度，把高度換成照片本身的比例，
  // 讓框內開口跟照片一樣比例，照片不會被拉伸也不會留大片空白。
  if (fitArtworkSizeOnLoad && document.querySelector('.preview-workspace.pv3 .frame-picker.is-standard')) {
    // 新版排版：制式尺寸是固定的，上傳照片不改尺寸，照片放進這個尺寸裡
    fitArtworkSizeOnLoad = false;
    if (uploadStatus) uploadStatus.textContent += '　制式尺寸固定不變，照片會放進這個尺寸裡。';
    updatePreviewDimensions();
    return;
  }
  if (fitArtworkSizeOnLoad && artworkWidthInput && artworkHeightInput && previewArtworkImage.naturalWidth > 0) {
    fitArtworkSizeOnLoad = false;
    const widthCm = clampArtworkDimension(artworkWidthInput, 40);
    const ratio = previewArtworkImage.naturalHeight / previewArtworkImage.naturalWidth;
    const fittedHeight = Math.min(200, Math.max(5, Math.round(widthCm * ratio * 10) / 10));
    artworkHeightInput.value = String(fittedHeight);
    if (uploadStatus) uploadStatus.textContent += `　已依照片比例把高度設為 ${formatCentimeters(fittedHeight)} cm，可再自行修改。`;
    updatePreviewDimensions();
    return;
  }
  drawTexturedFramePreview();
});

menuButton?.addEventListener('click', () => {
  const isOpen = mainNav.classList.toggle('open');
  menuButton.classList.toggle('open', isOpen);
  menuButton.setAttribute('aria-expanded', String(isOpen));
});

mainNav?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
  mainNav.classList.remove('open');
  menuButton?.classList.remove('open');
  menuButton?.setAttribute('aria-expanded', 'false');
}));

// 帶著選好的案例或項目前往詢價單；分頁版會切到「詢價」那一頁
function goToOrder() {
  if (location.hash === '#order') document.querySelector('#order').scrollIntoView({ behavior: 'smooth', block: 'start' });
  else location.hash = 'order';
}

document.querySelectorAll('.case-card').forEach((card) => {
  card.querySelector('button').addEventListener('click', () => {
    const reference = card.dataset.reference;
    if (referenceField) referenceField.value = reference;
    if (referenceNote && referenceName) {
      referenceName.textContent = reference;
      referenceNote.hidden = false;
    }
    goToOrder();
  });
});

document.querySelectorAll('[data-order-type]').forEach((card) => {
  card.addEventListener('click', () => {
    const itemType = card.dataset.orderType;
    const matchingChoice = document.querySelector(`input[name="itemType"][value="${itemType}"]`);
    if (matchingChoice) matchingChoice.checked = true;
    // 先帶客人去看這個項目的案例；詢價單裡的項目也先幫忙選好
    if (window.guanmeiCases) window.guanmeiCases.show(itemType, card.querySelector('b')?.textContent);
    else goToOrder();
  });
});

function selectFrame(button) {
  if (!button || !previewFrame) return;
  document.querySelectorAll('.frame-option').forEach((option) => {
    const isSelected = option === button;
    option.classList.toggle('is-selected', isSelected);
    option.setAttribute('aria-pressed', String(isSelected));
  });
  const { frame, code, width, height, spec } = button.dataset;
  previewFrame.dataset.frame = frame;
  if (selectedFrameName) selectedFrameName.textContent = code;
  if (texturePreviewCanvas) texturePreviewCanvas.setAttribute('aria-label', `${code} 真實框條即時預覽`);
  if (frameCodeField) frameCodeField.value = code;
  if (frameSpecField) frameSpecField.value = spec || `W${width} × H${height} mm`;
  updatePreviewDimensions();
}

document.querySelectorAll('.frame-option').forEach((button) => {
  button.addEventListener('click', () => selectFrame(button));
});

function clampArtworkDimension(input, fallback) {
  const value = Number(input?.value);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(200, Math.max(5, value));
}

// 框內留白（卡紙）每邊寬度，公分；0 代表作品直接貼到框邊
function currentMatCm() {
  const value = Number(artworkMatInput?.value);
  if (!Number.isFinite(value)) return 0;
  return Math.min(30, Math.max(0, value));
}

function formatCentimeters(value) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function updatePreviewDimensions() {
  if (!previewFrame || !previewStage) return;

  const selected = document.querySelector('.frame-option.is-selected');
  if (!selected) return;

  const artworkWidth = clampArtworkDimension(artworkWidthInput, 40);
  const artworkHeight = clampArtworkDimension(artworkHeightInput, 30);
  const frameFaceWidth = Number(selected.dataset.width) / 10;
  const mat = currentMatCm();
  const outerWidth = artworkWidth + mat * 2 + frameFaceWidth * 2;
  const outerHeight = artworkHeight + mat * 2 + frameFaceWidth * 2;
  previewFrame.dataset.matRatio = String(mat / (artworkWidth + mat * 2));
  if (previewMatField) previewMatField.value = mat > 0 ? `每邊 ${formatCentimeters(mat)} cm（作品 ${formatCentimeters(artworkWidth)} × ${formatCentimeters(artworkHeight)} cm）` : '';
  const stageRect = previewStage.getBoundingClientRect();
  const maxWidth = Math.max(160, stageRect.width - 76);
  const maxHeight = Math.max(170, stageRect.height - 50);
  const scale = Math.min(maxWidth / outerWidth, maxHeight / outerHeight);
  const borderWidth = Math.max(9, Math.round(frameFaceWidth * scale));

  previewFrame.style.width = `${Math.round(outerWidth * scale)}px`;
  previewFrame.style.height = `${Math.round(outerHeight * scale)}px`;
  previewFrame.style.setProperty('--frame-size', `${borderWidth}px`);

  const widthText = `成品寬約 ${formatCentimeters(outerWidth)} cm`;
  const heightText = `成品高約 ${formatCentimeters(outerHeight)} cm`;
  if (previewWidthMeasure) previewWidthMeasure.textContent = widthText;
  if (previewHeightMeasure) previewHeightMeasure.textContent = heightText;
  if (previewSizeSummary) {
    previewSizeSummary.textContent = `作品 ${formatCentimeters(artworkWidth)} × ${formatCentimeters(artworkHeight)} cm${mat > 0 ? ` · 留白每邊 ${formatCentimeters(mat)} cm` : ''} · 成品約 ${formatCentimeters(outerWidth)} × ${formatCentimeters(outerHeight)} cm`;
  }
  drawTexturedFramePreview();
}

artworkMatRange?.addEventListener('input', () => {
  if (artworkMatInput) artworkMatInput.value = artworkMatRange.value;
  updatePreviewDimensions();
  document.dispatchEvent(new CustomEvent('guanmei:mat-change'));
});
artworkMatInput?.addEventListener('input', () => {
  if (artworkMatRange) artworkMatRange.value = String(Math.min(15, currentMatCm()));
  document.dispatchEvent(new CustomEvent('guanmei:mat-change'));
});

[artworkWidthInput, artworkHeightInput, artworkMatInput].forEach((input) => {
  input?.addEventListener('input', updatePreviewDimensions);
  input?.addEventListener('change', updatePreviewDimensions);
});

document.querySelectorAll('.frame-filter-button').forEach((filterButton) => {
  filterButton.addEventListener('click', () => {
    const { frameFilter } = filterButton.dataset;
    document.querySelectorAll('.frame-filter-button').forEach((button) => {
      const isActive = button === filterButton;
      button.classList.toggle('is-active', isActive);
      button.setAttribute('aria-selected', String(isActive));
    });

    const options = [...document.querySelectorAll('.frame-option')];
    options.forEach((option) => {
      option.hidden = option.dataset.category !== frameFilter;
    });
    document.dispatchEvent(new CustomEvent('guanmei:frame-filter'));

    const selected = document.querySelector('.frame-option.is-selected');
    if (selected?.hidden) {
      selectFrame(options.find((option) => option.dataset.category === frameFilter));
    }
  });
});

artworkUpload?.addEventListener('change', () => {
  const [file] = artworkUpload.files;
  if (!file) return;
  if (previewImageUrl) URL.revokeObjectURL(previewImageUrl);
  previewImageUrl = URL.createObjectURL(file);
  fitArtworkSizeOnLoad = true;
  previewArtworkImage.src = previewImageUrl;
  previewArtworkImage.hidden = false;
  previewPlaceholder.hidden = true;
  if (uploadStatus) uploadStatus.textContent = `已載入：${file.name}（僅在這台裝置上預覽）`;
  if (uploadedFileNameField) uploadedFileNameField.value = file.name;
});

function createQuoteNumber() {
  const now = new Date();
  const date = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('');
  const serial = String(Math.floor(1000 + Math.random() * 9000));
  return `GM-${date}-${serial}`;
}

function createLineOrderMessage(quote, data) {
  const row = (label, value) => `${label}：${value || '未填寫'}`;
  return [
    data.orderType ? `【冠美相框｜${data.orderType}】` : '【冠美相框｜客製裝裱詢價】',
    `${data.orderType ? '訂單' : '詢價'}編號：${quote}`,
    '',
    row('姓名', data.name),
    row('電話', data.phone),
    row('Email', data.email),
    '',
    ...(data.orderType ? [] : [row('裝裱項目', data.itemType), row('喜好風格', data.style)]),
    ...(data.cartSummary
      ? ['訂購清單：', data.cartSummary]
      : [
        row('選擇框型', data.frameCode),
        row('框條規格', data.frameSpec),
        row('作品尺寸', data.size),
        ...(data.previewMat ? [`預覽留白：${data.previewMat}`] : [])
      ]),
    row('取件方式', data.delivery),
    ...(data.orderType ? [] : [row('參考案例', data.reference), row('預覽圖片檔名', data.uploadedFileName)]),
    '',
    row('補充需求', data.note),
    '',
    data.orderType ? '（由冠美相框網站訂單帶入）' : '（由冠美相框網站詢價單帶入）'
  ].join('\n');
}

function createLineOrderUrl(message) {
  return `https://line.me/R/oaMessage/%40gmgm/?${encodeURIComponent(message)}`;
}

function queueOrderNotification() {
  if (!pendingOrderNotification || orderNotificationQueued || !orderNotificationEndpoint) return;

  const requestBody = JSON.stringify({
    ...pendingOrderNotification,
    source: 'guanmei-website',
    submitAction: 'send_to_official_line'
  });
  const requestBlob = new Blob([requestBody], { type: 'text/plain;charset=UTF-8' });
  let queued = false;

  if (navigator.sendBeacon) queued = navigator.sendBeacon(orderNotificationEndpoint, requestBlob);
  if (!queued) {
    fetch(orderNotificationEndpoint, {
      method: 'POST',
      mode: 'no-cors',
      keepalive: true,
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: requestBody
    }).catch(() => {
      // 客人已開啟官方 LINE，不以背景通知失敗打斷詢價流程。
    });
  }

  orderNotificationQueued = true;
  if (lineSendNote) lineSendNote.textContent = '詢價資料已同步通知冠美；請在 LINE 完成送出，方便我們一對一回覆。';
}

sendOrderLineButton?.addEventListener('click', queueOrderNotification);

form?.addEventListener('submit', (event) => {
  event.preventDefault();
  const quote = createQuoteNumber();
  const data = Object.fromEntries(new FormData(form).entries());
  const requests = JSON.parse(localStorage.getItem('guanmei-quote-requests') || '[]');
  requests.push({ quote, submittedAt: new Date().toISOString(), ...data });
  localStorage.setItem('guanmei-quote-requests', JSON.stringify(requests));
  pendingOrderNotification = { quote, submittedAt: new Date().toISOString(), ...data };
  orderNotificationQueued = false;
  quoteNumber.textContent = quote;
  if (sendOrderLineButton) sendOrderLineButton.href = createLineOrderUrl(createLineOrderMessage(quote, data));
  if (lineSendNote) lineSendNote.textContent = '若尚未加入好友，LINE 會先請你加入冠美相框；請再於 LINE 完成送出，方便我們一對一回覆。';
  form.hidden = true;
  success.hidden = false;
  success.focus?.();
});

newOrderButton?.addEventListener('click', () => {
  form.reset();
  if (referenceField) referenceField.value = '';
  if (referenceNote) referenceNote.hidden = true;
  pendingOrderNotification = null;
  orderNotificationQueued = false;
  document.querySelector('.frame-filter-button[data-frame-filter="plain"]')?.click();
  selectFrame(document.querySelector('.frame-option[data-frame="101-small-red"]'));
  success.hidden = true;
  form.hidden = false;
  form.querySelector('input[name="name"]').focus();
});

window.addEventListener('resize', updatePreviewDimensions);
requestAnimationFrame(updatePreviewDimensions);
