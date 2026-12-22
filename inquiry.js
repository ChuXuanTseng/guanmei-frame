// 詢價與門市資訊改善：詢價頁逐框列出、自訂尺寸選填欄位、風格改成選填的推薦方向、換圖回到完整顯示。
// 要放在 cart.js、standard.js、steps.js 之後載入；沒有載入這支檔案的頁面不受影響。
(() => {
  const form = document.querySelector('#order-form');
  if (!form) return;
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };
  const num = (value) => String(Math.round(Number(value) * 10) / 10);
  const sizeSelect = form.querySelector('select[name="size"]');
  const customBox = form.querySelector('.custom-size');
  const customOption = sizeSelect?.querySelector('option[value="自訂尺寸"]');
  const customInputs = [...(customBox?.querySelectorAll('input') || [])];

  // 1 詢價頁逐框列出（唯讀）：內容跟著「框型預覽」的訂購清單
  const cartList = document.querySelector('.cart-list');
  const note = form.querySelector('.cart-form-note');
  const box = el('div', 'order-list');
  box.hidden = true;
  const rows = el('ol');
  const itemHint = form.querySelector('.item-hint');
  if (note) box.append(note);
  box.append(rows);
  form.querySelector('.privacy')?.before(box);

  // 客人真的點過的框和尺寸（頁面自己預選的不算），直接詢價時才不會帶出沒選過的東西
  const picked = { frame: false, size: false };
  let chosenSize = '';
  let hadCart = false;
  const framePicker = document.querySelector('.frame-picker');
  // 先記下來（capture），因為選尺寸時表單的選單會馬上跟著換；說明文字等框型換好再更新
  framePicker?.addEventListener('click', (event) => {
    if (!event.isTrusted) return;
    if (event.target.closest('.frame-option')) picked.frame = true;
    if (event.target.closest('.standard-size')) picked.size = true;
  }, true);
  framePicker?.addEventListener('click', () => updateStyleHint());

  function dropUnpickedSize() {
    const preset = sizeSelect?.querySelector('option[data-standard]');
    if (!preset || picked.size) return;
    preset.remove();
    sizeSelect.selectedIndex = Math.max(0, [...sizeSelect.options].findIndex((option) => option.textContent === chosenSize));
  }

  // 風格只是請門市推薦的方向：有清單時說明不會改清單，沒選框時說明門市會照這個推薦
  const styleHint = form.querySelector('.style-hint');
  function updateStyleHint() {
    if (!styleHint) return;
    const code = document.querySelector('#frame-code')?.value;
    if (form.classList.contains('has-order-list')) styleHint.textContent = '想請門市另外推薦時再選。不會改變你選好的框型，內容以下方訂購清單為準。';
    else if (picked.frame && code) styleHint.textContent = `你在預覽看過「${code}」，還沒加入清單，會寫明給門市參考。想請門市推薦別的，再選一個方向。`;
    else styleHint.textContent = '還沒選框也可以詢價。選一個喜歡的方向，門市會照這個推薦框型。';
  }

  function readCart() {
    try { return JSON.parse(localStorage.getItem('guanmei-cart') || '[]').filter((item) => item && item.code); } catch (error) { return []; }
  }

  function renderList() {
    const cart = cartList?.children.length ? readCart() : [];
    rows.replaceChildren(...cart.map((item) => {
      const row = el('li');
      const text = el('span', 'order-list-text');
      text.append(el('b', '', item.code), el('small', '', `${num(item.w)} × ${num(item.h)} 公分${item.mat > 0 ? `，留白每邊 ${num(item.mat)} 公分` : ''}`));
      const amount = el('span', 'order-list-amount');
      amount.append(el('b', '', `${item.qty} 個`), el('small', '', item.price ? `${item.price} 元／個` : '待報價'));
      row.append(text, amount);
      return row;
    }));
    box.hidden = cart.length === 0;
    // 清單裡每一框都有自己的尺寸，表單上的「作品尺寸」就不用再選
    form.classList.toggle('has-order-list', cart.length > 0);
    if (itemHint) itemHint.hidden = cart.length < 2;
    if (hadCart && !cart.length) { picked.frame = false; picked.size = false; dropUnpickedSize(); }
    hadCart = cart.length > 0;
    syncCustomSize();
    updateStyleHint();
  }

  // 2 自訂尺寸：寬、高都選填，只擋負數和非數字；結果直接寫進「作品尺寸」
  function syncCustomSize() {
    if (!customBox || !customOption) return;
    const open = customOption.selected && !form.classList.contains('has-order-list');
    customBox.hidden = !open;
    const [width, height] = customInputs.map((input) => {
      input.disabled = !open;
      const bad = input.validity.badInput || Number(input.value) < 0;
      input.setCustomValidity(bad ? '請填 0 以上的數字，不確定可以留空' : '');
      return !bad && Number(input.value) > 0 ? Number(input.value) : 0;
    });
    const part = (label, value) => (value ? `${label} ${value} 公分` : `${label}待確認`);
    customOption.value = width || height ? `自訂尺寸，${part('寬', width)} × ${part('高', height)}` : '自訂尺寸，尺寸待確認';
  }

  sizeSelect?.addEventListener('change', () => {
    chosenSize = sizeSelect.selectedOptions[0]?.textContent || '';
    picked.size = !!sizeSelect.selectedOptions[0]?.dataset.standard;
    syncCustomSize();
  });
  customInputs.forEach((input) => ['input', 'change'].forEach((type) => input.addEventListener(type, syncCustomSize)));
  form.addEventListener('reset', () => { chosenSize = ''; picked.frame = false; picked.size = false; setTimeout(() => { syncCustomSize(); updateStyleHint(); }, 0); });
  // 在框型預覽選制式尺寸時，選單的選項會被程式換掉
  if (sizeSelect) new MutationObserver(() => { dropUnpickedSize(); syncCustomSize(); }).observe(sizeSelect, { childList: true });
  if (cartList) new MutationObserver(renderList).observe(cartList, { childList: true });
  dropUnpickedSize();
  renderList();

  // 送出的資料（LINE 訊息、QR code、複製內容、之後的 Email 通知都用同一份）：
  // 有清單就以清單為準，風格寫明只是推薦方向；沒選框就寫還沒選，不帶頁面預設的框
  form.addEventListener('formdata', ({ formData }) => {
    const list = formData.get('cartSummary');
    const style = formData.get('style');
    if (formData.get('orderType')) {
      formData.set('itemType', formData.get('orderType'));
      formData.set('style', '');
    } else if (style) formData.set('style', list ? `${style}（不變更清單）` : style === '請幫我推薦' ? '請門市推薦' : `${style}（請門市照此推薦）`);
    else formData.set('style', '不指定');
    if (list) {
      formData.set('frameCode', `以訂購清單為準\n${list}`);
      ['frameSpec', 'size'].forEach((name) => formData.set(name, '見訂購清單'));
      formData.set('previewMat', '');
    } else if (picked.frame) formData.set('frameCode', `${formData.get('frameCode')}（只在預覽看過，未加入清單）`);
    else {
      formData.set('frameCode', '還沒選');
      formData.set('frameSpec', '');
    }
  });
  const originalMessage = window.createLineOrderMessage;
  if (originalMessage) {
    window.createLineOrderMessage = (quote, data) => originalMessage(quote, data)
      .replace('\n喜好風格：', '\n希望推薦風格：')
      .replace('\n訂購清單：\n', '\n訂購清單（以此為準）：\n')
      .replace('\n框條規格：未填寫', '');
  }

  // 4 換圖（上傳或示意圖）一律回到完整顯示
  document.addEventListener('change', (event) => {
    if (event.target.id === 'artwork-upload' && event.target.files.length) window.guanmeiFitMode = '';
  }, true);
  const fitNote = document.querySelector('.pv3-fit p');
  if (fitNote) fitNote.textContent = '照片比例和作品尺寸不同時，完整顯示會留下空白。這只是預覽示意，顯示方式不會寫進訂單，實際裝裱由門市和你確認。';
})();
