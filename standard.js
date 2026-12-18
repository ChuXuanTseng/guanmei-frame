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
  const itemOf = new Map();

  options.querySelectorAll('.frame-option').forEach((option) => {
    const code = option.dataset.code || '';
    const item = items.find((entry) => code === entry.match || code.startsWith(`${entry.match}・`));
    if (!item) return;
    itemOf.set(option, item);
    option.classList.add('is-standard-item');
    const tag = document.createElement('span');
    tag.className = 'frame-standard-tag';
    tag.textContent = `${item.w} × ${item.h} 公分 · ${item.price} 元`;
    option.append(tag);
  });
  if (!itemOf.size) return;

  const bar = document.createElement('div');
  bar.className = 'standard-bar';
  bar.innerHTML = '<ul class="standard-list">' + items.map((item) => `<li><b>${item.match}</b><span>${item.w} × ${item.h} 公分</span><em>${item.price} 元</em></li>`).join('') + '</ul>'
    + '<button class="button standard-more" type="button">需要其他尺寸或框款 <span>→</span></button>'
    + '<button class="text-link standard-back" type="button">← 回到制式尺寸</button>';
  picker.querySelector('.picker-label').after(bar);

  const standardValue = (item) => `制式 ${item.w} × ${item.h} 公分（${item.match}，${item.price} 元）`;

  function applyItem(option) {
    const item = itemOf.get(option);
    if (!item || !picker.classList.contains('is-standard')) return;
    if (widthInput && heightInput) {
      widthInput.value = item.w;
      heightInput.value = item.h;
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
      const plainTab = document.querySelector('.frame-filter-button[data-frame-filter="plain"]');
      if (plainTab && !plainTab.classList.contains('is-active')) plainTab.click();
      const search = document.querySelector('#frame-search');
      if (search && search.value) { search.value = ''; search.dispatchEvent(new Event('input', { bubbles: true })); }
      const selected = options.querySelector('.frame-option.is-selected');
      const target = itemOf.has(selected) ? selected : [...itemOf.keys()].find((option) => !option.hidden) || [...itemOf.keys()][0];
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
  bar.querySelector('.standard-more').addEventListener('click', () => setMode(false));
  bar.querySelector('.standard-back').addEventListener('click', () => setMode(true));
  document.querySelector('#new-order')?.addEventListener('click', () => setTimeout(() => setMode(true), 0));

  setMode(true);
})();
