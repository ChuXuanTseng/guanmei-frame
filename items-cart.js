// 預覽版（先選裝裱項目）用的 cart.js：每一框多記一個裝裱項目 type。
// 訂購清單：預覽時喜歡就按一下加入，可以一次訂多個框；送出時一起帶進 LINE（之後也帶進 Email 訂單）。
(() => {
  const summary = document.querySelector('#preview-size-summary');
  const form = document.querySelector('#order-form');
  if (!summary || !form) return;
  const KEY = 'guanmei-cart';
  const widthInput = document.querySelector('#artwork-width');
  const heightInput = document.querySelector('#artwork-height');
  const matInput = document.querySelector('#artwork-mat');
  const sizeSelect = form.querySelector('select[name="size"]');
  const picker = document.querySelector('.frame-picker');
  const standard = window.GUANMEI_STANDARD || [];
  const num = (value) => String(Math.round(Number(value) * 10) / 10);

  let cart = [];
  try { cart = JSON.parse(localStorage.getItem(KEY) || '[]').filter((item) => item && item.code); } catch (error) { cart = []; }

  const field = document.createElement('input');
  field.type = 'hidden';
  field.name = 'cartSummary';
  form.append(field);

  const box = document.createElement('div');
  box.className = 'cart-box';
  box.innerHTML = '<button class="button cart-add" type="button">加入訂購清單 <span>＋</span></button>'
    + '<div class="cart-panel" hidden><p class="cart-title">訂購清單</p><ul class="cart-list"></ul><p class="cart-total"></p>'
    + '<a class="button cart-go" href="#order">填聯絡資料並送出 <span>→</span></a></div>';
  // 放在選框區下面：選完框往下就是「加入訂購清單」和清單，不用再往上滑
  // 新版排版（pv2）：清單跟著預覽放；舊排版維持放在選框區下面
  const stepsSide = document.querySelector('.preview-workspace.pv3 .preview-side');
  if (stepsSide) stepsSide.append(box);
  else if (document.querySelector('.preview-workspace.pv2') || !picker) summary.after(box);
  else { box.classList.add('is-below-picker'); picker.after(box); }
  const panel = box.querySelector('.cart-panel');
  const list = box.querySelector('.cart-list');
  const total = box.querySelector('.cart-total');
  const addButton = box.querySelector('.cart-add');

  const typeField = document.createElement('input');
  typeField.type = 'hidden';
  typeField.name = 'orderType';
  form.append(typeField);
  const heading = form.querySelector('.form-heading h3');
  const submitButton = form.querySelector('.submit-button');
  const footnote = form.querySelector('.form-footnote');
  const success = document.querySelector('#success-message');
  const customText = {
    heading: heading?.textContent,
    submit: submitButton?.innerHTML,
    footnote: footnote?.textContent,
    done: success?.querySelector('h3')?.textContent,
    number: success?.querySelector('h3 + p')?.firstChild?.textContent
  };
  // 項目改成逐件選（items-inquiry.js），表單原本的單選鈕只留著記錄，不再必填
  form.querySelectorAll('.item-selector input[required]').forEach((input) => { input.required = false; });

  // standard：全是制式款，用精簡的「制式尺寸訂單」；custom：全部要報價，或沒用清單；
  // mixed：制式和客製都有（客製也包含在詢價單上加的作品），一張單分兩段
  function orderKind() {
    const fixed = cart.some((item) => item.price);
    const quoted = cart.some((item) => !item.price) || (window.guanmeiFormWorks?.() || 0) > 0;
    return fixed && quoted ? 'mixed' : fixed ? 'standard' : 'custom';
  }
  const modeText = {
    standard: { heading: '制式尺寸訂單', submit: '送出訂單（用 LINE 傳送）<span>→</span>', footnote: '制式尺寸為固定價格；送出後我們會與您確認訂單與取件或寄送方式。', done: '訂單已建立', number: '感謝您的訂購！您的訂單編號是 ' },
    mixed: { heading: '制式訂單＋客製詢價', submit: '送出訂單和詢價（用 LINE 傳送）<span>→</span>', footnote: '制式框照固定價格；客製作品會先提供報價，再開始製作。', done: '訂單和詢價已建立', number: '感謝您的填寫！您的編號是 ' },
    custom: customText
  };
  let shownKind = '';
  function setOrderMode() {
    const kind = orderKind();
    const count = cart.reduce((sum, item) => sum + item.qty, 0);
    const priced = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    formNote.hidden = cart.length === 0;
    formNote.textContent = !cart.length ? ''
      : kind === 'mixed' ? '這張單分兩段，送一次就好。制式框是固定價格，客製作品由門市報價。'
        : `訂購清單：${count} 個框${kind === 'standard' ? `，共 ${priced} 元` : ''}，會跟這張單一起送出。`;
    if (kind === shownKind) return;
    shownKind = kind;
    form.classList.toggle('is-standard-order', kind === 'standard');
    form.classList.toggle('is-mixed-order', kind === 'mixed');
    typeField.value = kind === 'standard' ? '制式尺寸訂單' : '';
    if (heading) heading.textContent = modeText[kind].heading;
    if (submitButton) submitButton.innerHTML = modeText[kind].submit;
    if (footnote) footnote.textContent = modeText[kind].footnote;
  }

  form.addEventListener('submit', () => {
    const text = modeText[orderKind()];
    const title = success?.querySelector('h3');
    const numberText = success?.querySelector('h3 + p')?.firstChild;
    if (title) title.textContent = text.done;
    if (numberText) numberText.textContent = text.number;
  });

  const formNote = document.createElement('p');
  formNote.className = 'reference-note cart-form-note';
  formNote.hidden = true;
  form.querySelector('.form-row.two-columns:last-of-type')?.before(formNote);

  const sizeText = (item) => `${num(item.w)} × ${num(item.h)} 公分${item.mat > 0 ? `，留白每邊 ${num(item.mat)} 公分` : ''}`;
  const lineText = (item, index) => `${index + 1}. ${item.type || '項目未填'}｜${item.code}｜${sizeText(item)}｜${item.qty} 個${item.price ? `｜制式 ${item.price} 元／個` : '｜待報價'}`;

  function current() {
    const selected = document.querySelector('.frame-option.is-selected');
    if (!selected) return null;
    const code = selected.dataset.code;
    const w = Number(widthInput?.value) || 0;
    const h = Number(heightInput?.value) || 0;
    const mat = Number(matInput?.value) || 0;
    const match = picker?.classList.contains('is-standard')
      ? standard.find((entry) => (code === entry.match || code.startsWith(`${entry.match}・`)) && ((entry.w === w && entry.h === h) || (entry.w === h && entry.h === w)))
      : null;
    return { code, spec: `W${selected.dataset.width} × H${selected.dataset.height} mm`, w, h, mat, price: match ? match.price : 0, qty: 1 };
  }

  function render() {
    localStorage.setItem(KEY, JSON.stringify(cart));
    panel.hidden = cart.length === 0;
    list.innerHTML = '';
    cart.forEach((item, index) => {
      const row = document.createElement('li');
      const text = document.createElement('span');
      text.className = 'cart-item-text';
      const name = document.createElement('b');
      name.textContent = item.code;
      const detail = document.createElement('small');
      detail.textContent = `${item.type || '項目未填'} · ${sizeText(item)}${item.price ? ` · ${item.price} 元` : ' · 待報價'}`;
      text.append(name, detail);
      const controls = document.createElement('span');
      controls.className = 'cart-qty';
      controls.innerHTML = '<button type="button" data-act="minus" aria-label="減少一個">−</button><i></i><button type="button" data-act="plus" aria-label="增加一個">＋</button><button type="button" data-act="remove" class="cart-remove">移除</button>';
      controls.querySelector('i').textContent = item.qty;
      controls.dataset.index = index;
      row.append(text, controls);
      list.append(row);
    });
    const count = cart.reduce((sum, item) => sum + item.qty, 0);
    const priced = cart.filter((item) => item.price).reduce((sum, item) => sum + item.price * item.qty, 0);
    const unpriced = cart.some((item) => !item.price);
    total.textContent = `共 ${count} 個框${priced ? `，制式款小計 ${priced} 元` : ''}${unpriced ? `${priced ? '；其他' : '，'}款式由門市報價` : ''}。運費等其他費用由門市確認。`;
    field.value = cart.map(lineText).join('\n');
    if (sizeSelect) sizeSelect.required = cart.length === 0;
    setOrderMode();
  }

  window.guanmeiCart = {
    current,
    items: () => cart,
    line: lineText,
    kind: orderKind,
    refreshMode: setOrderMode,
    // 詢價單上的清單也能改數量和移除，改的是同一份清單
    setQty(index, qty) { if (cart[index] && qty > 0) { cart[index].qty = qty; render(); } },
    remove(index) { if (cart[index]) { cart.splice(index, 1); render(); } },
    setType(index, type) { if (cart[index]) { cart[index].type = type; render(); } }
  };
  addButton.addEventListener('click', () => {
    const item = current();
    if (!item || !item.w || !item.h) return;
    item.type = window.guanmeiItemType?.() || '';
    // 同款同尺寸但裱不同東西，要分成兩行
    const same = cart.find((entry) => (entry.type || '') === item.type && entry.code === item.code && entry.w === item.w && entry.h === item.h && entry.mat === item.mat);
    if (same) same.qty += 1; else cart.push(item);
    render();
    addButton.firstChild.textContent = '已加入，再加一個 ';
    clearTimeout(addButton.timer);
    addButton.timer = setTimeout(() => { addButton.firstChild.textContent = '加入訂購清單 '; }, 1800);
  });

  list.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-act]');
    if (!button) return;
    const index = Number(button.parentElement.dataset.index);
    const item = cart[index];
    if (!item) return;
    if (button.dataset.act === 'plus') item.qty += 1;
    if (button.dataset.act === 'minus') item.qty -= 1;
    if (button.dataset.act === 'remove' || item.qty < 1) cart.splice(index, 1);
    render();
  });

  document.querySelector('#new-order')?.addEventListener('click', () => { cart = []; setTimeout(render, 0); });
  render();
})();
