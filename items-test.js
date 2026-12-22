// 預覽版（先選裝裱項目）用的 inquiry.js：框型預覽就能選裝裱項目，詢價單逐框帶入、可以改；直接詢價可以一件一件加作品；制式框和客製作品可以放在同一張單，分兩段。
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

  // 1 詢價頁逐框列出，可以改項目、數量和移除：和「框型預覽」的訂購清單是同一份
  const cartList = document.querySelector('.cart-list');
  const note = form.querySelector('.cart-form-note');
  const box = el('div', 'order-list');
  box.hidden = true;
  const rows = el('ol');
  if (note) box.append(note);
  // 制式和客製都有時分兩段：制式固定價格和小計，客製待報價（框型預覽加的客製框＋在詢價單加的作品）
  const customRows = el('ol');
  const fixedHead = el('p', 'list-head', '制式框，固定價格');
  const fixedTotal = el('p', 'list-total');
  const customHead = el('p', 'list-head', '客製作品，待報價');
  box.append(fixedHead, rows, fixedTotal, customHead, customRows);
  form.querySelector('.privacy')?.before(box);

  // 0 裝裱項目：在框型預覽先選（選填），加入清單時記在那一框；沒有清單時直接帶進詢價單。不從圖片猜
  const itemRadios = [...form.querySelectorAll('input[name="itemType"]')];
  const itemLabel = (value) => itemRadios.find((radio) => radio.value === value)?.nextElementSibling.textContent || value;
  let draftItem = '';
  let draftUsed = false; // 已經記到清單的某一框了
  let sizeUsed = false; // 尺寸已經用在清單的某一框了
  let askEdited = false; // 請店家推薦的那件在詢價單上改過
  let heldItem = '';
  let wasAsk = false;
  // 客人真的點過的框和尺寸（頁面自己預選的不算），直接詢價時才不會帶出沒選過的東西
  const picked = { frame: null, size: false };
  let sizeFrom = ''; // 尺寸最後是在哪裡選的：preview（框型預覽）、form（詢價單），空的代表還沒選
  let chosenSize = '';
  let autoSize = false;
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
    works[0].item.value = draftItem;
    works[0].item.classList.toggle('is-empty', !draftItem);
    itemNote.textContent = list && askShop ? '選的是另外請店家推薦的那件作品，會帶到詢價單。'
      : list ? '加入清單時會記在那一框。已經在清單裡的，到詢價單逐框修改。'
        : works.length > 1 ? '會帶到詢價單的第 1 件，之後還能改。' : '會自動帶到詢價單，之後還能改。';
    syncWorks();
  }
  function itemSelect(label, value) {
    const select = el('select', 'item-select');
    select.setAttribute('aria-label', label);
    select.append(new Option('還沒選項目', ''), ...itemRadios.map((radio) => new Option(itemLabel(radio.value), radio.value)));
    select.value = value;
    select.classList.toggle('is-empty', !value);
    return select;
  }
  // 0b 作品一件一件加，每件有自己的項目、尺寸和數量。有訂購清單時放在清單的客製那一段，框型請店家推薦。
  // 第 1 件用表單原本的「作品尺寸」選單，框型預覽選好的項目和尺寸都帶到這一件
  const works = [];
  const spareSize = sizeSelect.cloneNode(true);
  spareSize.removeAttribute('name');
  spareSize.querySelector('option[data-standard]')?.remove();
  const spareCustom = customBox.cloneNode(true);
  const worksBox = el('fieldset', 'works');
  const worksLegend = el('legend', '', '要裝裱的作品');
  worksBox.append(worksLegend);
  const worksRows = el('div');
  const worksAdd = el('button', 'works-add', '＋ 再加一件作品');
  worksAdd.type = 'button';
  const worksHint = el('p', 'works-hint', '想自己選框，請到');
  const worksLink = el('a', '', '框型預覽');
  worksLink.href = '#frame-preview';
  worksHint.append(worksLink, '選好再加入清單。');
  worksBox.append(worksRows, worksAdd, worksHint);
  const hasList = () => form.classList.contains('has-order-list');

  function makeWork(size, custom) {
    const work = { box: el('fieldset', 'work'), title: el('b'), remove: el('button', 'text-link', '移除'), item: itemSelect('', ''), size, custom, qty: el('input') };
    const line = (tag, text, control) => { const node = el(tag, 'work-line'); const label = el('span', '', text); if (tag === 'label') label.append(el('i', '', '*')); node.append(label, control); return node; };
    work.remove.type = 'button';
    work.item.removeAttribute('aria-label');
    work.item.required = true;
    size.selectedIndex = 0;
    size.required = true;
    Object.assign(work.qty, { type: 'number', min: '1', step: '1', required: true, inputMode: 'numeric' });
    work.qty.defaultValue = '1';
    const steps = [-1, 1].map((step) => {
      const button = el('button', '', step < 0 ? '−' : '＋');
      button.type = 'button';
      button.setAttribute('aria-label', step < 0 ? '減少一件' : '增加一件');
      button.addEventListener('click', () => { work.qty.value = Math.max(1, qtyOf(work) + step); syncWorks(); });
      return button;
    });
    const stepper = el('span', 'work-qty');
    stepper.append(steps[0], work.qty, steps[1]);
    const head = el('div', 'work-head');
    head.append(work.title, work.remove);
    work.box.append(head, line('label', '項目', work.item), line('label', '尺寸', size), custom, line('div', '數量', stepper), line('div', '框型', el('b', 'work-frame', '請店家推薦')));
    work.box.addEventListener('change', () => { work.box.classList.remove('is-missing'); syncCustomSize(); });
    work.qty.addEventListener('change', () => { work.qty.value = qtyOf(work); });
    // 有清單時，第 1 件就是在框型預覽請店家推薦的那件，移除等於取消推薦
    work.remove.addEventListener('click', () => { if (hasList() && work === works[0]) { setAsk(false); worksAdd.focus(); } else removeWork(work); });
    works.push(work);
    worksRows.append(work.box);
    return work;
  }
  const qtyOf = (work) => Math.max(1, Math.round(Number(work.qty.value)) || 1);
  const inputsOf = (work) => [...work.custom.querySelectorAll('input')];
  const optionOf = (select, text) => [...select.options].find((option) => option.textContent === text);
  const sizeText = (work) => {
    const option = work.size.selectedOptions[0];
    return !option?.value ? '尺寸未填' : option.textContent === '還不確定' ? '尺寸待確認' : option.value;
  };
  const workText = (work) => `${work.item.value || '項目未填'}｜${sizeText(work)}｜${qtyOf(work)} 件`;
  const isBlank = (work) => !work.item.value && !work.size.value && qtyOf(work) < 2;
  // 有清單時：第 1 件已經是清單的框，只有請店家推薦時才另外算一件；第 2 件以後都是客製作品
  const shownWorks = () => (hasList() && !askShop ? works.slice(1) : works);
  window.guanmeiFormWorks = () => (hasList() ? shownWorks().length : 0);

  function addWork() {
    const size = spareSize.cloneNode(true);
    const work = makeWork(size, spareCustom.cloneNode(true));
    work.item.addEventListener('change', () => work.item.classList.toggle('is-empty', !work.item.value));
    inputsOf(work).forEach((input) => input.addEventListener('input', syncCustomSize));
    syncCustomSize();
    paintItem();
    return work;
  }
  function removeWork(work, quiet) {
    if (works.length < 2) return;
    const index = works.indexOf(work);
    let gone = work;
    if (index === 0) {
      // 第 1 件連著框型預覽，所以把第 2 件的內容搬上來，再拿掉第 2 件的格子
      const [first, next] = works;
      gone = next;
      const text = next.size.selectedOptions[0]?.textContent;
      first.size.selectedIndex = 0;
      if (next.size.value) optionOf(first.size, text).selected = true;
      inputsOf(first).forEach((input, i) => { input.value = inputsOf(next)[i].value; });
      first.qty.value = qtyOf(next);
      first.box.classList.remove('is-missing');
      picked.size = false;
      sizeFrom = next.size.value ? 'form' : '';
      chosenSize = next.size.value ? text : '';
      autoSize = false;
      dropUnpickedSize();
      chooseItem(next.item.value);
    }
    works.splice(works.indexOf(gone), 1);
    gone.box.remove();
    syncCustomSize();
    syncAskSize();
    paintItem();
    if (quiet) return;
    const near = works[Math.min(index, works.length - 1)];
    (!hasList() && works.length > 1 ? near.remove : worksAdd).focus();
  }
  worksAdd.addEventListener('click', () => addWork().item.focus());
  form.addEventListener('invalid', (event) => event.target.closest('.work')?.classList.add('is-missing'), true);

  function syncWorks() {
    const list = hasList();
    const shown = shownWorks();
    const before = list ? window.guanmeiCart.items().length : 0;
    works.forEach((work) => {
      const on = shown.includes(work);
      const name = `第 ${before + shown.indexOf(work) + 1} 件`;
      work.box.hidden = !on;
      work.box.disabled = !on;
      work.title.textContent = name;
      if (work.item.value && work.size.value) work.box.classList.remove('is-missing');
      work.box.setAttribute('aria-label', name);
      work.remove.hidden = !list && works.length < 2;
      work.remove.setAttribute('aria-label', `移除${name}`);
      work.qty.setAttribute('aria-label', `${name}的數量`);
      work.qty.previousElementSibling.disabled = qtyOf(work) < 2;
      work.item.setCustomValidity(work.item.value ? '' : `請選${name}要裝裱什麼，不確定可以選「其他／不確定」${list ? '，不需要這件就按移除' : ''}`);
      work.size.setCustomValidity(work.size.value ? '' : `請選${name}的尺寸，不知道可以選「還不確定」`);
    });
    worksBox.classList.toggle('in-list', list);
    worksLegend.hidden = list;
    worksHint.hidden = !list;
    worksAdd.textContent = list ? '＋ 再加一件客製作品' : '＋ 再加一件作品';
    window.guanmeiCart.refreshMode();
    const mixed = window.guanmeiCart.kind() === 'mixed';
    [fixedHead, fixedTotal, customHead].forEach((node) => { node.hidden = !mixed; });
    updateStyleHint();
  }
  // 沒有清單時放在表單中間，有清單時搬到清單的客製那一段
  function placeWorks() {
    if (hasList()) { if (worksBox.parentNode !== box) customRows.after(worksBox); }
    else if (worksBox.parentNode === box) form.querySelector('.item-selector').before(worksBox);
  }
  form.querySelector('.item-selector').before(worksBox);
  const sizeRow = sizeSelect.closest('.form-row');
  const sizeLabel = sizeSelect.closest('label');
  makeWork(sizeSelect, customBox).item.addEventListener('change', () => chooseItem(works[0].item.value));
  sizeLabel.remove();
  sizeRow.classList.add('is-single');

  let askShop = false; // 客人選了「不知道，請店家推薦」
  let hadCart = false;
  const framePicker = document.querySelector('.frame-picker');
  // 先記下來（capture），因為選尺寸時表單的選單會馬上跟著換；畫面等框型換好再更新
  framePicker?.addEventListener('click', (event) => {
    if (!(event.isTrusted || event.detail === 77)) return;
    const option = event.target.closest('.frame-option');
    if (option) {
      if (askShop && askEdited && hasList()) keepAskWork();
      picked.frame = { code: option.dataset.code, spec: `W${option.dataset.width} × H${option.dataset.height} mm` };
      askShop = false;
    }
    if (event.target.closest('.standard-size')) { picked.size = true; sizeFrom = 'preview'; sizeUsed = false; }
    if (event.target.closest('.standard-back') && sizeFrom === 'preview' && !picked.size) sizeFrom = '';
  }, true);
  framePicker?.addEventListener('click', () => paintAsk());

  // 請店家推薦的那件在詢價單上填過，後來又去點別的框：那件留成另一件客製作品，不會不見
  function keepAskWork() {
    const [first] = works;
    const values = { item: draftItem, text: first.size.selectedOptions[0]?.textContent, preset: !!first.size.selectedOptions[0]?.dataset.standard, inputs: inputsOf(first).map((input) => input.value), qty: qtyOf(first) };
    askEdited = false;
    draftUsed = true;
    sizeUsed = true;
    draftItem = '';
    first.qty.value = 1;
    const copy = addWork();
    copy.item.value = values.item;
    copy.item.classList.toggle('is-empty', !values.item);
    optionOf(copy.size, values.preset ? '自訂尺寸' : values.text).selected = true;
    inputsOf(copy).forEach((input, index) => { input.value = values.preset ? num([widthInput, heightInput][index].value) : values.inputs[index]; });
    copy.qty.value = values.qty;
    syncCustomSize();
  }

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
    if (list && shownWorks().length) styleHint.textContent = '只用在請店家推薦框型的作品，不會改變清單裡的框。';
    else if (list) styleHint.textContent = '想請門市另外推薦時再選。不會改變你選好的框型，內容以下方訂購清單為準。';
    else if (askShop) styleHint.textContent = '有喜歡的方向再選，門市會照這個推薦框型。沒想法就留「不指定」。';
    else if (picked.frame) styleHint.textContent = '想請門市推薦別的框時，再選一個方向。';
    else styleHint.textContent = '還沒選框也可以詢價。選一個喜歡的方向，門市會照這個推薦框型。';
  }

  const rowItems = new WeakMap();
  let nextFocus = null;
  const focusOf = (node) => (node?.dataset?.act && rowItems.has(node.closest('li')) ? { item: rowItems.get(node.closest('li')), act: node.dataset.act } : null);
  function renderList() {
    const cart = window.guanmeiCart?.items() || [];
    // 清單重畫以後，游標留在同一框的同一個按鈕；那一框被移除就到旁邊那一框
    const active = nextFocus || focusOf(document.activeElement);
    nextFocus = null;
    const fixed = cart.filter((item) => item.price);
    const inOrder = [...fixed, ...cart.filter((item) => !item.price)];
    const makeRow = (item) => {
      const row = el('li');
      rowItems.set(row, item);
      const index = cart.indexOf(item);
      const name = `第 ${inOrder.indexOf(item) + 1} 框`;
      const text = el('span', 'order-list-text');
      text.append(el('b', '', item.code), el('small', '', `${num(item.w)} × ${num(item.h)} 公分${item.mat > 0 ? `，留白每邊 ${num(item.mat)} 公分` : ''}`));
      const amount = el('span', 'order-list-amount');
      amount.append(el('b', '', item.price ? `${item.price} 元／個` : '待報價'));
      const select = itemSelect(`${name}要裝裱什麼`, item.type || '');
      select.dataset.act = 'item';
      select.addEventListener('change', () => window.guanmeiCart.setType(index, select.value));
      const pick = el('label', 'order-list-item', '裝裱項目');
      pick.append(select);
      const button = (act, label, aria, run) => {
        const node = el('button', act === 'remove' ? 'text-link' : '', label);
        node.type = 'button';
        node.dataset.act = act;
        node.setAttribute('aria-label', aria);
        node.addEventListener('click', run);
        return node;
      };
      const minus = button('minus', '−', `${name}減少一個`, () => window.guanmeiCart.setQty(index, item.qty - 1));
      minus.disabled = item.qty < 2;
      const count = el('b', '', String(item.qty));
      const stepper = el('span', 'row-qty');
      stepper.append(minus, count, button('plus', '＋', `${name}增加一個`, () => window.guanmeiCart.setQty(index, item.qty + 1)));
      const tools = el('div', 'order-list-tools', '數量');
      tools.append(stepper, button('remove', '移除', `移除${name}（${item.code}）`, () => {
        const at = inOrder.indexOf(item);
        nextFocus = { item: inOrder[at + 1] || inOrder[at - 1], act: 'remove' };
        window.guanmeiCart.remove(index);
      }));
      row.append(text, amount, pick, tools);
      return row;
    };
    rows.replaceChildren(...fixed.map(makeRow));
    customRows.replaceChildren(...inOrder.slice(fixed.length).map(makeRow));
    rows.hidden = !fixed.length;
    customRows.hidden = fixed.length === cart.length;
    customRows.style.counterReset = `frame ${fixed.length}`;
    fixedTotal.replaceChildren('制式小計', el('b', '', `${fixed.reduce((sum, item) => sum + item.price * item.qty, 0)} 元`), el('small', '', '不含客製作品'));
    box.hidden = cart.length === 0;
    // 清單裡每一框都有自己的尺寸，表單上的「作品尺寸」就不用再選
    form.classList.toggle('has-order-list', cart.length > 0);
    placeWorks();
    manyHint.hidden = !cart.some((item) => item.qty > 1);
    if (hadCart && !cart.length) { picked.frame = null; picked.size = false; sizeFrom = ''; dropUnpickedSize(); }
    // 剛加入第一個框：還空著的作品格子收掉。清單清空：第 1 件原本是清單的框，沒填完整就由下一件補上
    if (!hadCart && cart.length) works.slice(1).filter(isBlank).forEach((work) => { works.splice(works.indexOf(work), 1); work.box.remove(); });
    if (hadCart && !cart.length) { sizeUsed = false; if (!askShop && works.length > 1 && !(works[0].item.value && works[0].size.value)) removeWork(works[0], true); }
    hadCart = cart.length > 0;
    syncCustomSize();
    paintAsk();
    if (active) {
      const row = [...box.querySelectorAll('li')].find((node) => rowItems.get(node) === active.item);
      const control = row?.querySelector(`[data-act="${active.act}"]`);
      (control?.disabled ? row.querySelector('[data-act="plus"]') : control || (cart.length ? worksAdd : works[0].item)).focus();
    }
  }
  const manyHint = el('p', 'many-hint', '同一行有 2 個以上、要裱不同東西時，請在補充需求寫明。');
  box.append(manyHint);
  document.querySelector('.cart-add')?.addEventListener('click', () => { draftUsed = true; sizeUsed = true; });

  // 2 自訂尺寸：寬、高都選填，只擋負數和非數字；結果直接寫進「作品尺寸」
  function syncCustomSize() {
    works.forEach((work) => {
      const option = optionOf(work.size, '自訂尺寸');
      const open = option.selected;
      work.custom.hidden = !open;
      const [width, height] = inputsOf(work).map((input) => {
        input.disabled = !open;
        const bad = input.validity.badInput || Number(input.value) < 0;
        input.setCustomValidity(bad ? '請填 0 以上的數字，不確定可以留空' : '');
        return !bad && Number(input.value) > 0 ? Number(input.value) : 0;
      });
      const part = (label, value) => (value ? `${label} ${value} 公分` : `${label}待確認`);
      option.value = width || height ? `自訂尺寸，${part('寬', width)} × ${part('高', height)}` : '自訂尺寸，尺寸待確認';
    });
    syncWorks();
  }

  sizeSelect?.addEventListener('change', () => {
    chosenSize = sizeSelect.selectedOptions[0]?.textContent || '';
    picked.size = !!sizeSelect.selectedOptions[0]?.dataset.standard;
    sizeFrom = picked.size ? 'preview' : 'form';
    autoSize = false;
    sizeUsed = false;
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
  works[0].box.addEventListener('change', () => { if (hasList() && askShop) askEdited = true; });
  works[0].box.addEventListener('click', (event) => { if (hasList() && askShop && event.target.closest('.work-qty button')) askEdited = true; });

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
    if (!askShop) {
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
      askEdited = false;
      if (askShop && list) {
        if (draftUsed) { heldItem = draftItem; draftItem = ''; }
        if (sizeUsed) { picked.size = false; sizeFrom = ''; chosenSize = ''; dropUnpickedSize(); works[0].size.selectedIndex = 0; works[0].qty.value = 1; }
      }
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
    askAfter.textContent = list ? '清單照舊，這件會另外寫進同一張單，到詢價單可以改項目、尺寸和數量。' : '不用加入清單，填好詢價單就能送出，門市推薦框型後再報價。';
    if (stepTitle) stepTitle.textContent = !askShop ? '確認後加入清單' : '確認後填詢價單';
    frameRow.hidden = list;
    frameText.replaceChildren('框型：', el('b', '', askShop ? '✓ 請店家推薦' : picked.frame ? picked.frame.code : '還沒選'), askShop || !picked.frame ? '' : '（只在預覽看過，還沒加入清單）');
    frameAsk.hidden = askShop;
    frameChange.textContent = askShop || picked.frame ? '回去改選' : '去選框型';
    syncAskSize();
    refreshSteps();
  }
  // steps.js 在這一區收到 input 就會重算第 4、5 步的說明
  function refreshSteps() { workspace?.dispatchEvent(new Event('input')); }
  function setAsk(on) { askShop = on; paintAsk(); }
  askButton.addEventListener('click', () => setAsk(!askShop));
  frameAsk.addEventListener('click', () => { setAsk(true); frameChange.focus(); });
  frameChange.addEventListener('click', () => setTimeout(() => document.querySelector('.pv3-h[data-step="3"]')?.scrollIntoView({ block: 'center' }), 120));

  // 完整選單裡自己輸入的寬高也算選過
  [widthInput, heightInput].forEach((input) => input?.addEventListener('input', (event) => { if ((event.isTrusted || event.detail === 77)) { picked.size = false; sizeFrom = 'preview'; sizeUsed = false; } syncAskSize(); }));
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
    if (!sizeFrom) texts.作品尺寸 = '尺寸待確認（在第 2 步點選尺寸就會帶入）';
    else if (sizeFrom === 'form') texts.作品尺寸 = `${sizeSelect.selectedOptions[0].textContent}（在詢價單選的）`;
    stepSummary.querySelectorAll('dt').forEach((dt) => { if (texts[dt.textContent]) dt.nextElementSibling.textContent = texts[dt.textContent]; });
  }).observe(stepSummary, { childList: true });
  const matText = document.querySelector('.pv3-mat p');
  if (matText) new MutationObserver(() => {
    if (!askShop || !matText.lastChild?.textContent.startsWith(' 約')) return;
    matText.lastChild.textContent = ' 依店家推薦的框型而定';
    if (sizeFrom !== 'preview') matText.childNodes[1].textContent = ' 還沒選，畫面先用示意尺寸';
  }).observe(matText, { childList: true });

  form.addEventListener('reset', () => { works.splice(1).forEach((work) => work.box.remove()); works[0].box.classList.remove('is-missing'); chosenSize = ''; picked.frame = null; picked.size = false; sizeFrom = ''; autoSize = false; askShop = false; wasAsk = false; draftItem = ''; draftUsed = false; sizeUsed = false; askEdited = false; heldItem = ''; setTimeout(() => { syncCustomSize(); paintAsk(); }, 0); });
  // 在框型預覽選制式尺寸時，選單的選項會被程式換掉
  if (sizeSelect) new MutationObserver(() => { dropUnpickedSize(); syncCustomSize(); syncAskSize(); }).observe(sizeSelect, { childList: true });
  if (cartList) new MutationObserver(renderList).observe(cartList, { childList: true });
  dropUnpickedSize();
  renderList();

  const MIXED = '制式訂單＋客製詢價';
  // 送出的資料（LINE 訊息、QR code、複製內容、之後的 Email 通知都用同一份）：
  // 有清單就以清單為準，風格寫明只是推薦方向；請店家推薦或沒選框就照實寫，不帶頁面預設的框
  form.addEventListener('formdata', ({ formData }) => {
    let list = formData.get('cartSummary');
    const cart = window.guanmeiCart.items();
    const mixed = window.guanmeiCart.kind() === 'mixed';
    if (list) {
      const fixed = cart.filter((item) => item.price);
      const inOrder = [...fixed, ...cart.filter((item) => !item.price)];
      const lines = [
        ...inOrder.map(window.guanmeiCart.line),
        ...shownWorks().map((work, index) => `${cart.length + index + 1}. ${work.item.value || '項目未填'}｜框型請店家推薦｜${sizeText(work)}｜${qtyOf(work)} 件｜待報價`)
      ];
      if (mixed) {
        const subtotal = fixed.reduce((sum, item) => sum + item.price * item.qty, 0);
        lines.splice(fixed.length, 0, `制式小計：${subtotal} 元（不含客製作品）`, '【客製，待報價】');
        lines.unshift('【制式，固定價格】');
      }
      list = lines.join('\n');
      formData.set('cartSummary', list);
    }
    const style = formData.get('style');
    if (formData.get('orderType')) {
      formData.set('itemType', formData.get('orderType'));
      formData.set('style', '');
    } else if (style) formData.set('style', list ? `${style}（${shownWorks().length ? '用在請店家推薦框型的作品，' : ''}不變更清單）` : `${style}（請門市照此推薦）`);
    else formData.set('style', '不指定');
    if (list) {
      if (!formData.get('orderType')) formData.set('itemType', mixed ? MIXED : '見訂購清單');
      formData.set('frameCode', `以訂購清單為準\n${list}`);
      ['frameSpec', 'size'].forEach((name) => formData.set(name, '見訂購清單'));
      formData.set('previewMat', '');
    } else {
      // 直接詢價：一件一行，項目、尺寸和數量都在這裡，不另外寫一個整張單的尺寸
      formData.set('itemType', `共 ${works.reduce((sum, work) => sum + qtyOf(work), 0)} 件\n${works.map((work, index) => `${index + 1}. ${workText(work)}`).join('\n')}`);
      formData.set('size', '見裝裱項目');
    }
    if (list) return;
    if (askShop) {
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
    const titled = (text, data) => (data.itemType === MIXED ? text.replace('【冠美相框｜客製裝裱詢價】\n詢價編號：', `【冠美相框｜${MIXED}】\n編號：`) : text);
    window.createLineOrderMessage = (quote, data) => titled(originalMessage(quote, data), data)
      .replace(`\n裝裱項目：${MIXED}`, '')
      .replace('\n裝裱項目：見訂購清單', '')
      .replace('\n作品尺寸：見裝裱項目', '')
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
