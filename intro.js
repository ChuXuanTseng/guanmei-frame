// 開場動畫：網站一打開，實作案例一張一張掛上來，最後出現「冠美相框」，右上角可以跳過。
// 用法：在 <head> 放 <link rel="stylesheet" href="intro.css"> 和 <script src="intro.js"></script>（不要加 defer）。
// 只在首頁播、同一次瀏覽只播一次；裝置設定「減少動態效果」時不播。
// <script data-intro="always"> 或網址加 ?intro=1 會每次都播（預覽頁用）。
(function () {
  var root = document.documentElement;
  var script = document.currentScript;
  var query = location.search;
  var always = (script && script.getAttribute('data-intro') === 'always') || /[?&]intro=1(&|$)/.test(query);
  var hold = (query.match(/[?&]introHold=(wall|brand)(&|$)/) || [])[1]; // 檢查畫面用：停在案例牆或停在店名

  var reduced = false;
  try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (error) {}
  var seen = false;
  try { seen = sessionStorage.getItem('gm-intro-seen') === '1'; } catch (error) {}
  var onHome = !location.hash || location.hash === '#top';
  if (reduced || !('animation' in root.style)) return;
  if (!always && (seen || !onHome)) return;
  try { sessionStorage.setItem('gm-intro-seen', '1'); } catch (error) {}

  var base = script && script.src ? script.src.replace(/[^/]*$/, '') : '';
  // <html class="gm-brand">：結尾改放品牌標誌（assets/brand/），沒有這個 class 就維持原本的店名文字
  var branded = root.classList.contains('gm-brand');
  var logo = null, logoReady = Promise.resolve();
  if (branded) {
    logo = new Image();
    logo.alt = '冠美相框 Kuànbí Framing';
    logo.className = 'gm-intro__logo';
    logo.width = 611; logo.height = 261;
    logoReady = new Promise(function (resolve) {
      logo.onload = resolve;
      logo.onerror = function () {
        if (/\.webp$/.test(logo.src)) logo.src = base + 'assets/brand/logo-h.png';
        else resolve();
      };
    });
    logo.src = base + 'assets/brand/logo-h-2x.webp';
  }
  // 都是網站「相框案例」裡的實拍照，裁近一點、縮小給動畫用（assets/intro/）
  var photos = [
    { id: 'cat-puzzle', w: 438, h: 539 },
    { id: 'kpop-poster', w: 410, h: 560 },
    { id: 'wave-puzzle', w: 529, h: 408 },
    { id: 'color-poster', w: 424, h: 539 },
    { id: 'fuji-puzzle', w: 560, h: 415 },
    { id: 'illustration-poster', w: 424, h: 560 },
    { id: 'whale-puzzle', w: 509, h: 389 },
    { id: 'red-poster', w: 424, h: 558 },
    { id: 'certificate', w: 560, h: 445 }
  ];
  // 幾種排法（每一欄由上到下放哪幾張），依螢幕挑照片能排最大的那一種
  var layouts = [
    [['kpop-poster', 'fuji-puzzle', 'illustration-poster', 'red-poster'], ['wave-puzzle', 'cat-puzzle', 'certificate', 'color-poster', 'whale-puzzle']],
    [['cat-puzzle', 'wave-puzzle', 'red-poster'], ['whale-puzzle', 'kpop-poster', 'certificate'], ['illustration-poster', 'fuji-puzzle', 'color-poster']],
    [['cat-puzzle', 'whale-puzzle'], ['wave-puzzle', 'kpop-poster'], ['illustration-poster'], ['color-poster', 'fuji-puzzle'], ['certificate', 'red-poster']]
  ];
  var tilts = [-2.6, 2.2, -1.8, 2.8, -2.2, 1.6, 2.4, -2.8, 1.9];

  root.classList.add('gm-intro-on');
  photos.forEach(function (photo) {
    photo.img = new Image();
    photo.img.alt = '';
    photo.img.decoding = 'async';
    photo.ready = new Promise(function (resolve) {
      photo.img.onload = function () { photo.ok = true; resolve(); };
      photo.img.onerror = function () { resolve(); };
    });
    photo.img.src = base + 'assets/intro/' + photo.id + '.jpg';
  });

  var overlay, wall, skipButton, timers = [], finished = false;

  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }

  function element(tag, className, parent) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (parent) parent.appendChild(node);
    return node;
  }

  function build() {
    overlay = element('div', 'gm-intro');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', '冠美相框開場動畫');

    skipButton = element('button', 'gm-intro__skip', overlay);
    skipButton.type = 'button';
    skipButton.innerHTML = '跳過<span aria-hidden="true">✕</span>';
    skipButton.addEventListener('click', function () { finish(true); });

    var label = element('p', 'gm-intro__label', overlay);
    label.textContent = '冠美實作案例';

    wall = element('div', 'gm-intro__wall', overlay);
    wall.setAttribute('aria-hidden', 'true');
    photos.forEach(function (photo, index) {
      photo.tile = element('figure', 'gm-intro__tile', wall);
      photo.tile.style.setProperty('--gm-i', index);
      photo.tile.style.setProperty('--gm-r', tilts[index % tilts.length] + 'deg');
      photo.tile.appendChild(photo.img);
    });

    element('div', 'gm-intro__veil', overlay);

    var brand = element('div', 'gm-intro__brand', overlay);
    if (branded) {
      brand.appendChild(logo);
      finishBuild();
      return;
    }
    var frame = element('span', 'gm-intro__frame', brand);
    frame.setAttribute('aria-hidden', 'true');
    frame.innerHTML = '<i></i><i></i><i></i><i></i><b></b>';
    var name = element('p', 'gm-intro__name', brand);
    name.setAttribute('aria-label', '冠美相框');
    '冠美相框'.split('').forEach(function (character, index) {
      var span = element('span', '', name);
      span.textContent = character;
      span.setAttribute('aria-hidden', 'true');
      span.style.setProperty('--gm-c', index);
    });
    element('p', 'gm-intro__en', brand).textContent = 'GUAN MEI FRAME';
    finishBuild();
  }

  function finishBuild() {
    document.body.insertBefore(overlay, document.body.firstChild);
    root.classList.remove('gm-intro-on');
    root.classList.add('gm-intro-run');
    place();
    window.addEventListener('resize', place);
    document.addEventListener('keydown', onKey, true);
  }

  // 把照片排成幾欄，整面牆放在畫面正中間
  function place() {
    if (!overlay) return;
    var width = overlay.clientWidth, height = overlay.clientHeight;
    var live = {};
    photos.forEach(function (photo) { if (!photo.dropped) live[photo.id] = photo; });
    var side = Math.max(14, width * 0.035);
    var top = 70, bottom = Math.max(20, height * 0.035);
    var gap = Math.max(8, Math.min(16, width * 0.012));
    var best = null;
    layouts.forEach(function (layout) {
      var columns = layout.map(function (ids) { return ids.filter(function (id) { return live[id]; }); })
        .filter(function (ids) { return ids.length; });
      if (!columns.length) return;
      var size = (width - side * 2 - gap * (columns.length - 1)) / columns.length;
      columns.forEach(function (ids) {
        var ratio = ids.reduce(function (sum, id) { return sum + live[id].h / live[id].w; }, 0);
        size = Math.min(size, (height - top - bottom - gap * (ids.length - 1)) / ratio);
      });
      size = Math.min(size, 300);
      if (!best || size > best.size) best = { size: size, columns: columns };
    });
    if (!best || best.size <= 0) return;
    var size = best.size, columns = best.columns;
    var totalWidth = columns.length * size + gap * (columns.length - 1);
    var left = (width - totalWidth) / 2;
    var middle = top + (height - top - bottom) / 2;
    columns.forEach(function (ids, column) {
      var columnHeight = ids.reduce(function (sum, id) { return sum + size * live[id].h / live[id].w; }, 0) + gap * (ids.length - 1);
      var y = middle - columnHeight / 2;
      ids.forEach(function (id) {
        var photo = live[id], tileHeight = size * photo.h / photo.w;
        photo.tile.style.left = Math.round(left + column * (size + gap)) + 'px';
        photo.tile.style.top = Math.round(y) + 'px';
        photo.tile.style.width = Math.round(size) + 'px';
        photo.tile.style.height = Math.round(tileHeight) + 'px';
        y += tileHeight + gap;
      });
    });
  }

  function onKey(event) {
    if (finished) return;
    if (event.key === 'Escape') { finish(true); return; }
    if (event.key === 'Tab') { event.preventDefault(); skipButton.focus(); }
  }

  function play() {
    if (finished) return;
    var shown = 0;
    photos.forEach(function (photo) {
      if (photo.ok) { photo.tile.style.setProperty('--gm-i', shown); shown += 1; }
      else { photo.dropped = true; photo.tile.remove(); }
    });
    place();
    var wallDone = shown ? 200 + (shown - 1) * 200 + 750 : 0;
    overlay.classList.add('is-play');
    if (hold === 'wall') return;
    later(showBrand, shown ? wallDone + 400 : 150);
  }

  function showBrand() {
    if (finished) return;
    var fontReady = Promise.resolve();
    if (branded) fontReady = logoReady;
    else try { fontReady = document.fonts.load('600 60px "Noto Serif TC"', '冠美相框'); } catch (error) {}
    var started = false;
    function start() {
      if (started || finished) return;
      started = true;
      overlay.classList.add('is-brand');
      if (hold === 'brand') return;
      later(function () { finish(false); }, 2400);
    }
    fontReady.then(start, start);
    later(start, 700);
  }

  function finish(skipped) {
    if (finished) return;
    finished = true;
    timers.forEach(clearTimeout);
    window.removeEventListener('resize', place);
    document.removeEventListener('keydown', onKey, true);
    if (overlay) { // 捲軸位置回來時畫面寬度會變，先把動畫層的寬度固定住，店名才不會跳一下
      overlay.style.width = overlay.offsetWidth + 'px';
      overlay.style.right = 'auto';
    }
    root.classList.remove('gm-intro-on', 'gm-intro-run');
    if (!overlay) return;
    if (skipped) overlay.classList.add('is-skipped');
    overlay.classList.add('is-out');
    setTimeout(function () { overlay.remove(); }, skipped ? 300 : 650);
  }

  var bodyReady = false;
  function whenBody(fn) {
    function check() {
      if (bodyReady) return;
      if (document.body) { bodyReady = true; fn(); }
      else requestAnimationFrame(check);
    }
    document.addEventListener('DOMContentLoaded', check);
    check();
  }

  whenBody(function () {
    build();
    var allReady = Promise.all(photos.map(function (photo) { return photo.ready; }));
    var begun = false;
    function begin() { if (!begun) { begun = true; play(); } }
    allReady.then(begin);
    later(begin, 2500); // 照片太慢就不等了，先播已經載好的
  });
})();
