// Pacecraft motion engine v5: scroll-scrubbed sequences, theme switching, reveals, light-up text.
(()=>{
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));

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
function mbps(from){const e=performance.getEntriesByType('resource').filter(r=>r.encodedBodySize>4000&&r.responseEnd&&r.startTime>=(from||0)).sort((x,y)=>x.startTime-y.startTime);
  let b=0,t=0,end=0;e.forEach(r=>{b+=r.encodedBodySize;t+=Math.max(0,r.responseEnd-Math.max(end,r.responseStart||r.startTime));end=Math.max(end,r.responseEnd)});return b>150000?b*8/Math.max(t,1)/1000:null}
const saver=()=>{const c=navigator.connection;return !!c&&c.saveData};
performance.setResourceTimingBufferSize&&performance.setResourceTimingBufferSize(3000);
let slowNet=saver()||/2g|3g/.test((navigator.connection||{}).effectiveType||''); // browser's guess, until measured

// page geometry is measured once and reused, so scrolling never has to wait for a layout
let vh=innerHeight,Y=scrollY,dirty=true;const geo=new Map();
const themed=$$('[data-theme]'),lights=$$('.lightup'),prog=$('.progress');
function measure(){vh=innerHeight;const y=scrollY;[...themed,...lights].forEach(el=>{const r=el.getBoundingClientRect();geo.set(el,{top:r.top+y,h:r.height})});geo.doc=document.documentElement.scrollHeight;dirty=true}

// one download queue for all scroll frames: the section on screen first, coarse frames before fine ones, nearest frames before far ones.
// a few at a time until the connection is known to be fast, so films and text are never stuck behind them
const Q=[];let flying=0,fastNet=false;
function pump(){while(Q.length&&flying<(fastNet?12:slowNet?3:6)){let b=0,bs=1e9;
    Q.forEach((q,k)=>{const g=geo.get(q.s.sec),d=g?Math.max(0,g.top-Y-vh,Y-g.top-g.h)/vh:9,v=(d>0?10+Math.min(d,50):0)+(q.tier>9&&!d&&q.i===q.s.want?0:q.tier)+Math.abs(q.i-q.s.want)/q.s.n;if(v<bs){bs=v;b=k}});
    const q=Q.splice(b,1)[0];flying++;q.s.fetch(q.i,q.lite).then(()=>{flying--;q.done&&q.done();pump()})}}

// pictures are unpacked off the main thread, so scrolling is never held up
const unpack=window.createImageBitmap?b=>createImageBitmap(b):b=>new Promise((ok,no)=>{const im=new Image(),u=URL.createObjectURL(b);im.onload=()=>{ok(im);setTimeout(()=>URL.revokeObjectURL(u),0)};im.onerror=no;im.src=u});
const small=innerWidth<=820,AHEAD=small?8:12,BACK=small?3:5,KEEP=small?16:8;

// scroll sequences
const seqs=$$('.scrub').map(sec=>{
  const cv=$('canvas',sec),d=sec.dataset,full='full' in d,ctx=cv.getContext('2d',{alpha:false});
  const n=+d.count,base=d.seqTall&&innerWidth<innerHeight*.8?d.seqTall:d.seq,ver=d.v?'?v='+d.v:'';
  const url=(b,i)=>`${b}/${String(i).padStart(3,'0')}.webp${ver}`;
  const blob=new Array(n),bmp=new Map(),busy=new Set(); // blob[i].lite marks the light half-size version
  const s={sec,cv,n,want:0,pos:0,dir:1,near:false,asked:false,stale:true};
  s.fetch=(i,lite,again)=>blob[i]&&(lite||!blob[i].lite)?Promise.resolve():fetch(url(lite?base+'-lite':base,i)).then(r=>{if(!r.ok)throw 0;return r.blob()}).then(b=>{if(blob[i]&&lite)return;b.lite=!!lite;blob[i]=b;s.fill()})
    .catch(()=>again?0:new Promise(r=>setTimeout(r,600)).then(()=>s.fetch(i,lite,1)));
  // which frames stay unpacked: the ones around the scroll position (more in the direction of travel) plus a sparse set for big jumps
  s.keep=i=>{if(i===0)return true;if(!s.near)return false;const k=(i-Math.round(s.pos))*s.dir;return (k>=-BACK&&k<=AHEAD)||Math.abs(i-s.want)<=2||i%KEEP===0||i===n-1};
  s.fill=()=>{
    bmp.forEach((b,i)=>{if(!s.keep(i)){bmp.delete(i);b.close&&b.close()}});
    if(busy.size>=4)return;let best=-1,bs=1e9;const at=Math.round(s.pos);
    for(let i=0;i<n;i++){if(!blob[i]||busy.has(i)||!s.keep(i))continue;const old=bmp.get(i);if(old&&!(old.lite&&!blob[i].lite))continue;const k=(i-at)*s.dir,v=(i===s.want?-1:k>=0?k:-k*2+1)+(old?20:0);if(v<bs){bs=v;best=i}}
    if(best<0)return;busy.add(best);const src=blob[best];
    unpack(src).then(b=>{if(s.keep(best)){const o=bmp.get(best);o&&o.close&&o.close();b.lite=src.lite;bmp.set(best,b);s.stale=dirty=true}else b.close&&b.close()},()=>{blob[best]=null}).then(()=>{busy.delete(best);s.fill()});s.fill()};
  s.ask=()=>{if(s.asked)return;s.asked=true;
    // about 25 evenly spaced frames first so it moves at once, then every frame in between. Unless the connection is known to be fast,
    // the light versions come first and the sharp ones replace them (data-saver mode stays on the light ones)
    const c=n>120?8:4,co=[],fi=[],lite=!fastNet;for(let i=0;i<n;i++)(i%c===0||i===n-1?co:fi).push(i);
    const t0=performance.now();let left=co.length;const add=(l,tier,lite)=>l.forEach(i=>Q.push({s,i,tier,lite}));
    co.forEach(i=>Q.push({s,i,tier:0,lite,done:()=>{if(--left)return;const m=mbps(t0);if(m!==null){slowNet=saver()||m<3;fastNet=!slowNet&&m>15}
      if(fastNet){add(fi,2);if(lite)add(co,3)}else{add(fi,2,true);if(!saver()){add(co,12);add(fi,13)}}pump()}}));pump()};
  // 4K: moving uses the light frames; once the scroll rests, the true 4K frame of that exact position fades in on top
  const hdBase=d.seqHd&&base===d.seq?d.seqHd:null;let hdT=0,hd=null;
  s.move=()=>{clearTimeout(hdT);hdT=0;if(hd){hd.remove();hd=null}};
  s.rest=()=>{if(hdT||!hdBase||slowNet||cv.clientWidth*Math.min(devicePixelRatio||1,2)<=cv.width*1.06)return;const i=s.want;
    hdT=setTimeout(()=>{const im=new Image();im.className='hd';im.alt='';im.src=url(hdBase,i);im.decode().then(()=>{if(!hdT||s.want!==i||s.pos!==i)return;hd=im;im.style.cssText=cv.style.cssText;cv.after(im);im.offsetWidth;im.classList.add('on')}).catch(()=>{})},260)};
  // the canvas has the frame's own size and the graphics chip scales it, which is far lighter than painting at screen size
  s.size=()=>{const W=innerWidth,H=cv.parentElement.clientHeight,iw=cv.width,ih=cv.height;s.move();dirty=true;if(full||!s.set)return;
    // card: keep it clear of the side caption (free zone = screen minus caption column)
    let k=Math.min(W/iw,H/ih)*(+d.scale||1),dx=W>820?(+d.dx||0):0,x=null;
    if(dx){const c=Math.max(22,.06*W)+Math.min(dx>0?440:420,.8*W)+48,m=Math.max(22,.04*W),fw=W-c-m;k=Math.min(k,fw/iw);const ww=iw*k;x=dx>0?c+(fw-ww)/2:m+(fw-ww)/2}
    const w=iw*k,h=ih*k;if(x===null)x=(W-w)/2;const y=W<=820?H*.14:(H-h)/2;
    cv.style.cssText=`inset:auto;left:${x}px;top:${y}px;width:${w}px;height:${h}px;max-width:none;border-radius:${Math.min(w,h)*.045}px`};
  s.draw=()=>{if(!s.stale)return;
    let lo=-1,hi=-1;bmp.forEach((b,i)=>{if(i<=s.pos&&i>lo)lo=i;if(i>=s.pos&&(hi<0||i<hi))hi=i});
    if(lo<0&&hi<0)return;if(lo<0)lo=hi;if(hi<0)hi=lo;
    let f=hi>lo?(s.pos-lo)/(hi-lo):0;if(hi-lo>2){if(f>.5)lo=hi;f=0} // neighbours are blended while moving, so slow scrolling glides
    const A=bmp.get(lo);if(!s.set){s.set=true;const z=A.lite?2:1;cv.width=(A.naturalWidth||A.width)*z;cv.height=(A.naturalHeight||A.height)*z;s.size()}const W=cv.width,H=cv.height;
    ctx.drawImage(A,0,0,W,H);if(f>.04){ctx.globalAlpha=f;ctx.drawImage(bmp.get(hi),0,0,W,H);ctx.globalAlpha=1}
    s.stale=false};
  // optional opening clip: plays once when the section arrives, ends on the sequence's first frame, clears as you scroll
  const iv=$('video.intro',sec);if(iv){if(RM)iv.style.display='none';else{iv.onerror=()=>iv._off=true;iv.src=base===d.seqTall?iv.dataset.srcTall:iv.dataset.src}}
  s.iv=RM?null:iv;s.caps=$$('.cap',sec).map(c=>({el:c,a:+c.dataset.in,b:+c.dataset.out,side:c.classList.contains('left')||c.classList.contains('right'),o:-1}));
  return s;
});
measure();
seqs.forEach(s=>{s.size();Q.push({s,i:0,tier:s===seqs[0]?0:5,lite:true})});pump();
let rz=0;const again=()=>{clearTimeout(rz);rz=setTimeout(()=>{measure();seqs.forEach(s=>s.size())},60)};
addEventListener('resize',again);addEventListener('load',again);if(window.ResizeObserver)new ResizeObserver(again).observe(document.body);

let last=0,theme='';
function frame(now){
  requestAnimationFrame(frame);const dt=Math.min(64,now-last);last=now;const y=scrollY;
  if(y===Y&&!dirty)return;Y=y;dirty=false;const mid=Y+vh*.5;
  if(prog){const h=geo.doc-vh;prog.style.transform=`scaleX(${h>0?Y/h:0})`}
  // theme: whichever section covers the middle of the screen decides light/dark
  let t='light';for(const s of themed){const g=geo.get(s);if(g.top<=mid&&g.top+g.h>=mid){t=s.dataset.theme;break}}
  if(t!==theme){theme=t;document.body.classList.toggle('dark',t==='dark')}
  for(const s of seqs){
    const g=geo.get(s.sec),top=g.top-Y,bot=top+g.h,near=bot>-vh*.6&&top<vh*1.6;
    if(top<vh*(fastNet?3:5)&&bot>-vh*1.5)s.ask();
    if(near!==s.near){s.near=near;s.fill()}
    if(!near)continue;
    const P=clamp(-top/(g.h-vh)),w=Math.round(P*(s.n-1)),on=bot>0&&top<vh;
    if(w!==s.want){s.dir=w>s.want?1:-1;s.want=w;s.move()}
    if(s.pos!==w){ // glide towards the scroll position instead of jumping to it
      const p0=s.pos;s.pos=RM||!on?w:s.pos+(w-s.pos)*(1-Math.exp(-dt/85));if(Math.abs(s.pos-w)<.03)s.pos=w;
      if(s.pos!==p0)s.stale=true;if(s.pos!==w)dirty=true;s.fill()}
    if(on){s.draw();if(s.pos===w)s.rest()}
    const p=clamp(P+(s.pos-w)/(s.n-1));
    if(s.iv){const v=s.iv,play=top<vh*.4&&bot>vh*.5;
      if(top<vh*1.5&&v.preload!=='auto')v.preload='auto';
      if(play&&!v._on){v._on=true;v.currentTime=0;const q=v.play();if(q)q.catch(e=>{if(e.name!=='AbortError'){v._off=true;dirty=true}})}
      else if(!play&&v._on&&(top>vh*.98||bot<0)){v._on=false;v.pause();v.currentTime=0}
      v.style.opacity=v._off?0:1-clamp((p*(s.n-1)-.4)/4.3)}
    for(const c of s.caps){
      const fi=clamp((p-c.a)/.07),fo=clamp((c.b-p)/.07),o=Math.min(fi,fo),k=(1-fi)*30-(1-fo)*30,id=o+k*10;if(id===c.o)continue;c.o=id;
      c.el.style.opacity=o;c.el.style.transform=c.side&&innerWidth>820?`translateY(calc(-50% + ${k}px))`:`translateY(${k}px)`}
  }
  // light-up text
  for(const el of lights){const g=geo.get(el),p=clamp((vh*.78-(g.top-Y))/(g.h+vh*.35)),k=RM?el._w.length:Math.round(p*el._w.length);
    if(k!==el._k){el._k=k;el._w.forEach((w,i)=>w.classList.toggle('on',i<k))}}
}
requestAnimationFrame(frame);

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
