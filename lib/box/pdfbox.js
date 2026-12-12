/* Handpost: turns the pages of a PDF into JPEG pictures.
   This page is loaded by the app in a sandboxed frame (sandbox="allow-scripts"), so it has an opaque origin:
   it cannot read the app's storage, keys or letters. It only receives the bytes of one PDF and sends pictures back. */
(function(){ 'use strict';
  /* work only where this page has no origin of its own (inside a sandboxed frame); framed without a sandbox, or opened by itself, it does nothing */
  if(self.origin!=='null') return;
  var lib=null, busy=false;
  /* a hidden frame may not get animation frames, and its timers may be slowed down; the PDF library schedules its drawing with animation frames */
  try{ var seq=0, live={}; window.requestAnimationFrame=function(cb){ var id=++seq; live[id]=1; var ch=new MessageChannel(); ch.port1.onmessage=function(){ if(live[id]){ delete live[id]; try{ cb(Date.now()); }catch(e){} } }; ch.port2.postMessage(0); return id; }; window.cancelAnimationFrame=function(id){ delete live[id]; }; }catch(e){}
  function send(to,m,tr){ try{ to.postMessage(m,'*',tr||[]); }catch(e){} }
  async function load(){ if(lib) return lib; var base=new URL('../pdf/',location.href).href; var m=await import(base+'pdf.min.mjs'); m.GlobalWorkerOptions.workerSrc=base+'pdf.worker.min.mjs'; lib={m:m,base:base}; return lib; }
  /* toDataURL encodes at once; toBlob waits for an idle moment, which a hidden frame gets only after about a second */
  function toJpeg(cv){ try{ var s=cv.toDataURL('image/jpeg',0.86), k=s.indexOf(','); if(k<0||s.indexOf('data:image/jpeg')!==0) return null; var bin=atob(s.slice(k+1)), u=new Uint8Array(bin.length); for(var i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i); return u.buffer; }catch(e){ return null; } }
  async function run(to,q){ var id=q.id, doc=null;
    try{ var L=await load(); var max=Math.max(1,Math.min(200,Number(q.max)||40)), W=Math.max(400,Math.min(2400,Number(q.w)||1600));
      doc=await L.m.getDocument({data:new Uint8Array(q.buf),isEvalSupported:false,enableXfa:false,cMapUrl:L.base+'cmaps/',cMapPacked:true,standardFontDataUrl:L.base+'standard_fonts/'}).promise;
      var total=doc.numPages, n=Math.min(total,max); send(to,{t:'open',id:id,total:total,n:n});
      for(var i=1;i<=n;i++){ var pg=await doc.getPage(i); var v0=pg.getViewport({scale:1}); var sc=Math.min(3,W/Math.max(1,v0.width)), px=v0.width*v0.height*sc*sc; if(px>12e6) sc=sc*Math.sqrt(12e6/px); var side=Math.max(v0.width,v0.height)*sc; if(side>16000) sc=sc*16000/side; /* keep one page under 12 megapixels and 16000 pixels a side */
        var v=pg.getViewport({scale:sc});
        var cv=document.createElement('canvas'); cv.width=Math.ceil(v.width); cv.height=Math.ceil(v.height); var g=cv.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,cv.width,cv.height);
        await pg.render({canvasContext:g,viewport:v}).promise; var ab=toJpeg(cv); var w=cv.width, h=cv.height; try{ pg.cleanup(); }catch(e){} cv.width=0; cv.height=0;
        if(ab) send(to,{t:'page',id:id,i:i,n:n,w:w,h:h,buf:ab},[ab]); else send(to,{t:'page',id:id,i:i,n:n,w:0,h:0,buf:null}); }
      send(to,{t:'done',id:id,total:total,n:n}); }
    catch(e){ send(to,{t:'err',id:id,m:String((e&&e.name)||'').slice(0,40)}); }
    finally{ try{ if(doc) doc.destroy(); }catch(e){} } }
  addEventListener('message',function(ev){ var q=ev.data; if(!q||q.t!=='pdf'||!q.buf||ev.source!==parent) return;
    if(busy){ send(ev.source,{t:'err',id:q.id,m:'busy'}); return; } busy=true; run(ev.source,q).then(function(){ busy=false; },function(){ busy=false; }); });
  send(parent,{t:'ready'});
})();
