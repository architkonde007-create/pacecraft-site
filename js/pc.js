// Pacecraft motion engine v4: scroll-scrubbed sequences, theme switching, reveals, light-up text.
(()=>{
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const smooth=t=>t*t*(3-2*t);

// reveals
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{rootMargin:'0px 0px -8% 0px',threshold:.12});
$$('.rv').forEach(el=>io.observe(el));

// light-up statements: split into words
$$('.lightup').forEach(el=>{
  const walk=n=>{[...n.childNodes].forEach(c=>{
    if(c.nodeType===3){const f=document.createDocumentFragment();
      c.textContent.split(/(\s+)/).forEach(w=>{if(!w)return;if(/^\s+$/.test(w))f.append(w);else{const s=document.createElement('span');s.className='wd';s.textContent=w;f.append(s)}});
      c.replaceWith(f)}
    else if(c.nodeType===1&&!c.classList.contains('wd'))walk(c)})};
  walk(el); el._w=$$('.wd',el);
});

// connection speed, measured from what this visit has already downloaded (Mbps; null = not known yet)
function mbps(from){const e=performance.getEntriesByType('resource').filter(r=>r.encodedBodySize>15000&&r.responseEnd&&r.startTime>=(from||0)).sort((x,y)=>x.startTime-y.startTime);
  let b=0,t=0,end=0;e.forEach(r=>{b+=r.encodedBodySize;t+=Math.max(0,r.responseEnd-Math.max(end,r.responseStart||r.startTime));end=Math.max(end,r.responseEnd)});return b>150000?b*8/Math.max(t,1)/1000:null}
const saver=()=>{const c=navigator.connection;return !!c&&c.saveData};
performance.setResourceTimingBufferSize&&performance.setResourceTimingBufferSize(3000);
let slowNet=saver()||/2g|3g/.test((navigator.connection||{}).effectiveType||''); // browser's guess, until measured
// one download queue for all scroll frames: the section on screen goes first, coarse frames before fine ones,
// and only a few at a time until the connection is known to be fast, so films and text are never stuck behind them
const Q=[];let flying=0,fastNet=false;
const inView=s=>{const r=s.getBoundingClientRect();return r.top<innerHeight&&r.bottom>0};
function pump(){while(Q.length&&flying<(fastNet?16:4)){let b=0,bs=1e9;const seen=new Map();
    Q.forEach((q,k)=>{if(!seen.has(q.sec))seen.set(q.sec,inView(q.sec)?0:10);const v=seen.get(q.sec)+q.tier;if(v<bs){bs=v;b=k}});
    const q=Q.splice(b,1)[0];flying++;q.go(()=>{flying--;pump()})}}

// two full-screen products in a row: the second is laid over the end of the first, so one dissolves into the other
$$('.fullseq').forEach(b=>{const a=b.previousElementSibling;if(a&&a.classList.contains('fullseq')){a.classList.add('ov-out');b.classList.add('ov-in')}});

// scroll sequences
const seqs=$$('.scrub').map(sec=>{
  const cv=$('canvas',sec),ctx=cv.getContext('2d');
  const n=+sec.dataset.count,base=sec.dataset.seqTall&&innerWidth<innerHeight*.8?sec.dataset.seqTall:sec.dataset.seq,fit=sec.dataset.fit||'contain',card='card' in sec.dataset,full='full' in sec.dataset;
  const imgs=new Array(n);let loaded=false,cur=-1,bg='rgb(245,245,247)',bgT='rgba(245,245,247,0)';
  const src=i=>`${base}/${String(i).padStart(3,'0')}.webp`;
  const first=new Image();first.src=src(0);imgs[0]=first;
  first.onload=()=>{if(!card&&!full)sample(first);size();draw(true)};
  function get(i,done){if(imgs[i]){done&&done();return}const im=new Image();im.decoding='async';imgs[i]=im;
    im.onload=()=>{if(Math.abs(i-want)<9)draw(true);done&&done()};im.onerror=()=>done&&done();im.src=src(i)}
  function loadAll(){if(loaded)return;loaded=true;
    // coarse to fine: about 25 evenly spaced frames first, so scrubbing works early. The rest only follow on a good enough connection
    const c=n>120?8:4,coarse=[],fine=[];for(const st of[32,16,8,4])if(st>=c)for(let i=0;i<n;i+=st)if(!coarse.includes(i))coarse.push(i);
    if(!coarse.includes(n-1))coarse.push(n-1);
    for(const st of[4,2,1])for(let i=0;i<n;i+=st)if(!coarse.includes(i)&&!fine.includes(i))fine.push(i);
    const t0=performance.now();let left=coarse.length;
    const add=(L,tier,cb)=>{L.forEach(i=>Q.push({sec,tier,go:d=>get(i,()=>{d();cb&&cb()})}));pump()};
    add(coarse,0,()=>{if(--left)return;const s=mbps(t0);if(s!==null){slowNet=saver()||s<5;fastNet=!slowNet&&s>15}if(!slowNet)add(fine,1)})}
  function sample(im){ // match the section background to the render's own backdrop
    const c=document.createElement('canvas');c.width=40;c.height=40;const x=c.getContext('2d');x.drawImage(im,0,0,40,40);
    // average the whole border, weighted to the middle of each edge (backdrops are often lighter at the centre)
    const pts=[];for(let i=8;i<=32;i+=4){pts.push([i,1],[i,38],[1,i],[38,i])}
    let r=0,g=0,b=0;pts.forEach(([px,py])=>{const d=x.getImageData(px,py,1,1).data;r+=d[0];g+=d[1];b+=d[2]});
    r=Math.round(r/pts.length);g=Math.round(g/pts.length);b=Math.round(b/pts.length);
    const lum=(.2126*r+.7152*g+.0722*b)/255;
    bg=`rgb(${r},${g},${b})`;bgT=`rgba(${r},${g},${b},0)`;sec.style.setProperty('--seq-bg',bg);
    sec.style.setProperty('--seq-ink',lum>.5?'#1d1d1f':'#f5f5f7');
    sec.style.setProperty('--seq-ink2',lum>.5?'rgba(29,29,31,.62)':'rgba(245,245,247,.66)');
    sec.dataset.lum=lum>.5?'light':'dark';
  }
  function size(){const d=Math.min(devicePixelRatio||1,2);cv.width=Math.round(cv.clientWidth*d);cv.height=Math.round(cv.clientHeight*d);cur=-1}
  let want=0;
  function nearest(i){if(imgs[i]&&imgs[i].complete&&imgs[i].naturalWidth)return imgs[i];
    for(let k=1;k<n;k++){for(const j of[i-k,i+k]){const im=imgs[j];if(im&&im.complete&&im.naturalWidth)return im}}return null}
  // 4K: scrubbing uses the light frames; once the scroll rests, the true 4K frame of that exact position replaces it
  const hdBase=sec.dataset.seqHd&&base===sec.dataset.seq?sec.dataset.seqHd:null;let hdT=0,hdI=-1,hdIm=null;
  function rest(){if(hdI===want)return;hdI=want;hdIm=null;clearTimeout(hdT);const i=want;
    hdT=setTimeout(()=>{if(i!==want||!loaded)return;if(!imgs[i])get(i);if(!hdBase||slowNet||cv.width<=1700)return;const im=new Image();im.src=`${hdBase}/${String(i).padStart(3,'0')}.webp`;
      const show=()=>{if(i===want){hdIm=im;draw(true)}};im.onload=()=>im.decode?im.decode().then(show,()=>{}):show()},140)}
  function draw(force){rest();const im=hdIm&&hdI===want?hdIm:nearest(want);if(!im)return;if(!force&&im===cur)return;cur=im;
    const W=cv.width,H=cv.height,iw=im.naturalWidth,ih=im.naturalHeight;
    if(full){const k=Math.max(W/iw,H/ih);ctx.drawImage(im,(W-iw*k)/2,(H-ih*k)/2,iw*k,ih*k);return} // edge to edge, no card
    const k=fit==='cover'?Math.max(W/iw,H/ih):Math.min(W/iw,H/ih)*(+sec.dataset.scale||1);
    const dx=innerWidth>820?(+sec.dataset.dx||0):0;const mob=innerWidth<=820;let kk=k,x0=null;
    if(dx&&card){ // keep the card clear of the side caption: free zone = screen minus caption column
      const r=W/innerWidth,vw=innerWidth,big='big' in sec.dataset,c=(Math.max(22,(big?.04:.06)*vw)+Math.min(dx>0?440:420,.8*vw)+(big?20:48))*r,m=(big?20:Math.max(22,.04*vw))*r;
      const fw=W-c-m;kk=Math.min(k,fw/iw);const ww=iw*kk;x0=dx>0?c+(fw-ww)/2:m+(fw-ww)/2}
    const w=iw*kk,h=ih*kk,x=x0!==null?x0:(W-w)/2+dx*W,y=mob&&card?H*.14:(H-h)/2+(+sec.dataset.dy||0)*H;
    if(card){ctx.clearRect(0,0,W,H);ctx.save();const rr=Math.min(w,h)*.045;ctx.beginPath();ctx.roundRect(x,y,w,h,rr);ctx.clip();ctx.drawImage(im,x,y,w,h);ctx.restore();return}
    ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);ctx.drawImage(im,x,y,w,h);
    // feather the frame's edges into the backdrop colour so no box edge ever shows
    const f=Math.min(w,h)*.2;const g=(x0,y0,x1,y1,rx,ry,rw,rh)=>{const gr=ctx.createLinearGradient(x0,y0,x1,y1);gr.addColorStop(0,bg);gr.addColorStop(1,bgT);ctx.fillStyle=gr;ctx.fillRect(rx,ry,rw,rh)};
    g(x,0,x+f,0,x-1,y-1,f+1,h+2);g(x+w,0,x+w-f,0,x+w-f,y-1,f+1,h+2);g(0,y,0,y+f,x-1,y-1,w+2,f+1);g(0,y+h,0,y+h-f,x-1,y+h-f,w+2,f+1)}
  // optional opening clip: plays once when the section arrives, ends on the sequence's first frame, clears as you scroll
  const iv=$('video.intro',sec);if(iv){if(RM)iv.style.display='none';else{iv.onerror=()=>iv._off=true;iv.src=base===sec.dataset.seqTall?iv.dataset.srcTall:iv.dataset.src}}
  const caps=$$('.cap',sec).map(c=>({el:c,a:+c.dataset.in,b:+c.dataset.out}));
  return {sec,cv,full,st:$('.stick',sec),ovIn:sec.classList.contains('ov-in'),ovOut:sec.classList.contains('ov-out'),iv:RM?null:iv,n,loadAll,size,draw,caps,set i(v){want=v},get i(){return want}};
});
addEventListener('resize',()=>seqs.forEach(s=>{s.size();s.draw(true)}));
const near=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){seqs.find(s=>s.sec===e.target).loadAll()}}),{rootMargin:'150% 0px'});
seqs.forEach(s=>near.observe(s.sec));

// theme: whichever section covers the middle of the screen decides light/dark
const themed=$$('[data-theme]');
const nav=$('.gnav'),prog=$('.progress');
const laptopImg=$('.laptop .screen img'),webSec=$('#websites');

const themeOf=s=>s.dataset.theme==='seq'?(s.dataset.lum||'light'):s.dataset.theme;
const cols={};let pageCol='';
function colour(s){const v=(s.classList.contains('scrub')&&s.style.getPropertyValue('--seq-bg').trim())||(themeOf(s)==='dark'?'#000000':'#f5f5f7');
  if(cols[v])return cols[v];let c;
  if(v[0]==='#'){let h=v.slice(1);if(h.length===3)h=[...h].map(x=>x+x).join('');c=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16))}
  else c=v.match(/[0-9.]+/g).slice(0,3).map(Number);
  return cols[v]=c}
// between two pinned products: the first fades out, the colour shifts, the next fades in (they never show through each other)
const ramp=(top,vh,a,b)=>smooth(clamp((-top/vh-a)/(b-a)));
const mixIn=(top,vh)=>ramp(top,vh,.08,.72);

function frame(){
  const vh=innerHeight,mid=vh*.5,st=scrollY;
  if(prog){const h=document.documentElement.scrollHeight-vh;prog.style.transform=`scaleX(${h>0?st/h:0})`}
  // page colour: every section blends into the next one's colour while it scrolls in, so there is never a line between two backgrounds
  let theme='light',pc=null;
  for(const s of themed){const top=s.getBoundingClientRect().top,c=colour(s);
    if(!pc){pc=c;theme=themeOf(s);continue}
    const t=s.classList.contains('ov-in')?mixIn(top,vh):smooth(clamp((1-top/vh)/.5));
    if(t<=0)break;pc=pc.map((v,i)=>v+(c[i]-v)*t);if(t>=.5)theme=themeOf(s)}
  if(pc){const k=`rgb(${pc.map(Math.round).join()})`;if(k!==pageCol){pageCol=k;document.body.style.backgroundColor=k}}
  document.body.classList.toggle('dark',theme==='dark');
  // sequences
  for(const s of seqs){
    const r=s.sec.getBoundingClientRect();if(r.bottom<-vh||r.top>vh*2)continue;
    const p=clamp(-r.top/(r.height-(s.ovOut?2:1)*vh));
    if(s.full){ // dissolve into the next product, or melt into the page colour with a soft edge
      let o=1,ft=0,fb=0;
      if(s.ovIn)o=ramp(r.top,vh,.42,.95);else if(r.top>0){const e=clamp((vh*.95-r.top)/(vh*.8));o=smooth(e);ft=(1-e)*70}
      if(s.ovOut)o*=1-ramp(r.bottom-2*vh,vh,0,.46);else if(r.bottom<vh){const e=clamp((vh-r.bottom)/(vh*.65));o*=1-smooth(e);fb=e*70}
      s.st.style.opacity=o;s.st.style.visibility=o?'':'hidden';
      const m=ft||fb?`linear-gradient(180deg,transparent 0,#000 ${ft.toFixed(1)}%,#000 ${(100-fb).toFixed(1)}%,transparent 100%)`:'';
      if(m!==s.m){s.m=m;s.st.style.webkitMaskImage=s.st.style.maskImage=m}}
    s.i=Math.round(p*(s.n-1));s.draw(false);
    const z=+s.sec.dataset.zoom||0; if(z&&!RM){s.cv.style.transform=`scale(${1+z*(1-smooth(clamp(p*2.2)))})`}
    if(s.iv){const v=s.iv,on=r.top<vh*.4&&r.bottom>vh*.5;
      if(r.top<vh*1.5&&v.preload!=='auto')v.preload='auto';
      if(on&&!v._on){v._on=true;v.currentTime=0;const q=v.play();if(q)q.catch(e=>{if(e.name!=='AbortError')v._off=true})}
      else if(!on&&v._on&&(r.top>vh*.98||r.bottom<0)){v._on=false;v.pause();v.currentTime=0}
      v.style.opacity=v._off?0:1-clamp((p*(s.n-1)-.4)/4.3)}
    for(const c of s.caps){
      const fi=clamp((p-c.a)/.07),fo=clamp((c.b-p)/.07),o=Math.min(fi,fo);
      c.el.style.opacity=o;c.el.style.transform=(c.el.classList.contains('left')||c.el.classList.contains('right'))&&innerWidth>820?`translateY(calc(-50% + ${(1-fi)*30-(1-fo)*30}px))`:`translateY(${(1-fi)*30-(1-fo)*30}px)`}
  }
  // light-up text
  $$('.lightup').forEach(el=>{const r=el.getBoundingClientRect();const p=clamp((vh*.78-r.top)/(r.height+vh*.35));
    const k=Math.round(p*el._w.length);el._w.forEach((w,i)=>w.classList.toggle('on',i<k||RM))});
  // laptop screen scrolls with the page
  if(laptopImg&&webSec){const r=webSec.getBoundingClientRect();const p=clamp((vh-r.top)/(r.height+vh));
    const box=laptopImg.parentElement;const max=laptopImg.offsetHeight-box.clientHeight;laptopImg.style.transform=`translateY(${-smooth(p)*max}px)`}
  if(liveScreens.length&&devs){const r=devs.getBoundingClientRect();if(r.bottom>0&&r.top<vh){const p=smooth(clamp((vh-r.top)/(r.height+vh)));
    liveScreens.forEach(sc=>{const f=$('iframe',sc);try{const w=f.contentWindow,d=w&&w.document.documentElement;if(!d)return;const y=Math.round(p*.85*(d.scrollHeight-w.innerHeight));if(Math.abs(w.scrollY-y)>1)w.scrollTo({top:y,behavior:'instant'})}catch(e){}})}}
  // parallax on [data-par]
  $$('[data-par]').forEach(el=>{const r=el.getBoundingClientRect();const c=(r.top+r.height/2-vh/2)/vh;el.style.translate=`0 ${c*(+el.dataset.par)}px`});
  requestAnimationFrame(frame);
}
if(RM){seqs.forEach(s=>s.loadAll())}
requestAnimationFrame(frame);

// live sample sites inside the laptop and phone
const liveScreens=$$('.screen.live'),devs=$('.devices');let liveSrc=null;
function fitLive(){liveScreens.forEach(sc=>{const f=$('iframe',sc),w=+sc.dataset.w,h=+sc.dataset.h;f.style.width=w+'px';f.style.height=h+'px';f.style.transform=`scale(${sc.clientWidth/w})`})}
function loadLive(src){if(src===liveSrc)return;liveSrc=src;liveScreens.forEach(sc=>{const f=$('iframe',sc);f.classList.remove('ready');
  setTimeout(()=>{f.onload=()=>{try{const st=f.contentDocument.createElement('style');st.textContent='html{scrollbar-width:none}::-webkit-scrollbar{display:none}';f.contentDocument.head.appendChild(st)}catch(e){}f.classList.add('ready')};f.src=src},f.src?350:0)})}
function setSample(b){const cap=$('#sCap'),op=$('#sOpen');if(cap)cap.textContent=b.dataset.cap;if(op)op.href=b.dataset.src;loadLive(b.dataset.src)}
if(liveScreens.length){fitLive();addEventListener('resize',fitLive);
  const lo=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){lo.disconnect();loadLive($('.sseg button.on').dataset.src)}},{rootMargin:'100% 0px'});lo.observe(liveScreens[0])}
// segmented control (pricing)
$$('.seg').forEach(seg=>{const knob=$('.knob',seg),btns=$$('button',seg);
  const place=b=>{knob.style.left=b.offsetLeft+'px';knob.style.width=b.offsetWidth+'px'};
  btns.forEach(b=>b.addEventListener('click',()=>{btns.forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-selected',x===b)});place(b);
    if(seg.hasAttribute('data-samples'))setSample(b);else $$('.plans').forEach(p=>p.classList.toggle('on',p.id===b.dataset.t))}));
  addEventListener('load',()=>place($('button.on',seg)));place($('button.on',seg));addEventListener('resize',()=>place($('button.on',seg)));
});

// 3D tile swatches
const lin=h=>[1,3,5].map(i=>{const c=parseInt(h.substr(i,2),16)/255;return c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4)}).concat(1);
$$('[data-swatches]').forEach(row=>{const mv=document.getElementById(row.dataset.swatches),mat=row.dataset.mat;
  $$('button',row).forEach(b=>b.addEventListener('click',e=>{e.stopPropagation();$$('button',row).forEach(x=>x.classList.toggle('on',x===b));
    const m=mv&&mv.model&&mv.model.materials.find(m=>m.name===mat);if(m)m.pbrMetallicRoughness.setBaseColorFactor(lin(b.dataset.c))}))});
// launch film: 4K only on a big screen with a fast connection, 720p on a slow one; if 4K ever stalls, carry on in 1080p from the same moment
$$('.film').forEach(f=>{const v=$('video',f);let picked=false,hd=false;
  function pick(){if(picked)return;picked=true;const s=mbps();if(innerWidth<=820){v.src=v.dataset.lo||v.src;return}if(v.dataset.hd&&innerWidth>=1200&&!saver()&&s!==null&&s>=20){hd=true;v.src=v.dataset.hd}else if(v.dataset.lo&&(slowNet||s!==null&&s<6))v.src=v.dataset.lo}
  v.addEventListener('waiting',()=>{if(!hd||v.currentTime<.3)return;setTimeout(()=>{if(!hd||v.readyState>2||v.paused)return;hd=false;const t=v.currentTime;v.src=v.getAttribute('src').replace('-4k','');v.addEventListener('loadedmetadata',()=>{v.currentTime=t;v.play().catch(()=>{})},{once:true})},900)});
  new IntersectionObserver(e=>{if(e[0].isIntersecting){if(!RM){pick();v.play().catch(()=>{})}}else v.pause()},{threshold:.35}).observe(f)});
})();
// gallery paddles + dots
document.querySelectorAll('.gallery').forEach(g=>{
  const tr=g.querySelector('.gtrack'),items=[...tr.children],prev=g.querySelector('.prev'),next=g.querySelector('.next'),dots=g.querySelector('.gdots');
  dots.innerHTML=items.map(()=>'<i></i>').join('');const ds=[...dots.children];
  const idx=()=>{let best=0,bd=1e9;items.forEach((it,i)=>{const d=Math.abs(it.getBoundingClientRect().left-tr.getBoundingClientRect().left-parseFloat(getComputedStyle(tr).paddingLeft));if(d<bd){bd=d;best=i}});return best};
  const upd=()=>{const i=idx();ds.forEach((d,j)=>d.classList.toggle('on',j===i));prev.disabled=tr.scrollLeft<5;next.disabled=tr.scrollLeft>tr.scrollWidth-tr.clientWidth-5};
  const go=d=>{const i=Math.max(0,Math.min(items.length-1,idx()+d));tr.scrollTo({left:items[i].offsetLeft-parseFloat(getComputedStyle(tr).paddingLeft),behavior:'smooth'})};
  prev.onclick=()=>go(-1);next.onclick=()=>go(1);tr.addEventListener('scroll',()=>requestAnimationFrame(upd),{passive:true});upd();
});
// hero brand: starts centred above the headline, glides into the nav logo spot as you scroll
(()=>{const b=document.querySelector('.brand-hero'),l=document.querySelector('.logo.dockable');if(!b||!l)return;
  let A,Z,D,S;
  const measure=()=>{b.style.translate='';b.style.scale='';const r=b.getBoundingClientRect(),q=l.getBoundingClientRect();
    A={x:r.left,y:r.top+scrollY,h:r.height};Z={x:q.left,y:q.top,h:q.height};S=Z.h/A.h;D=Math.max(1,A.y-Z.y);place()};
  const place=()=>{const p=Math.min(1,Math.max(0,scrollY/D)),e=p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;
    const s=1+(S-1)*e;const natY=A.y-scrollY,tgtY=A.y+(Z.y-A.y)*e;
    b.style.translate=`${(Z.x-A.x)*e}px ${tgtY-natY}px`;b.style.scale=s;
    const done=p>=1;b.classList.toggle('gone',done);l.classList.toggle('on',done)};
  addEventListener('scroll',place,{passive:true});addEventListener('resize',measure);
  (document.fonts?document.fonts.ready:Promise.resolve()).then(measure);addEventListener('load',measure);setTimeout(measure,1400);measure()})();
