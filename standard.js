// 預覽區先顯示「制式尺寸」的框；需要其他尺寸或框款再按按鈕進完整選單。
(() => {
  const items = window.GUANMEI_STANDARD || [];
  const picker = document.querySelector('.frame-picker');
  const options = picker?.querySelector('.frame-options');
  if (!picker || !options || !items.length) return;

  const widthInput = document.querySelector('#artwork-width');
  const heightInput = document.querySelector('#artwork-height');
  const sizeSelect = document.querySelector('select[name="size"]');
  const labelText = picker.querySelector('.picker-label span');
  const labelHint = picker.querySelector('.picker-label p');
  const fullLabel = [labelText?.textContent, labelHint?.textContent];
  const matches = (option, item) => {
    const code = option.dataset.code || '';
    return code === item.match || code.startsWith(`${item.match}・`);
  };
  const allOptions = [...options.querySelectorAll('.frame-option')];
  const usable = items.filter((item) => allOptions.some((option) => matches(option, item)));
  if (!usable.length) return;
  let active = usable[0];
  const tags = new Map();
  allOptions.forEach((option) => {
    if (!usable.some((item) => matches(option, item))) return;
    const tag = document.createElement('span');
    tag.className = 'frame-standard-tag';
    option.append(tag);
    tags.set(option, tag);
  });
  // itemOf：目前選的尺寸可以用的框
  const itemOf = { has: (option) => !!option && tags.has(option) && matches(option, active), get: (option) => (itemOf.has(option) ? active : null), keys: () => [...tags.keys()].filter((option) => matches(option, active)) };

  const bar = document.createElement('div');
  bar.className = 'standard-bar';
  bar.innerHTML = '<div class="standard-list" role="group" aria-label="選擇制式尺寸">' + usable.map((item, index) => `<button type="button" class="standard-size" data-index="${index}" aria-pressed="false"><b>${item.w} × ${item.h} 公分</b><em>${item.price} 元</em><span>${item.match}</span></button>`).join('') + '</div>'
    + '<button class="button standard-more" type="button">需要其他尺寸或框款 <span>→</span></button>'
    + '<button class="text-link standard-back" type="button">← 切換至制式尺寸</button>';
  picker.querySelector('.picker-label').after(bar);

  function showActive() {
    bar.querySelectorAll('.standard-size').forEach((button) => {
      const on = usable[Number(button.dataset.index)] === active;
      button.classList.toggle('is-active', on);
      button.setAttribute('aria-pressed', String(on));
    });
    tags.forEach((tag, option) => {
      const on = matches(option, active);
      option.classList.toggle('is-standard-item', on);
      tag.textContent = `${active.w} × ${active.h} 公分 · ${active.price} 元`;
    });
  }

  const standardValue = (item) => `制式 ${item.w} × ${item.h} 公分（${item.match}，${item.price} 元）`;

  function applyItem(option) {
    const item = itemOf.get(option);
    if (!item || !picker.classList.contains('is-standard')) return;
    if (widthInput && heightInput) {
      const landscape = window.guanmeiOrientation === 'landscape';
      widthInput.value = landscape ? item.h : item.w;
      heightInput.value = landscape ? item.w : item.h;
      widthInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (sizeSelect) {
      sizeSelect.querySelector('option[data-standard]')?.remove();
      const choice = new Option(standardValue(item), standardValue(item));
      choice.dataset.standard = '1';
      sizeSelect.add(choice, 1);
      sizeSelect.value = choice.value;
    }
  }

  function setMode(standard) {
    picker.classList.toggle('is-standard', standard);
    [widthInput, heightInput].forEach((input) => { if (input) input.readOnly = standard; });
    if (labelText) labelText.textContent = standard ? '制式尺寸・可直接下單' : fullLabel[0];
    if (labelHint) labelHint.textContent = standard ? '固定尺寸與價格，選顏色就能預覽' : fullLabel[1];
    if (standard) {
      showActive();
      const plainTab = document.querySelector('.frame-filter-button[data-frame-filter="plain"]');
      if (plainTab && !plainTab.classList.contains('is-active')) plainTab.click();
      const search = document.querySelector('#frame-search');
      if (search && search.value) { search.value = ''; search.dispatchEvent(new Event('input', { bubbles: true })); }
      const selected = options.querySelector('.frame-option.is-selected');
      const target = itemOf.has(selected) ? selected : itemOf.keys().find((option) => !option.hidden) || itemOf.keys()[0];
      if (target !== selected) target.click();
      applyItem(target);
    } else if (sizeSelect?.selectedOptions[0]?.dataset.standard) {
      sizeSelect.querySelector('option[data-standard]').remove();
      sizeSelect.selectedIndex = 0;
    } else {
      sizeSelect?.querySelector('option[data-standard]')?.remove();
    }
  }

  options.addEventListener('click', (event) => {
    const option = event.target.closest('.frame-option');
    if (option) setTimeout(() => applyItem(option), 0);
  });
  bar.querySelectorAll('.standard-size').forEach((button) => {
    button.addEventListener('click', () => { active = usable[Number(button.dataset.index)]; setMode(true); });
  });
  window.guanmeiStandardRefresh = () => { if (picker.classList.contains('is-standard')) applyItem(options.querySelector('.frame-option.is-selected')); };
  bar.querySelector('.standard-more').addEventListener('click', () => setMode(false));
  bar.querySelector('.standard-back').addEventListener('click', () => setMode(true));
  document.querySelector('#new-order')?.addEventListener('click', () => setTimeout(() => setMode(true), 0));

  setMode(false);
})();
