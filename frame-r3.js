// 正式站 R3。只覆寫已確認的框材，其餘沿用 grain-clean 的選擇。
(() => {
  const veil = new Set([
    'c718-189d1',
    'c719-4c660',
    'c719-4c661',
    'c723-e8070',
    'c655-423a1',
    'c655-423a0',
    'c680-b37a0',
    'cv061-0a290',
    'c950-d5bf1',
    'c440-75761',
    'ca01-7d5d3',
    'ca01-7d5d2',
    'ca01-7d5d0',
    'c415-c9001',
    'c668-d5131',
    'c682-7be80',
    'c725-2ca60',
    'c888-35960'
  ]);
  const prior = window.guanmeiGrainUrl;
  const priorHd = window.guanmeiHdUrl;
  const hd = new Set(window.GUANMEI_HD);
  const local = new Set(['c416-bb9f0', 'cd01-fe7d0']);
  window.guanmeiGrainUrl = (id) => {
    if (local.has(id)) return `assets/frames/grain-r3/${id}-grain.png`;
    if (veil.has(id)) return `assets/frames/grain-veil/${id}-grain.jpg?v=20261224-r3`;
    return prior(id);
  };
  window.guanmeiHdUrl = (id) => {
    if (local.has(id)) return window.guanmeiGrainUrl(id);
    if (veil.has(id) && hd.has(id)) return `assets/frames/grain-hd-veil/${id}-grain.jpg?v=20261224-r3`;
    return priorHd(id);
  };
})();
