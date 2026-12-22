// 詢價與門市資訊改善：詢價頁逐框列出、自訂尺寸選填欄位、換圖回到完整顯示。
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
  if (note) box.append(note);
  box.append(rows);
  form.querySelector('.privacy')?.before(box);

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
    syncCustomSize();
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

  sizeSelect?.addEventListener('change', syncCustomSize);
  customInputs.forEach((input) => ['input', 'change'].forEach((type) => input.addEventListener(type, syncCustomSize)));
  form.addEventListener('reset', () => setTimeout(syncCustomSize, 0));
  // 在框型預覽選制式尺寸時，選單的選項會被程式換掉
  if (sizeSelect) new MutationObserver(syncCustomSize).observe(sizeSelect, { childList: true });
  if (cartList) new MutationObserver(renderList).observe(cartList, { childList: true });
  renderList();

  // 4 換圖（上傳或示意圖）一律回到完整顯示
  document.addEventListener('change', (event) => {
    if (event.target.id === 'artwork-upload' && event.target.files.length) window.guanmeiFitMode = '';
  }, true);
  const fitNote = document.querySelector('.pv3-fit p');
  if (fitNote) fitNote.textContent = '照片比例和作品尺寸不同時，完整顯示會留下空白。這只是預覽示意，顯示方式不會寫進訂單，實際裝裱由門市和你確認。';
})();
