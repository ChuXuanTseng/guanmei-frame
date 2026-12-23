// 冠美相框｜即時預覽用的框條貼圖裡，這幾款已把照片的反光抹平（grain-clean、grain-hd-clean）。
// 要排在 frames-extra.js 後面、script.js 前面。縮圖和「看細節」仍是原本的實拍照片。
(() => {
  const REV = '20261223-g5';
  const clean = new Set(["c457-86f71", "c457-86f70", "c433-d1440", "c710-68391", "c453-c9e32", "c727-9dd21", "c727-9dd20", "c660-c3e61", "cg242-c7a50", "cg242-7fd11", "c806-64601", "c695-e6ea1", "ca08-1c040", "cg242-c7a51", "c854-7e330", "c655-423a1", "c718-189d1", "c750-cbcf0", "cv061-0a290", "c723-e8070", "c342-ec340", "c440-75761", "c416-bb9f0", "c710-68390", "c952-e7360", "c413a-0b0e0", "c880-50270", "c680-b37a0"]);
  const original = window.guanmeiGrainUrl;
  window.guanmeiGrainUrl = (id) => (clean.has(id) ? `assets/frames/grain-clean/${id}-grain.jpg?v=${REV}` : original(id));
  window.guanmeiHdUrl = (id) => (clean.has(id) ? `assets/frames/grain-hd-clean/${id}-grain.jpg?v=${REV}` : '');
})();
