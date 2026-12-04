(function(){
  /* ---- canonical source, captured before anything runs ---- */
  var keepEls=[].slice.call(document.querySelectorAll('[data-keep]')).filter(function(el){return el.parentElement===document.body||el.parentElement===document.head||el.parentElement===document.documentElement;});
  var site=document.getElementById('site');
  var pristineSite=site.cloneNode(true);
  var keepSrc=keepEls.map(function(el){return el===site?null:el.outerHTML;});
  var ED_SEL='h1,h2,h3,p,li,td,th,figcaption,.nums b,.nums span';
  function editables(root){return [].slice.call(root.querySelectorAll(ED_SEL)).filter(function(el){
    return !el.closest('.editbar,.copy,.math,.go,nav,.flow h3') && !el.classList.contains('go') && !(el.tagName==='LI'&&el.closest('.xp'));
  });}

  /* ---- routing ---- */
  var views=[].slice.call(document.querySelectorAll('[data-view]'));
  var pages={'spring-tester':1,accessibath:1,'ground-station':1,resume:1};
  var sections={projects:1,contact:1,top:1};
  function route(){
    var id=(location.hash||'').slice(1);
    var view=pages[id]?id:'home';
    views.forEach(function(v){v.hidden=v.getAttribute('data-view')!==view});
    document.querySelectorAll('[data-nav]').forEach(function(a){var k=a.getAttribute('data-nav');var on=pages[id]?k===id:(sections[id]&&id!=='top'?k===id:false);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
    if(pages[id]||!id||id==='top'){window.scrollTo({top:0,left:0,behavior:'instant'});return;}
    if(sections[id]){var el=document.getElementById(id); if(el) el.scrollIntoView();}
  }
  window.addEventListener('hashchange',route); route();

  /* ---- copy email ---- */
  [].slice.call(document.querySelectorAll('[data-copy]')).forEach(function(btn){
    btn.addEventListener('click',function(){
      if(document.body.classList.contains('editing')) return;
      var el=document.getElementById(btn.getAttribute('data-copy'));
      function sel(){var r=document.createRange();r.selectNodeContents(el);var s=getSelection();s.removeAllRanges();s.addRange(r);btn.textContent='Selected';}
      try{navigator.clipboard.writeText(el.textContent).then(function(){btn.textContent='Copied';},sel);}catch(e){sel();}
      setTimeout(function(){btn.textContent='Copy'},2000);
    });
  });

  /* ---- resume PDF: use the built-in copy when the separate file isn't there ---- */
  (function(){
    var a=document.getElementById('pdfLink'), d=document.getElementById('resume-pdf'); if(!a||!d) return;
    function useBlob(){try{var bin=atob(d.textContent.trim()),u=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);a.href=URL.createObjectURL(new Blob([u],{type:'application/pdf'}));}catch(e){}}
    if(location.protocol==='file:'){useBlob();return;}
    try{fetch(a.getAttribute('href'),{method:'HEAD'}).then(function(r){if(!r.ok)useBlob();},useBlob);}catch(e){useBlob();}
  })();

  /* ---- carousel ---- */
  [].slice.call(document.querySelectorAll('.carousel')).forEach(function(c){
    var track=c.querySelector('.car-track'), slides=[].slice.call(c.querySelectorAll('.car-slide'));
    var dots=[].slice.call(c.querySelectorAll('.car-dot')), btns=[].slice.call(c.querySelectorAll('.car-btn'));
    function cur(){return Math.round(track.scrollLeft/(slides[0].offsetWidth+16))||0;}
    var pending=null,pt;
    function go(i){i=Math.max(0,Math.min(slides.length-1,i));pending=i;mark(i);clearTimeout(pt);pt=setTimeout(function(){pending=null;sync();},1200);track.scrollTo({left:slides[i].offsetLeft-track.offsetLeft,behavior:'smooth'});}
    function mark(i){dots.forEach(function(d,k){d.setAttribute('aria-current',k===i?'true':'false');});btns[0].disabled=i===0;btns[1].disabled=i===slides.length-1;}
    function sync(){var i=cur();if(pending!==null){if(i!==pending)return;pending=null;}mark(i);}
    btns.forEach(function(b){b.addEventListener('click',function(){go((pending!==null?pending:cur())+Number(b.getAttribute('data-dir')));});});
    dots.forEach(function(d){d.addEventListener('click',function(){go(Number(d.getAttribute('data-i')));});});
    track.addEventListener('keydown',function(e){if(e.key==='ArrowRight'){e.preventDefault();go((pending!==null?pending:cur())+1);}if(e.key==='ArrowLeft'){e.preventDefault();go((pending!==null?pending:cur())-1);}});
    var t;track.addEventListener('scroll',function(){clearTimeout(t);t=setTimeout(sync,60);});
    sync();
  });
  window.addEventListener('hashchange',function(){setTimeout(function(){document.querySelectorAll('.car-track').forEach(function(t){t.dispatchEvent(new Event('scroll'));});},50);});

  /* ---- in-place editing (owner/editors only) ---- */
  var live=editables(site), originals={}, dirty={}, bar, hint, artifactApi=null;

  function clean(node){
    var ok={STRONG:1,EM:1,B:1,I:1,A:1,BR:1,SUB:1,SUP:1};
    var out=document.createDocumentFragment();
    [].slice.call(node.childNodes).forEach(function(n){
      if(n.nodeType===3){out.appendChild(document.createTextNode(n.nodeValue));}
      else if(n.nodeType===1){
        if(ok[n.tagName]){var e=document.createElement(n.tagName);if(n.tagName==='A'&&/^(https?:|#|mailto:)/.test(n.getAttribute('href')||''))e.setAttribute('href',n.getAttribute('href'));e.appendChild(clean(n));out.appendChild(e);}
        else if(n.tagName==='DIV'||n.tagName==='P'){out.appendChild(document.createTextNode(' '));out.appendChild(clean(n));}
        else out.appendChild(clean(n));
      }
    });
    return out;
  }
  function htmlOf(el){var d=document.createElement('div');d.appendChild(clean(el));return d.innerHTML.replace(/\u00A0/g,' ').trim();}

  function build(){
    var copy=pristineSite.cloneNode(true);
    var targets=editables(copy);
    Object.keys(dirty).forEach(function(i){var t=targets[i];if(t)t.innerHTML=htmlOf(live[i]);});
    var reset=(document.head.querySelector('style')||{}).textContent||':root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0;font:14px system-ui,sans-serif;background:#fafafa}img{max-width:100%}[hidden]{display:none!important}';
    var parts=keepEls.map(function(el,k){return el===site?copy.outerHTML:keepSrc[k];});
    return '<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>'+reset+'</style></head><body>'+parts.join('\n')+'';
  }

  function setBar(mode,msg){
    bar.innerHTML='';
    if(msg){var m=document.createElement('span');m.className='msg';m.textContent=msg;bar.appendChild(m);}
    function b(label,cls,fn){var x=document.createElement('button');x.type='button';x.className='btn '+cls;x.textContent=label;x.addEventListener('click',fn);bar.appendChild(x);return x;}
    if(mode==='idle') b('Edit page','solid',startEdit);
    if(mode==='editing'){b('Cancel','',cancelEdit);b('Save changes','solid',save);}
    if(mode==='saving'){}
  }
  function startEdit(){
    document.body.classList.add('editing');
    live.forEach(function(el,i){el.setAttribute('contenteditable','true');el.setAttribute('data-ed',String(i));el.spellcheck=true;});
    hint=document.createElement('div');hint.className='edit-hint';hint.textContent='Click any text to edit it. Links still work from the menu.';document.body.appendChild(hint);
    setBar('editing');
  }
  function stopEdit(){
    document.body.classList.remove('editing');
    live.forEach(function(el){el.removeAttribute('contenteditable');el.removeAttribute('data-ed');});
    if(hint){hint.remove();hint=null;}
  }
  function cancelEdit(){
    Object.keys(dirty).forEach(function(i){live[i].innerHTML=originals[i];});
    dirty={};originals={};stopEdit();setBar('idle');
  }
  function save(){
    if(!Object.keys(dirty).length){stopEdit();setBar('idle','No changes');return;}
    var html=build();
    stopEdit();setBar('saving','Saving\u2026');
    artifactApi.publish(html).then(function(){setBar('saving','Saved');},function(err){
      var c=err&&err.code;
      if(c==='conflict') setBar('saving','A newer version was saved. Reloading\u2026');
      else if(c==='not_writer'||c==='not_granted'||c==='not_declared'||c==='consent_required'||c==='capability_disabled'){bar.remove();}
      else if(c==='too_large') {startEdit();setBar('editing','Too large to save');}
      else {startEdit();setBar('editing','Couldn\u2019t save. Try again.');}
    });
  }

  site.addEventListener('input',function(e){
    var el=e.target.closest&&e.target.closest('[data-ed]'); if(!el) return;
    var i=el.getAttribute('data-ed'); if(!(i in originals)) originals[i]=pristineHTML(i);
    dirty[i]=1;
  });
  function pristineHTML(i){var t=editables(pristineSite)[i];return t?t.innerHTML:'';}
  site.addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target.closest&&e.target.closest('[data-ed]')){e.preventDefault();}});
  site.addEventListener('paste',function(e){
    var el=e.target.closest&&e.target.closest('[data-ed]'); if(!el) return;
    e.preventDefault();var t=(e.clipboardData||window.clipboardData).getData('text').replace(/\s+/g,' ');
    document.execCommand('insertText',false,t);
  });
  site.addEventListener('click',function(e){
    if(!document.body.classList.contains('editing')) return;
    if(e.target.closest('[data-ed]')&&e.target.closest('a')) e.preventDefault();
  },true);

  var started=false;
  function init(){
    if(started||!(window.claude&&window.claude.use)) return; started=true;
    Promise.all([window.claude.use('artifact'),window.claude.use('user')]).then(function(r){
      artifactApi=r[0]; var user=r[1];
      if(!artifactApi) return;
      return (user?user.canEdit():Promise.resolve(true)).then(function(can){
        if(!can) return;
        bar=document.createElement('div');bar.className='editbar';document.body.appendChild(bar);setBar('idle');
      });
    }).catch(function(){});
  }
  init(); if(!started) window.addEventListener('load',init);
})();

(function(){
  var cur={x:0,y:-400,r:0},tgt={x:0,y:-400,r:0},raf=0,banner=null;
  function apply(){
    if(!banner) return;
    cur.x+=(tgt.x-cur.x)*.18; cur.y+=(tgt.y-cur.y)*.18; cur.r+=(tgt.r-cur.r)*.12;
    var v=banner.querySelector('.veil');
    [v,banner].forEach(function(el){ if(!el) return; el.style.setProperty('--mx',cur.x.toFixed(1)+'px'); el.style.setProperty('--my',cur.y.toFixed(1)+'px'); el.style.setProperty('--r',cur.r.toFixed(1)+'px'); });
    if(Math.abs(tgt.x-cur.x)+Math.abs(tgt.y-cur.y)+Math.abs(tgt.r-cur.r)>.5) raf=requestAnimationFrame(apply); else raf=0;
  }
  function kick(){ if(!raf) raf=requestAnimationFrame(apply); }
  document.addEventListener('pointermove',function(e){
    var b=e.target&&e.target.closest&&e.target.closest('.hero-banner');
    if(!b){ if(banner){tgt.r=0;kick();} return; }
    var rc=b.getBoundingClientRect(), x=e.clientX-rc.left, y=e.clientY-rc.top;
    if(banner!==b){banner=b;cur.x=x;cur.y=y;}
    tgt.x=x; tgt.y=y; tgt.r=Math.max(150,Math.min(240,rc.width*.14)); kick();
  },{passive:true});
  document.addEventListener('click',function(e){
    var b=e.target.closest&&e.target.closest('.theme-toggle'); if(!b) return;
    var r=document.documentElement, n=r.getAttribute('data-theme')==='dark'?'light':'dark';
    r.setAttribute('data-theme',n); try{localStorage.setItem('sl-theme2',n)}catch(err){}
  });
  document.addEventListener('pointerleave',function(){tgt.r=0;kick();});
})();
