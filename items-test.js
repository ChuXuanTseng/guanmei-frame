// 預覽版（先選裝裱項目）用的 inquiry.js：框型預覽就能選裝裱項目，詢價單逐框帶入、可以改。
// 詢價與門市資訊改善：詢價頁逐框列出、自訂尺寸選填欄位、風格改成選填的推薦方向、選框處可以請店家推薦、換圖回到完整顯示。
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

  // 0 裝裱項目：在框型預覽先選（選填），加入清單時記在那一框；沒有清單時直接帶進詢價單。不從圖片猜
  const itemRadios = [...form.querySelectorAll('input[name="itemType"]')];
  const itemLabel = (value) => itemRadios.find((radio) => radio.value === value)?.nextElementSibling.textContent || value;
  let draftItem = '';
  let draftUsed = false; // 已經記到清單的某一框了
  let heldItem = '';
  let wasAsk = false;
  window.guanmeiItemType = () => draftItem;
  const itemPick = el('div', 'item-pick');
  const itemTitle = el('p', 'item-pick-title', '要裝裱什麼？');
  itemTitle.id = 'item-pick-title';
  itemTitle.append(el('small', '', '（選填）'));
  const itemPills = el('div', 'item-pick-list');
  itemPills.setAttribute('role', 'group');
  itemPills.setAttribute('aria-labelledby', 'item-pick-title');
  itemRadios.forEach((radio) => {
    const pill = el('button', '', itemLabel(radio.value));
    pill.type = 'button';
    pill.dataset.item = radio.value;
    itemPills.append(pill);
  });
  const itemNote = el('p', 'item-pick-note');
  itemPick.append(itemTitle, itemPills, itemNote);
  document.querySelector('.preview-workspace.pv3 .upload-status')?.after(itemPick);
  itemPills.addEventListener('click', (event) => {
    const value = event.target.closest('button')?.dataset.item;
    if (value) chooseItem(value === draftItem ? '' : value);
  });
  itemRadios.forEach((radio) => radio.addEventListener('change', () => chooseItem(radio.value)));
  // 從「裝裱項目」分頁點進來，也算客人自己選的
  document.querySelectorAll('[data-order-type]').forEach((card) => card.addEventListener('click', () => chooseItem(card.dataset.orderType)));

  function chooseItem(value) { draftUsed = false; heldItem = ''; setItem(value); }
  function setItem(value) {
    draftItem = value;
    paintItem();
    refreshSteps();
  }
  function paintItem() {
    const list = form.classList.contains('has-order-list');
    itemRadios.forEach((radio) => { radio.checked = radio.value === draftItem; });
    itemPills.querySelectorAll('button').forEach((pill) => pill.setAttribute('aria-pressed', String(pill.dataset.item === draftItem)));
    listAskItem.value = draftItem;
    listAskItem.classList.toggle('is-empty', !draftItem);
    itemNote.textContent = list && askShop ? '選的是另外請店家推薦的那件作品，會帶到詢價單。'
      : list ? '加入清單時會記在那一框。已經在清單裡的，到詢價單逐框修改。'
        : '會自動帶到詢價單，之後還能改。';
  }
  function itemSelect(label, value) {
    const select = el('select', 'item-select');
    select.setAttribute('aria-label', label);
    select.append(new Option('還沒選項目', ''), ...itemRadios.map((radio) => new Option(itemLabel(radio.value), radio.value)));
    select.value = value;
    select.classList.toggle('is-empty', !value);
    return select;
  }
  const listAskItem = itemSelect('請店家推薦的那件作品要裝裱什麼', '');

  // 客人真的點過的框和尺寸（頁面自己預選的不算），直接詢價時才不會帶出沒選過的東西
  const picked = { frame: null, size: false };
  let sizeFrom = ''; // 尺寸最後是在哪裡選的：preview（框型預覽）、form（詢價單），空的代表還沒選
  let askShop = false; // 客人選了「不知道，請店家推薦」
  let chosenSize = '';
  let hadCart = false;
  const framePicker = document.querySelector('.frame-picker');
  // 先記下來（capture），因為選尺寸時表單的選單會馬上跟著換；畫面等框型換好再更新
  framePicker?.addEventListener('click', (event) => {
    if (!(event.isTrusted || event.detail === 77)) return;
    const option = event.target.closest('.frame-option');
    if (option) {
      picked.frame = { code: option.dataset.code, spec: `W${option.dataset.width} × H${option.dataset.height} mm` };
      askShop = false;
    }
    if (event.target.closest('.standard-size')) { picked.size = true; sizeFrom = 'preview'; }
    if (event.target.closest('.standard-back') && sizeFrom === 'preview' && !picked.size) sizeFrom = '';
  }, true);
  framePicker?.addEventListener('click', () => paintAsk());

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
    const list = form.classList.contains('has-order-list');
    if (list && askShop) styleHint.textContent = '只用在另外請店家推薦的那件作品，不會改變清單裡的框。';
    else if (list) styleHint.textContent = '想請門市另外推薦時再選。不會改變你選好的框型，內容以下方訂購清單為準。';
    else if (askShop) styleHint.textContent = '有喜歡的方向再選，門市會照這個推薦框型。沒想法就留「不指定」。';
    else if (picked.frame) styleHint.textContent = '想請門市推薦別的框時，再選一個方向。';
    else styleHint.textContent = '還沒選框也可以詢價。選一個喜歡的方向，門市會照這個推薦框型。';
  }

  function renderList() {
    const cart = window.guanmeiCart?.items() || [];
    const focused = [...rows.querySelectorAll('select')].indexOf(document.activeElement);
    rows.replaceChildren(...cart.map((item, index) => {
      const row = el('li');
      const text = el('span', 'order-list-text');
      text.append(el('b', '', item.code), el('small', '', `${num(item.w)} × ${num(item.h)} 公分${item.mat > 0 ? `，留白每邊 ${num(item.mat)} 公分` : ''}`));
      const amount = el('span', 'order-list-amount');
      amount.append(el('b', '', `${item.qty} 個`), el('small', '', item.price ? `${item.price} 元／個` : '待報價'));
      const select = itemSelect(`第 ${index + 1} 框要裝裱什麼`, item.type || '');
      select.addEventListener('change', () => window.guanmeiCart.setType(index, select.value));
      const pick = el('label', 'order-list-item', '裝裱項目');
      pick.append(select);
      row.append(text, amount, pick);
      return row;
    }));
    box.hidden = cart.length === 0;
    // 清單裡每一框都有自己的尺寸，表單上的「作品尺寸」就不用再選
    form.classList.toggle('has-order-list', cart.length > 0);
    if (focused >= 0) rows.querySelectorAll('select')[focused]?.focus();
    manyHint.hidden = !cart.some((item) => item.qty > 1);
    if (hadCart && !cart.length) { picked.frame = null; picked.size = false; sizeFrom = ''; dropUnpickedSize(); }
    hadCart = cart.length > 0;
    syncCustomSize();
    paintAsk();
  }
  const manyHint = el('p', 'many-hint', '同一行有 2 個以上、要裱不同東西時，請在補充需求寫明。');
  rows.after(manyHint);
  document.querySelector('.cart-add')?.addEventListener('click', () => { draftUsed = true; });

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
    sizeFrom = picked.size ? 'preview' : 'form';
    autoSize = false;
    syncCustomSize();
    refreshSteps();
  });
  customInputs.forEach((input) => ['input', 'change'].forEach((type) => input.addEventListener(type, () => { sizeFrom = 'form'; syncCustomSize(); refreshSteps(); })));

  // 3 不知道，請店家推薦：放在框款圖片上面。選了以後不算選框，預覽的框只是示意，直接填詢價單就好
  const workspace = document.querySelector('.preview-workspace.pv3');
  const widthInput = document.querySelector('#artwork-width');
  const heightInput = document.querySelector('#artwork-height');
  const askButton = el('button', 'ask-shop');
  askButton.type = 'button';
  const askMark = el('i');
  askMark.setAttribute('aria-hidden', 'true');
  const askText = el('span');
  const askSmall = el('small');
  askText.append(el('b', '', '不知道，請店家推薦'), askSmall);
  askButton.append(askMark, askText);
  framePicker?.querySelector('.frame-tools, .frame-options')?.before(askButton);
  document.querySelector('#selected-frame-name')?.after(el('b', 'ask-name', '示意框'));
  document.querySelector('.live-preview-panel .preview-label')?.after(el('p', 'ask-preview-note', '畫面上的框只是示意，實際框型由店家推薦。'));
  const askGo = el('a', 'button ask-go', '直接填詢價單 ');
  askGo.href = '#order';
  askGo.append(el('span', '', '→'));
  const askAfter = el('p', 'ask-after');
  const stepTitle = document.querySelector('.pv3-h[data-step="5"] span');
  document.querySelector('.cart-add')?.after(askGo, askAfter);

  // 詢價單最上面：現在的框型是什麼、可以改
  const frameRow = el('div', 'frame-row');
  const frameText = el('p');
  const frameAsk = el('button', 'text-link', '請店家推薦');
  frameAsk.type = 'button';
  const frameChange = el('a', 'text-link');
  frameChange.href = '#frame-preview';
  const frameLinks = el('span');
  frameLinks.append(frameAsk, frameChange);
  frameRow.append(frameText, frameLinks);
  form.querySelector('.form-heading')?.after(frameRow);
  const listAsk = el('p', 'list-ask');
  const listAskCancel = el('button', 'text-link', '取消');
  listAskCancel.type = 'button';
  listAsk.append(el('b', '', '另有作品想請店家推薦框型'), '請在補充需求寫明是哪一件和大概尺寸。', listAskCancel);
  const listAskPick = el('label', 'order-list-item', '裝裱項目');
  listAskPick.append(listAskItem);
  listAsk.append(listAskPick);
  listAskItem.addEventListener('change', () => chooseItem(listAskItem.value));
  box.append(listAsk);

  let autoSize = false;
  const selectSize = (option) => { if (option) option.selected = true; syncCustomSize(); };
  // 請店家推薦時的尺寸：客人選過才帶進詢價單（不帶制式價格），沒選就是「還不確定，尺寸待確認」
  function syncAskSize() {
    if (!sizeSelect) return;
    const preset = sizeSelect.querySelector('option[data-standard]');
    if (preset) {
      if (!preset.dataset.full) preset.dataset.full = preset.value;
      const text = askShop ? `寬 ${num(widthInput.value)} × 高 ${num(heightInput.value)} 公分` : preset.dataset.full;
      if (preset.value !== text) { preset.textContent = text; preset.value = text; }
    }
    const unsure = [...sizeSelect.options].find((option) => option.textContent === '還不確定');
    if (!askShop || form.classList.contains('has-order-list')) {
      if (autoSize && unsure?.selected) selectSize(sizeSelect.options[0]);
      autoSize = false;
      return;
    }
    if (sizeFrom === 'preview' && preset) selectSize(preset);
    else if (sizeFrom === 'preview' && customOption) {
      customInputs.forEach((input, index) => { input.value = num([widthInput, heightInput][index].value); });
      chosenSize = customOption.textContent;
      selectSize(customOption);
    } else if (!sizeFrom) { autoSize = true; selectSize(unsure); }
    if (sizeFrom) autoSize = false;
  }

  function paintAsk() {
    const list = form.classList.contains('has-order-list');
    // 剛才選的項目已經記在清單的框上，另外請店家推薦的是另一件，所以項目重新選；取消就還原
    if (askShop !== wasAsk) {
      if (askShop && list && draftUsed) { heldItem = draftItem; draftItem = ''; }
      else if (!askShop && heldItem) { draftItem = draftItem || heldItem; heldItem = ''; }
      wasAsk = askShop;
    }
    paintItem();
    workspace?.classList.toggle('is-ask-shop', askShop);
    workspace?.classList.toggle('has-list', list);
    askButton.setAttribute('aria-pressed', String(askShop));
    askSmall.textContent = askShop ? '已選，再點任何一款框就會取消' : '不選框型也能詢價';
    // 預覽要有一款框才畫得出來，所以框留著當示意，但不算選中
    document.querySelectorAll('.frame-option.is-selected').forEach((option) => option.setAttribute('aria-pressed', String(!askShop)));
    askAfter.textContent = list ? '清單照舊，這件會另外寫進詢價單。請在補充需求寫明是哪一件。' : '不用加入清單，填好詢價單就能送出，門市推薦框型後再報價。';
    if (stepTitle) stepTitle.textContent = !askShop ? '確認後加入清單' : '確認後填詢價單';
    frameRow.hidden = list;
    frameText.replaceChildren('框型：', el('b', '', askShop ? '✓ 請店家推薦' : picked.frame ? picked.frame.code : '還沒選'), askShop || !picked.frame ? '' : '（只在預覽看過，還沒加入清單）');
    frameAsk.hidden = askShop;
    frameChange.textContent = askShop || picked.frame ? '回去改選' : '去選框型';
    listAsk.hidden = !askShop;
    syncAskSize();
    updateStyleHint();
    refreshSteps();
  }
  // steps.js 在這一區收到 input 就會重算第 4、5 步的說明
  function refreshSteps() { workspace?.dispatchEvent(new Event('input')); }
  function setAsk(on) { askShop = on; paintAsk(); }
  askButton.addEventListener('click', () => setAsk(!askShop));
  frameAsk.addEventListener('click', () => { setAsk(true); frameChange.focus(); });
  listAskCancel.addEventListener('click', () => setAsk(false));
  frameChange.addEventListener('click', () => setTimeout(() => document.querySelector('.pv3-h[data-step="3"]')?.scrollIntoView({ block: 'center' }), 120));

  // 完整選單裡自己輸入的寬高也算選過
  [widthInput, heightInput].forEach((input) => input?.addEventListener('input', (event) => { if ((event.isTrusted || event.detail === 77)) { picked.size = false; sizeFrom = 'preview'; } syncAskSize(); }));
  document.querySelector('#preview-artwork-image')?.addEventListener('load', () => setTimeout(syncAskSize, 0));
  const frameName = document.querySelector('#selected-frame-name');
  if (frameName) new MutationObserver(paintAsk).observe(frameName, { childList: true });

  // 第 5 步的確認和第 4 步的留白說明：請店家推薦時不出現框號、含框尺寸和制式價格
  const stepSummary = document.querySelector('.pv3-summary');
  if (stepSummary) new MutationObserver(() => {
    if (!stepSummary.querySelector('.item-row')) {
      const dt = el('dt', 'item-row', '裝裱項目');
      stepSummary.prepend(dt, el('dd', '', draftItem ? itemLabel(draftItem) : '還沒選（可以之後再選）'));
    }
    if (!askShop) return;
    const texts = { 框款顏色: '請店家推薦', 含框外尺寸: '依店家推薦的框型而定', 價格: '待報價（門市推薦框型後報價）' };
    if (form.classList.contains('has-order-list')) texts.作品尺寸 = '請寫在詢價單的補充需求';
    else if (!sizeFrom) texts.作品尺寸 = '尺寸待確認（在第 2 步點選尺寸就會帶入）';
    else if (sizeFrom === 'form') texts.作品尺寸 = `${sizeSelect.selectedOptions[0].textContent}（在詢價單選的）`;
    stepSummary.querySelectorAll('dt').forEach((dt) => { if (texts[dt.textContent]) dt.nextElementSibling.textContent = texts[dt.textContent]; });
  }).observe(stepSummary, { childList: true });
  const matText = document.querySelector('.pv3-mat p');
  if (matText) new MutationObserver(() => {
    if (!askShop || !matText.lastChild?.textContent.startsWith(' 約')) return;
    matText.lastChild.textContent = ' 依店家推薦的框型而定';
    if (sizeFrom !== 'preview' || form.classList.contains('has-order-list')) matText.childNodes[1].textContent = ' 還沒選，畫面先用示意尺寸';
  }).observe(matText, { childList: true });

  form.addEventListener('reset', () => { chosenSize = ''; picked.frame = null; picked.size = false; sizeFrom = ''; autoSize = false; askShop = false; wasAsk = false; draftItem = ''; draftUsed = false; heldItem = ''; setTimeout(() => { syncCustomSize(); paintAsk(); }, 0); });
  // 在框型預覽選制式尺寸時，選單的選項會被程式換掉
  if (sizeSelect) new MutationObserver(() => { dropUnpickedSize(); syncCustomSize(); syncAskSize(); }).observe(sizeSelect, { childList: true });
  if (cartList) new MutationObserver(renderList).observe(cartList, { childList: true });
  dropUnpickedSize();
  renderList();

  // 送出的資料（LINE 訊息、QR code、複製內容、之後的 Email 通知都用同一份）：
  // 有清單就以清單為準，風格寫明只是推薦方向；請店家推薦或沒選框就照實寫，不帶頁面預設的框
  form.addEventListener('formdata', ({ formData }) => {
    let list = formData.get('cartSummary');
    if (list && askShop) {
      list += `\n另有作品（${draftItem || '項目未填'}）想請店家推薦框型`;
      formData.set('cartSummary', list);
    }
    const style = formData.get('style');
    if (formData.get('orderType')) {
      formData.set('itemType', formData.get('orderType'));
      formData.set('style', '');
    } else if (style) formData.set('style', list ? `${style}（${askShop ? '用在另外請店家推薦的作品，' : ''}不變更清單）` : `${style}（請門市照此推薦）`);
    else formData.set('style', '不指定');
    if (list) {
      if (!formData.get('orderType')) formData.set('itemType', '見訂購清單');
      formData.set('frameCode', `以訂購清單為準\n${list}`);
      ['frameSpec', 'size'].forEach((name) => formData.set(name, '見訂購清單'));
      formData.set('previewMat', '');
    } else if (askShop) {
      formData.set('frameCode', '請店家推薦');
      formData.set('frameSpec', '');
      formData.set('previewMat', String(formData.get('previewMat') || '').replace(/（.*$/, ''));
    } else if (picked.frame) {
      formData.set('frameCode', `${picked.frame.code}（只在預覽看過，未加入清單）`);
      formData.set('frameSpec', picked.frame.spec);
    } else {
      formData.set('frameCode', '還沒選');
      formData.set('frameSpec', '');
    }
  });
  const originalMessage = window.createLineOrderMessage;
  if (originalMessage) {
    window.createLineOrderMessage = (quote, data) => originalMessage(quote, data)
      .replace('\n裝裱項目：見訂購清單', '')
      .replace('\n喜好風格：', '\n希望推薦風格：')
      .replace('\n訂購清單：\n', '\n訂購清單（以此為準）：\n')
      .replace('\n選擇框型：請店家推薦', '\n框型：請店家推薦')
      .replace('\n框條規格：未填寫', '');
  }

  // 4 換圖（上傳或示意圖）一律回到完整顯示
  document.addEventListener('change', (event) => {
    if (event.target.id === 'artwork-upload' && event.target.files.length) window.guanmeiFitMode = '';
  }, true);
  const fitNote = document.querySelector('.pv3-fit p');
  if (fitNote) fitNote.textContent = '照片比例和作品尺寸不同時，完整顯示會留下空白。這只是預覽示意，顯示方式不會寫進訂單，實際裝裱由門市和你確認。';
})();
