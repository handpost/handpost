// Handpost の時計（第 1048 版・塊 bk36f1093）。Chrome が裏のタブの時計を間引くので、裏にいる間の待ち時間はここで数えて、時間になったら知らせる。
const T=new Map();
self.onmessage=e=>{ const d=e.data||{}; if(d.cancel){ const t=T.get(d.cancel); if(t){ clearTimeout(t); T.delete(d.cancel); } return; }
  if(typeof d.id==='number'){ T.set(d.id,setTimeout(()=>{ T.delete(d.id); self.postMessage(d.id); },Math.max(0,Number(d.ms)||0))); } };
