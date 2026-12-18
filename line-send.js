// 「詢問或報價」走官方 LINE：手機直接開啟官方帳號並帶入詢價內容；
// 電腦沒有登入 LINE 時，改顯示 QR code，用手機 LINE 掃描後開啟同一個帳號、帶入同一份內容。
(() => {
  const button = document.querySelector('#send-order-line');
  const success = document.querySelector('#success-message');
  if (!button || !success || typeof qrcode !== 'function') return;

  const ua = navigator.userAgent || '';
  const isPhone = /Android|iPhone|iPod|iPad/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isPhone) return;

  const PREFIX = 'https://line.me/R/oaMessage/';
  const MAX_URL = 1700; // 再長 QR 會太密，手機不好掃

  const box = document.createElement('div');
  box.className = 'line-qr-box';
  box.hidden = true;
  box.innerHTML = '<canvas class="line-qr-canvas" role="img" aria-label="開啟冠美相框官方 LINE 並帶入詢價內容的 QR code"></canvas>'
    + '<p class="line-qr-caption"><b>用手機 LINE 掃描這個 QR code</b>會開啟冠美相框官方 LINE（@gmgm），並帶入這張詢價單，按下傳送就完成。</p>'
    + '<p class="line-qr-short" hidden>補充需求較長，QR code 只帶入前段；其餘請在 LINE 裡接著說明。</p>'
    + '<button class="text-link line-copy" type="button">或複製詢價內容，貼到電腦版 LINE</button>';
  button.insertAdjacentElement('afterend', box);
  const canvas = box.querySelector('canvas');
  const shortNote = box.querySelector('.line-qr-short');
  const copyButton = box.querySelector('.line-copy');
  const intro = success.querySelector('.subtle');
  const note = document.querySelector('#line-send-note');
  let fullMessage = '';
  const captionHtml = box.querySelector('.line-qr-caption').innerHTML;

  const urlFor = (message) => `${button.href.split('?')[0]}?${encodeURIComponent(message)}`;

  function compact(message) {
    // 沒填的欄位與空行不放進 QR，內容不變、只是比較短
    let lines = message.split('\n').filter((line) => line.trim() && !/：未填寫$/.test(line) && !/^（由冠美相框網站/.test(line));
    let text = lines.join('\n');
    let shortened = false;
    while (urlFor(text).length > MAX_URL) {
      const index = lines.findIndex((line) => line.startsWith('補充需求：') && line.length > 12);
      if (index < 0) break;
      lines[index] = `${lines[index].slice(0, Math.max(12, lines[index].length - 12)).replace(/…$/, '')}…`;
      text = lines.join('\n');
      shortened = true;
    }
    return { text, shortened };
  }

  function draw(url) {
    const qr = qrcode(0, 'L');
    qr.addData(url);
    qr.make();
    const count = qr.getModuleCount();
    const quiet = 4;
    const scale = Math.max(3, Math.ceil(660 / (count + quiet * 2)));
    const size = (count + quiet * 2) * scale;
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, size, size);
    context.fillStyle = '#000';
    for (let row = 0; row < count; row += 1) {
      for (let col = 0; col < count; col += 1) {
        if (qr.isDark(row, col)) context.fillRect((col + quiet) * scale, (row + quiet) * scale, scale, scale);
      }
    }
  }

  function update() {
    const href = button.getAttribute('href') || '';
    const mark = href.indexOf('?');
    if (!href.startsWith(PREFIX) || mark < 0) { box.hidden = true; button.hidden = false; return; }
    try {
      fullMessage = decodeURIComponent(href.slice(mark + 1));
      const { text, shortened } = compact(fullMessage);
      draw(urlFor(text));
      canvas.hidden = false;
      box.querySelector('.line-qr-caption').innerHTML = captionHtml;
      shortNote.hidden = !shortened;
      box.hidden = false;
      button.hidden = true;
      if (intro) intro.textContent = '這台電腦不需要登入 LINE：請拿手機開 LINE 掃描下方 QR code，會開啟冠美官方 LINE 並帶入本次詢價內容，再按傳送，方便我們一對一回覆與報價。';
      if (note) note.textContent = '若尚未加入好友，LINE 會先請你加入冠美相框。';
    } catch (error) {
      // 內容太長放不進 QR code：改請客人複製內容
      canvas.hidden = true;
      shortNote.hidden = true;
      box.querySelector('.line-qr-caption').textContent = '這張單內容較長，放不進 QR code。請按下方複製內容，貼到 LINE 的冠美相框（@gmgm）聊天室；或改用手機開這個網站送出。';
      box.hidden = false;
      button.hidden = true;
    }
  }

  copyButton.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(fullMessage);
      copyButton.textContent = '已複製，請貼到 LINE 的冠美相框聊天室';
    } catch (error) {
      copyButton.textContent = '這個瀏覽器無法自動複製，請改用手機掃描';
    }
  });

  new MutationObserver(update).observe(button, { attributes: true, attributeFilter: ['href'] });
})();
