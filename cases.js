// 相框案例依裝裱項目篩選：從「裝裱項目」點圖片過來時，只顯示那個項目的案例。
(() => {
  const section = document.querySelector('#collection');
  const grid = section?.querySelector('.case-grid');
  const cards = [...(grid?.querySelectorAll('.case-card[data-type]') || [])];
  if (!section || !grid || !cards.length) return;
  const types = [...new Set(cards.map((card) => card.dataset.type))];

  const bar = document.createElement('div');
  bar.className = 'section-shell case-filter';
  bar.innerHTML = '<div class="case-filter-list" role="group" aria-label="依裝裱項目看案例">'
    + ['', ...types].map((type) => `<button type="button" class="case-filter-button" data-type="${type}" aria-pressed="false">${type || '全部'}</button>`).join('')
    + '</div><p class="case-filter-note" hidden></p>';
  grid.before(bar);
  const note = bar.querySelector('.case-filter-note');

  function apply(type, label) {
    const known = types.includes(type);
    const current = known ? type : '';
    cards.forEach((card) => { card.hidden = !!current && card.dataset.type !== current; });
    bar.querySelectorAll('.case-filter-button').forEach((button) => {
      const on = button.dataset.type === current;
      button.classList.toggle('is-active', on);
      button.setAttribute('aria-pressed', String(on));
    });
    if (type && !known) {
      note.textContent = `「${label || type}」的案例照片還沒放上來，先看看其他項目的案例；也可以直接詢價，我們再提供照片。`;
      note.hidden = false;
    } else note.hidden = true;
  }

  bar.addEventListener('click', (event) => {
    const button = event.target.closest('.case-filter-button');
    if (button) apply(button.dataset.type);
  });
  // 直接按上方「相框案例」分頁時，回到全部案例
  document.querySelector('.main-nav a[data-tab="cases"]')?.addEventListener('click', () => apply(''));

  window.guanmeiCases = {
    show(type, label) {
      apply(type, label);
      if (location.hash === '#collection') window.scrollTo({ top: 0, behavior: 'smooth' });
      else location.hash = 'collection';
    }
  };
  apply('');
})();
