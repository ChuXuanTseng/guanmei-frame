// 框型預覽五步驟排版（pv3）：只在頁面上有 .preview-workspace.pv3 時執行。
(() => {
  const workspace = document.querySelector('.preview-workspace.pv3');
  const side = workspace?.querySelector('.preview-side');
  if (!workspace || !side) return;
  const picker = side.querySelector('.frame-picker');
  const widthInput = document.querySelector('#artwork-width');
  const heightInput = document.querySelector('#artwork-height');
  const matInput = document.querySelector('#artwork-mat');
  const matRange = document.querySelector('#artwork-mat-range');
  const upload = document.querySelector('#artwork-upload');
  const image = document.querySelector('#preview-artwork-image');
  const fileNameField = document.querySelector('#uploaded-file-name');
  const stage = document.querySelector('#preview-stage');
  const num = (value) => String(Math.round(Number(value) * 10) / 10);
  const el = (tag, className, html) => { const node = document.createElement(tag); if (className) node.className = className; if (html) node.innerHTML = html; return node; };
  const redraw = () => { window.dispatchEvent(new Event('resize')); window.guanmeiPreview3D?.sync?.(); };

  // 步驟標題
  [['1', '上傳作品', '沒有照片也可以先往下選'], ['2', '作品尺寸', ''], ['3', '框款和顏色', ''], ['4', '留白', ''], ['5', '確認後加入清單', '']].forEach(([step, title, hint]) => {
    const heading = el('h3', 'pv3-h', `<i>${step}</i><span>${title}</span>${hint ? `<small>${hint}</small>` : ''}`);
    heading.dataset.step = step;
    side.append(heading);
  });

  // 1 示意圖：在這台裝置上畫一張，不用下載任何檔案
  const sample = el('button', 'pv3-sample', '先用示意圖試試');
  sample.type = 'button';
  side.append(sample);
  sample.addEventListener('click', () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200; canvas.height = 800;
    const c = canvas.getContext('2d');
    const sky = c.createLinearGradient(0, 0, 0, 800);
    sky.addColorStop(0, '#f3d9b8'); sky.addColorStop(.55, '#e9b48f'); sky.addColorStop(1, '#c98567');
    c.fillStyle = sky; c.fillRect(0, 0, 1200, 800);
    c.fillStyle = '#fbeed8'; c.beginPath(); c.arc(860, 300, 90, 0, Math.PI * 2); c.fill();
    [['#a56a55', 560, 0.9], ['#7d5247', 640, 1.3], ['#4f3a36', 720, 1.8]].forEach(([color, base, k], index) => {
      c.fillStyle = color; c.beginPath(); c.moveTo(0, 800);
      for (let x = 0; x <= 1200; x += 20) c.lineTo(x, base - Math.sin(x / 190 * k + index * 2) * 60 - Math.sin(x / 70 + index) * 14);
      c.lineTo(1200, 800); c.closePath(); c.fill();
    });
    canvas.toBlob((blob) => {
      if (!blob || !upload) return;
      try {
        const data = new DataTransfer();
        data.items.add(new File([blob], '示意圖.png', { type: 'image/png' }));
        upload.files = data.files;
        upload.dispatchEvent(new Event('change', { bubbles: true }));
        if (fileNameField) fileNameField.value = '';
      } catch (error) { /* 舊瀏覽器不支援就不放示意圖 */ }
    }, 'image/png');
  });

  // 2 直放／橫放
  const orient = el('div', 'pv3-orient', '<span>方向</span><span class="pv3-seg" role="group" aria-label="作品方向"><button type="button" data-orient="portrait">直放</button><button type="button" data-orient="landscape">橫放</button></span>');
  side.append(orient);
  orient.addEventListener('click', (event) => {
    const value = event.target.closest('button')?.dataset.orient;
    if (!value) return;
    window.guanmeiOrientation = value;
    if (picker?.classList.contains('is-standard')) window.guanmeiStandardRefresh?.();
    else if (widthInput && heightInput) {
      const w = Number(widthInput.value), h = Number(heightInput.value);
      if ((value === 'landscape') !== (w > h) && w !== h) { widthInput.value = h; heightInput.value = w; widthInput.dispatchEvent(new Event('input', { bubbles: true })); }
    }
    refreshSoon();
  });
  const more = side.querySelector('.standard-more');
  if (more) more.innerHTML = '切換至特殊尺寸<span>→</span>';

  // 3 詳細規格
  const spec = el('details', 'pv3-spec', '<summary>詳細規格</summary><p></p>');
  side.append(spec);

  // 4 留白
  const mat = el('div', 'pv3-mat', '<svg viewBox="0 0 92 70" aria-hidden="true"><rect x="1" y="1" width="90" height="68" fill="#b98a5e" stroke="#8a623d"/><rect x="9" y="9" width="74" height="52" fill="#fbfaf6" stroke="#cdbfae"/><rect x="21" y="19" width="50" height="32" fill="#d9c4ad"/><text x="46" y="38" text-anchor="middle" font-size="8" fill="#5d5248">作品</text><text x="46" y="16.5" text-anchor="middle" font-size="6.5" fill="#8b8075">留白</text></svg><p></p>');
  const matNone = el('button', 'pv3-mat-none', '不留白');
  matNone.type = 'button';
  const fit = el('div', 'pv3-fit', '<span>照片顯示方式</span><span class="pv3-seg" role="group" aria-label="照片顯示方式"><button type="button" data-fit="contain">完整顯示</button><button type="button" data-fit="cover">填滿（會裁到邊）</button></span><p>照片比例和作品尺寸不同時，完整顯示會留下空白；這只是預覽，實際怎麼裝由門市和你確認。</p>');
  fit.hidden = true;
  side.append(mat, matNone, fit);
  const setMat = (value) => { if (!matRange) return; matRange.value = value; matRange.dispatchEvent(new Event('input', { bubbles: true })); };
  matNone.addEventListener('click', () => { setMat(0); refreshSoon(); });
  fit.addEventListener('click', (event) => {
    const value = event.target.closest('button')?.dataset.fit;
    if (!value) return;
    window.guanmeiFitMode = value === 'cover' ? 'cover' : '';
    redraw();
    refreshSoon();
  });

  // 5 確認
  const summary = el('dl', 'pv3-summary');
  const after = el('p', 'pv3-after', '加入清單還不是下單；加入後再按「填聯絡資料並送出」。');
  side.append(summary, after);

  // 手機：放大預覽
  const big = el('button', 'pv3-big', '放大預覽');
  big.type = 'button';
  stage?.after(big);
  big.addEventListener('click', () => {
    const on = workspace.classList.toggle('is-big');
    big.textContent = on ? '縮小預覽' : '放大預覽';
    setTimeout(redraw, 30);
  });
  const intro = document.querySelector('.preview-section .preview-heading p');
  const finalNumber = side.querySelector('.pv3-h[data-step="5"] i');
  const disclaimer = workspace.querySelector('.preview-disclaimer');
  if (disclaimer) disclaimer.textContent = '可拖曳轉動看厚度；＋／－只是放大預覽看細節，不會改變尺寸。實際色澤與尺寸以門市樣品和報價為準。';

  function refresh() {
    const standard = !!picker?.classList.contains('is-standard');
    side.classList.toggle('is-std', standard);
    finalNumber.textContent = standard ? '4' : '5';
    if (intro) intro.textContent = `照 1 到 ${finalNumber.textContent} 的順序選，預覽會馬上跟著變。每一步都可以隨時回頭改。`;
    if (standard && Number(matInput?.value) > 0) setMat(0);
    const selected = side.querySelector('.frame-option.is-selected');
    const w = Number(widthInput?.value) || 0, h = Number(heightInput?.value) || 0, m = standard ? 0 : (Number(matInput?.value) || 0);
    const face = (Number(selected?.dataset.width) || 0) / 10;
    const landscape = w > h;
    orient.querySelectorAll('button').forEach((button) => button.setAttribute('aria-pressed', String((button.dataset.orient === 'landscape') === landscape)));
    if (w !== h) window.guanmeiOrientation = landscape ? 'landscape' : 'portrait';
    matNone.setAttribute('aria-pressed', String(m === 0));
    fit.hidden = !(image && !image.hidden && image.naturalWidth > 0);
    fit.querySelectorAll('button').forEach((button) => button.setAttribute('aria-pressed', String((button.dataset.fit === 'cover') === (window.guanmeiFitMode === 'cover'))));
    if (selected) spec.querySelector('p').textContent = `${selected.dataset.code}：框面寬 ${selected.dataset.width} mm、框條厚 ${selected.dataset.height} mm。`;
    const outer = `${num(w + m * 2 + face * 2)} × ${num(h + m * 2 + face * 2)} 公分`;
    mat.querySelector('p').innerHTML = `<b>作品尺寸</b> ${num(w)} × ${num(h)} 公分<br><b>留白</b> ${m > 0 ? `每邊 ${num(m)} 公分` : '不留白'}<br><b>含框外尺寸</b> 約 ${outer}`;
    const item = window.guanmeiCart?.current?.();
    const price = item?.price ? `${item.price} 元（制式尺寸）` : '待報價（送出後由門市用 LINE 報價）';
    summary.innerHTML = '';
    [['作品尺寸', `${num(w)} × ${num(h)} 公分・${w === h ? '正方' : landscape ? '橫放' : '直放'}`], ['框款顏色', selected?.dataset.code || '尚未選擇'], ...(standard ? [] : [['留白', m > 0 ? `每邊 ${num(m)} 公分` : '不留白']]), ['含框外尺寸', `約 ${outer}`], ['價格', price]].forEach(([label, value], index, all) => {
      const dt = document.createElement('dt'); dt.textContent = label;
      const dd = document.createElement('dd'); dd.textContent = value;
      if (index === all.length - 1) dd.className = 'pv3-price';
      summary.append(dt, dd);
    });
  }
  let timer = 0;
  function refreshSoon() { clearTimeout(timer); timer = setTimeout(refresh, 40); }
  ['click', 'input', 'change'].forEach((type) => workspace.addEventListener(type, refreshSoon));
  image?.addEventListener('load', refreshSoon);
  document.addEventListener('guanmei:mat-change', refreshSoon);
  setTimeout(refresh, 0);
  setTimeout(refresh, 400);
})();
