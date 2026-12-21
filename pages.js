// 分頁切換：上方選單點哪一頁就只顯示那一頁。網址的 # 仍沿用原本的區塊名稱，所以舊連結和頁面內的按鈕都照常運作。
(() => {
  const root = document.documentElement;
  if (!root.classList.contains('js-pages')) return;
  const pages = [...document.querySelectorAll('main > [data-page]')];
  const tabs = [...document.querySelectorAll('.main-nav a[data-tab]')];
  if (!pages.length) return;

  function resolve(hash) {
    let id = '';
    try { id = decodeURIComponent(String(hash || '').replace(/^#/, '')); } catch (error) { id = ''; }
    if (!id || id === 'top') return { page: 'home', target: null };
    const element = document.getElementById(id);
    const section = element ? element.closest('main > [data-page]') : null;
    if (!section) return { page: root.dataset.page || 'home', target: null, unknown: true };
    const first = pages.find((item) => item.dataset.page === section.dataset.page);
    return { page: section.dataset.page, target: element === first ? null : element };
  }

  function show(hash, initial) {
    const { page, target, unknown } = resolve(hash);
    const changed = root.dataset.page !== page;
    root.dataset.page = page;
    tabs.forEach((tab) => {
      const on = tab.dataset.tab === page;
      tab.classList.toggle('is-current', on);
      if (on) tab.setAttribute('aria-current', 'page'); else tab.removeAttribute('aria-current');
    });
    if (changed || initial) {
      // 預覽區在隱藏時量不到大小，換頁後請它重新計算
      window.dispatchEvent(new Event('resize'));
      window.guanmeiPreview3D?.sync?.();
    }
    if (unknown) return;
    const behavior = changed || initial ? 'instant' : 'smooth';
    if (target) target.scrollIntoView({ behavior, block: 'start' });
    else if (!initial || window.scrollY) window.scrollTo({ top: 0, behavior });
  }

  window.addEventListener('hashchange', () => show(location.hash, false));
  // 點到目前這一頁的分頁時網址不會變，直接回到這頁最上面
  tabs.forEach((tab) => tab.addEventListener('click', () => {
    if (tab.getAttribute('href') === (location.hash || '#top') && tab.dataset.tab === root.dataset.page) window.scrollTo({ top: 0, behavior: 'smooth' });
  }));
  document.querySelector('.back-top')?.addEventListener('click', (event) => {
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  window.guanmeiPages = { show: (id) => { if (location.hash === `#${id}`) show(location.hash, false); else location.hash = id; } };
  show(location.hash, true);
})();
