// 只給預覽版用：列出修過反光的框條，並可切換「修掉後／現在」對照。
(() => {
  const list = [["c718-189d1", "718・咖"], ["c719-4c660", "719・咖"], ["c719-4c661", "719・紅"], ["c723-e8070", "723・紅"], ["c655-423a1", "655・咖"], ["c655-423a0", "655・咖金"], ["c416-bb9f0", "416・咖"], ["c680-b37a0", "680・咖"], ["cv061-0a290", "V061・咖"], ["cd921-657f0", "D921・寶藍"], ["c679-bc1d0", "679・咖"], ["c950-d5bf1", "950・紅"], ["c440-75761", "440・咖"], ["ca01-7d5d3", "A01・咖啡"], ["ca01-7d5d2", "A01・紅"], ["ca01-7d5d0", "A01・寶藍"], ["c415-98001", "415・紅"], ["c415-c9001", "415 大・紅"], ["c668-d5131", "668・咖"], ["c682-7be80", "682 大・咖"], ["c721-29c00", "721・灰"], ["c725-2ca60", "725・咖"], ["c888-35960", "888・咖"], ["cd01-fe7d0", "D01・咖"]];
  const params = new URLSearchParams(location.search);
  const old = params.get('v') === 'old';
  if (!old) {
    const ids = new Set(list.map(([id]) => id));
    const grain = window.guanmeiGrainUrl;
    const hd = window.guanmeiHdUrl;
    window.guanmeiGrainUrl = (id) => (ids.has(id) ? `assets/frames/grain-veil/${id}-grain.jpg?v=20261223-g7` : grain(id));
    window.guanmeiHdUrl = (id) => (ids.has(id) ? `assets/frames/grain-hd-veil/${id}-grain.jpg?v=20261223-g7` : hd(id));
  }
  const bar = document.querySelector('#glare-bar');
  const pick = list.some(([id]) => id === params.get('f')) ? params.get('f') : '';
  const css = document.createElement('style');
  css.textContent = '.glare-bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;margin:24px 0 0;padding:12px 16px;border:1px solid #d4c7ad;border-radius:12px;background:#f5f1df;color:#2d251a;font-size:15px}.glare-bar label{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;font-size:15px;color:inherit}.glare-bar label select{appearance:auto;width:auto;min-width:150px;font-size:16px;padding:8px 10px;border:1px solid #b38967;border-radius:8px;background:#fff;color:#2d251a;min-height:44px}.glare-bar + .preview-workspace{margin-top:18px}.glare-bar div{display:flex;border:1px solid #b38967;border-radius:8px;overflow:hidden}.glare-bar button{font:inherit;border:0;padding:8px 16px;min-height:44px;background:#fff;color:inherit;cursor:pointer}.glare-bar button[aria-pressed=true]{background:#956235;color:#fff}';
  document.head.append(css);
  bar.innerHTML = `<label>預覽版：這次修的 ${list.length} 款 <select><option value="">選一款來看</option>${list.map(([id, name]) => `<option value="${id}"${id === pick ? ' selected' : ''}>${name}</option>`).join('')}</select></label><div role="group" aria-label="對照"><button type="button" data-v="new" aria-pressed="${!old}">修掉後</button><button type="button" data-v="old" aria-pressed="${old}">現在</button></div>`;
  const select = bar.querySelector('select');
  const choose = (id) => {
    const option = document.querySelector(`.frame-option[data-frame="${id}"]`);
    if (!option) return;
    // 這些款式不是制式框，先切到完整款式，免得帶著制式價格
    if (document.querySelector('.frame-picker')?.classList.contains('is-standard')) document.querySelector('.standard-more')?.click();
    document.querySelector(`[data-frame-filter="${option.dataset.category}"]`)?.click();
    option.click();
  };
  select.addEventListener('change', () => { if (select.value) choose(select.value); });
  bar.addEventListener('click', (event) => {
    const v = event.target.closest('button')?.dataset.v;
    if (!v || (v === 'old') === old) return;
    const id = document.querySelector('.frame-option.is-selected')?.dataset.frame || '';
    const next = new URLSearchParams();
    if (list.some(([row]) => row === id)) next.set('f', id);
    if (v === 'old') next.set('v', 'old');
    location.href = `${location.pathname}${next.size ? `?${next}` : ''}#frame-preview`;
  });
  if (pick) window.addEventListener('load', () => choose(pick));
})();
