// 冠美相框｜型錄框條清單、型號搜尋與「看細節」放大檢視。
// 這個檔案要排在 script.js 前面：先把型錄款式的按鈕放進選框區，script.js 再一起綁定點選。
(() => {
  const REV = '20261218-catalog1';
  const list = window.GUANMEI_FRAMES || [];
  const index = Object.fromEntries(list.map((row) => [row[0], row]));
  window.guanmeiFrameIndex = index;
  window.guanmeiGrainUrl = (id) => `assets/frames/grain/${id}-grain.jpg?v=${REV}`;

  const options = document.querySelector('.frame-options');
  if (!options) return;

  // 1. 型錄款式的按鈕（縮圖捲到才載入）
  const activeFilter = document.querySelector('.frame-filter-button.is-active')?.dataset.frameFilter || 'plain';
  const html = list.map(([id, name, w, h, cat]) => {
    const category = cat === 'c' ? 'carved' : 'plain';
    const kind = cat === 'c' ? '雕花框' : '框';
    return `<button class="frame-option" type="button" data-category="${category}" data-frame="${id}" data-code="${name}" data-width="${w}" data-height="${h}" aria-pressed="false"${category === activeFilter ? '' : ' hidden'}><img class="frame-option-image" src="assets/frames/options/${id}.webp?v=${REV}" alt="${name} ${kind}" loading="lazy" decoding="async" width="960" height="592" /><span class="frame-option-info"><b>${name}</b><small>W${w} · H${h} mm</small></span></button>`;
  }).join('');
  options.insertAdjacentHTML('beforeend', html);

  // 2. 型號搜尋
  const tools = document.createElement('div');
  tools.className = 'frame-tools';
  tools.innerHTML = '<label class="frame-search"><span>找型號</span><input id="frame-search" type="search" inputmode="search" autocomplete="off" placeholder="例如 339、842" aria-label="輸入型號篩選框型" /></label><p class="frame-count" id="frame-count" aria-live="polite"></p>';
  options.before(tools);
  const searchInput = tools.querySelector('#frame-search');
  const countText = tools.querySelector('#frame-count');
  const normalize = (text) => text.toLowerCase().replace(/[\s・]/g, '');
  function applySearch() {
    const query = normalize(searchInput.value);
    let shown = 0;
    let elsewhere = 0;
    options.querySelectorAll('.frame-option').forEach((option) => {
      const hit = !query || normalize(option.dataset.code).includes(query);
      option.classList.toggle('is-search-miss', !hit);
      if (hit && !option.hidden) shown += 1;
      if (hit && option.hidden) elsewhere += 1;
    });
    if (!query) countText.textContent = `共 ${shown} 款，可上下捲動`;
    else if (shown) countText.textContent = `符合 ${shown} 款`;
    else countText.textContent = elsewhere ? `這個分類沒有，另一個分類有 ${elsewhere} 款` : '找不到這個型號';
    options.scrollTop = 0;
  }
  searchInput.addEventListener('input', applySearch);
  document.addEventListener('guanmei:frame-filter', applySearch);
  applySearch();

  // 3. 看細節：把實拍的框角照片放大來看
  const nameEl = document.querySelector('#selected-frame-name');
  const openButton = document.querySelector('#frame-detail-button');
  if (!openButton) return;
  const box = document.createElement('div');
  box.className = 'frame-lightbox';
  box.hidden = true;
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', '框條細節放大檢視');
  box.innerHTML = '<div class="frame-lightbox-bar"><p><b id="frame-lightbox-name"></b><small id="frame-lightbox-spec"></small></p><div class="frame-lightbox-actions"><button type="button" data-zoom="out" aria-label="縮小">－</button><button type="button" data-zoom="in" aria-label="放大">＋</button><button type="button" data-close aria-label="關閉">✕</button></div></div><div class="frame-lightbox-view"><img alt="" draggable="false" /></div><p class="frame-lightbox-hint">實拍框角照片。點一下放大，拖曳移動，看木紋和雕花</p>';
  document.body.append(box);
  const view = box.querySelector('.frame-lightbox-view');
  const image = box.querySelector('img');
  const levels = [1, 2, 3.5];
  let level = 0;
  let lastFocus = null;

  function setZoom(next, fx = 0.5, fy = 0.5) {
    const before = { w: view.scrollWidth, h: view.scrollHeight, x: view.scrollLeft, y: view.scrollTop };
    const px = (before.x + view.clientWidth * fx) / before.w;
    const py = (before.y + view.clientHeight * fy) / before.h;
    level = Math.max(0, Math.min(levels.length - 1, next));
    image.style.width = `${levels[level] * 100}%`;
    box.classList.toggle('is-zoomed', level > 0);
    view.scrollLeft = px * view.scrollWidth - view.clientWidth * fx;
    view.scrollTop = py * view.scrollHeight - view.clientHeight * fy;
  }
  function open() {
    const selected = document.querySelector('.frame-option.is-selected');
    if (!selected) return;
    const id = selected.dataset.frame;
    const thumb = selected.querySelector('img')?.getAttribute('src') || '';
    image.onerror = () => { image.onerror = null; image.src = thumb; };
    image.src = `assets/frames/detail/${id}.webp?v=${REV}`;
    image.alt = `${selected.dataset.code} 實拍框角`;
    box.querySelector('#frame-lightbox-name').textContent = selected.dataset.code;
    box.querySelector('#frame-lightbox-spec').textContent = `面寬 ${selected.dataset.width} mm · 厚 ${selected.dataset.height} mm`;
    lastFocus = document.activeElement;
    box.hidden = false;
    document.documentElement.classList.add('has-frame-lightbox');
    setZoom(0);
    box.querySelector('[data-close]').focus();
  }
  function close() {
    box.hidden = true;
    document.documentElement.classList.remove('has-frame-lightbox');
    lastFocus?.focus?.();
  }
  openButton.addEventListener('click', open);
  box.querySelector('[data-close]').addEventListener('click', close);
  box.querySelector('[data-zoom="in"]').addEventListener('click', () => setZoom(level + 1));
  box.querySelector('[data-zoom="out"]').addEventListener('click', () => setZoom(level - 1));
  document.addEventListener('keydown', (event) => {
    if (box.hidden) return;
    if (event.key === 'Escape') close();
    if (event.key === 'Tab') {
      const buttons = [...box.querySelectorAll('button')];
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
  // 滑鼠：拖曳移動；沒有拖動的點擊就放大（放到最大再點一下回到全圖）
  let drag = null;
  view.addEventListener('pointerdown', (event) => {
    drag = { x: event.clientX, y: event.clientY, left: view.scrollLeft, top: view.scrollTop, moved: false, mouse: event.pointerType === 'mouse' };
  });
  view.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 6) drag.moved = true;
    if (drag.mouse && drag.moved) { view.scrollLeft = drag.left - dx; view.scrollTop = drag.top - dy; }
  });
  const end = (event) => {
    if (!drag) return;
    const wasDrag = drag.moved;
    drag = null;
    if (wasDrag || event.type !== 'pointerup') return;
    if (event.target === view && level === 0) { close(); return; }
    const r = view.getBoundingClientRect();
    const fx = (event.clientX - r.left) / r.width;
    const fy = (event.clientY - r.top) / r.height;
    setZoom(level === levels.length - 1 ? 0 : level + 1, fx, fy);
  };
  view.addEventListener('pointerup', end);
  view.addEventListener('pointercancel', end);
  view.addEventListener('pointerleave', () => { if (drag?.mouse) drag = null; });
  // 換了框型就更新按鈕說明
  const label = () => { openButton.setAttribute('aria-label', `看 ${nameEl?.textContent || ''} 的細節`); };
  if (nameEl) new MutationObserver(label).observe(nameEl, { childList: true, characterData: true, subtree: true });
  label();
})();
