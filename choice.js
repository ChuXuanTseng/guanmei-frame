(() => {
 const area=document.querySelector('#frame-preview'), workspace=area.querySelector('.preview-workspace'), picker=area.querySelector('.frame-picker');
 const width=area.querySelector('#artwork-width'),height=area.querySelector('#artwork-height'),mat=area.querySelector('#artwork-mat');
 const fields=[width,height,mat];
 let custom=fields.map(f=>f.value);
 const svg=(content)=>'<svg aria-hidden="true" width="92" height="64" viewBox="0 0 92 64" fill="none" stroke="currentColor" stroke-width="1.7">'+content+'</svg>';
 const fixed=svg('<path d="M3 55V29H22V55Z M29 55V19H53V55Z M60 55V7H89V55Z"/><path opacity=".5" d="M7 51V33H18V51Z M33 51V23H49V51Z M64 51V11H85V51Z"/>');
 const variable=svg('<path d="M6 55V16H69V55Z M11 50V21H64V50Z"/><path d="M6 9V3 M6 6H69 M69 9V3 M77 16H84 M81 16V55 M77 55H84"/><path opacity=".5" stroke-dasharray="3 3" d="M18 27H57V44H18Z"/>');
 const chooser=document.createElement('div');chooser.className='size-choice';
 chooser.innerHTML='<div class="section-kicker"><span>04</span> 線上框型預覽</div><h2>請選擇尺寸類型</h2><div class="size-pair"><button type="button" data-size="standard">'+fixed+'<strong>制式尺寸</strong><span>三種固定尺寸，選好框色即可下單</span><span class="size-list">'+GUANMEI_STANDARD.map(i=>'<span>'+i.w+' × '+i.h+' 公分<b>'+i.price+' 元</b></span>').join('')+'</span><em>選擇制式尺寸 →</em></button><button type="button" data-size="custom">'+variable+'<strong>特殊尺寸</strong><span>依作品大小訂製，由門市報價</span><span class="size-list"><span>自行輸入作品寬、高</span><span>可選全部框款與顏色</span><span>可調整作品四周留白</span></span><em>選擇特殊尺寸 →</em></button></div>';
 const bar=document.createElement('div');bar.className='size-status';bar.innerHTML='<strong></strong><button type="button">重新選擇尺寸類型</button>';
 workspace.before(chooser,bar);
 function choose(){area.dataset.mode='choose';window.scrollTo(0,0)}
 function mode(standard){
   if(area.dataset.mode==='custom')custom=fields.map(f=>f.value);
   area.dataset.mode=standard?'standard':'custom';
   bar.firstChild.textContent=standard?'制式尺寸':'特殊尺寸';
   if(!standard){
     fields.forEach((f,i)=>f.value=custom[i]);
     width.dispatchEvent(new Event('input',{bubbles:true}));
   }
   requestAnimationFrame(()=>{window.dispatchEvent(new Event('resize'));window.guanmeiPreview3D?.sync?.()})
 }
 const more=area.querySelector('.standard-more'),back=area.querySelector('.standard-back');
 more.addEventListener('click',()=>mode(false));
 back.addEventListener('click',()=>mode(true));
 workspace.addEventListener('click',e=>{if(e.target.closest('.standard-back') && area.dataset.mode==='custom'){custom=fields.map(f=>f.value);area.dataset.mode='switching'}},true);
 chooser.addEventListener('click',e=>{
  const opt=e.target.closest('[data-size]');if(!opt)return;
  if(opt.dataset.size==="standard" && !area.querySelector(".standard-size.is-active")) window.guanmeiOrientation="portrait";
  (opt.dataset.size==='standard'?back:more).click();
  bar.lastChild.focus({preventScroll:true});window.scrollTo(0,0)
 });
 function reset(){
  if(area.dataset.mode==='custom')custom=fields.map(f=>f.value);
  choose()
 }
 bar.lastChild.onclick=()=>{reset();chooser.querySelector('button').focus({preventScroll:true})};
 document.querySelectorAll('a[href="#frame-preview"]').forEach(a=>a.addEventListener('click',reset));
 window.addEventListener('hashchange',()=>{if(location.hash==='#frame-preview')reset()});
 document.querySelector('#new-order')?.addEventListener('click',reset);
})();
