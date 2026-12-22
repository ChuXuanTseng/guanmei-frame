// 只給預覽版用：列出修過反光的框條，並可切換「修掉後／現在」對照。
(() => {
  const list = [["c457-86f71", "457・銀"], ["c457-86f70", "457・金"], ["c433-d1440", "433・正紅"], ["c710-68391", "710 中・金"], ["c453-c9e32", "453・銀"], ["c727-9dd21", "727・銀"], ["c727-9dd20", "727・金"], ["c660-c3e61", "660・銀"], ["cg242-c7a50", "G242・金"], ["cg242-7fd11", "G242 小・銀"], ["c806-64601", "806 小・銀"], ["c695-e6ea1", "695・柚"], ["ca08-1c040", "A08・藍"], ["cg242-c7a51", "G242・銀"], ["c854-7e330", "854・銀"], ["c655-423a1", "655・咖"], ["c718-189d1", "718・咖"], ["c750-cbcf0", "750・咖"], ["cv061-0a290", "V061・咖"], ["c723-e8070", "723・紅"], ["c342-ec340", "342・咖"], ["c440-75761", "440・咖"], ["c416-bb9f0", "416・咖"], ["c710-68390", "710 中・銀"], ["c952-e7360", "952・咖啡"]];
  const params = new URLSearchParams(location.search);
  const old = params.get('v') === 'old';
  if (old) { window.guanmeiGrainUrl = window.guanmeiGrainOriginal; window.guanmeiHdUrl = () => ''; }
  const bar = document.querySelector('#glare-bar');
  const pick = list.some(([id]) => id === params.get('f')) ? params.get('f') : '';
  const css = document.createElement('style');
  css.textContent = '.glare-bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;margin:24px 0 0;padding:12px 16px;border:1px solid #d4c7ad;border-radius:12px;background:#f5f1df;color:#2d251a;font-size:15px}.glare-bar label{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;font-size:15px;color:inherit}.glare-bar label select{appearance:auto;width:auto;min-width:150px;font-size:16px;padding:8px 10px;border:1px solid #b38967;border-radius:8px;background:#fff;color:#2d251a;min-height:44px}.glare-bar + .preview-workspace{margin-top:18px}.glare-bar div{display:flex;border:1px solid #b38967;border-radius:8px;overflow:hidden}.glare-bar button{font:inherit;border:0;padding:8px 16px;min-height:44px;background:#fff;color:inherit;cursor:pointer}.glare-bar button[aria-pressed=true]{background:#956235;color:#fff}';
  document.head.append(css);
  bar.innerHTML = `<label>預覽版：修過反光的 ${list.length} 款 <select><option value="">選一款來看</option>${list.map(([id, name]) => `<option value="${id}"${id === pick ? ' selected' : ''}>${name}</option>`).join('')}</select></label><div role="group" aria-label="對照"><button type="button" data-v="new" aria-pressed="${!old}">修掉後</button><button type="button" data-v="old" aria-pressed="${old}">現在</button></div>`;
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
