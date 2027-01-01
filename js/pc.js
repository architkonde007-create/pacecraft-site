// Pacecraft motion engine v9: scroll-scrubbed sequences, theme switching, reveals, light-up text.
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
// browser's guess, until measured. its "3g" label only means that servers answer slowly, so the estimated download speed counts, not the label
let slowNet=(c=>saver()||/2g/.test(c.effectiveType||'')||(c.downlink>0&&c.downlink<1.5))(navigator.connection||{});

// page geometry is measured once and reused, so scrolling never has to wait for a layout
let vh=innerHeight,Y=scrollY,dirty=true;const geo=new Map();
const themed=$$('[data-theme]'),lights=$$('.lightup'),prog=$('.progress');
function measure(){vh=innerHeight;const y=scrollY;[...themed,...lights].forEach(el=>{const r=el.getBoundingClientRect();geo.set(el,{top:r.top+y,h:r.height})});geo.doc=document.documentElement.scrollHeight;dirty=true}

// AVIF frames keep the same detail at less than half the size; older browsers get the WebP ones
const avif=new Promise(ok=>{const i=new Image();i.onload=()=>ok(i.width>0);i.onerror=()=>ok(false);i.src='data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADrbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAOcGl0bQAAAAAAAQAAAB5pbG9jAAAAAEQAAAEAAQAAAAEAAAETAAAAFwAAAChpaW5mAAAAAAABAAAAGmluZmUCAAAAAAEAAGF2MDFDb2xvcgAAAABqaXBycAAAAEtpcGNvAAAAFGlzcGUAAAAAAAAAAgAAAAIAAAAQcGl4aQAAAAADCAgIAAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEADQAGgAAAABdpcG1hAAAAAAAAAAEAAQQBAoMEAAAAH21kYXQSAAoFGAA2BCAyDBgACiiihAAAsBNLeA=='});

// one download queue for all scroll frames: the section on screen first, then a sharp first set (every 4th frame) for the next sections, then everything in between, nearest first.
// a few at a time until the connection is known to be fast (then many: the wait is the server's answer time, not the size), so films and text are never stuck behind them
const Q=[];let flying=0,fastNet=false;
function pump(){while(Q.length&&flying<(fastNet?32:slowNet?3:6)){let b=0,bs=1e9;
    Q.forEach((q,k)=>{const g=geo.get(q.s.sec),d=g?Math.max(0,g.top-Y-vh,Y-g.top-g.h)/vh:9,v=(d>0?(q.tier<2?3:70)+Math.min(d,60)*(q.tier<2?.1:1):q.tier===3?10:0)+(q.tier>9&&!d&&q.i===q.s.want?0:q.tier)+Math.abs(q.i-q.s.want)/q.s.n;if(v<bs){bs=v;b=k}});
    const q=Q.splice(b,1)[0];flying++;q.s.fetch(q.i,q.lite).then(()=>{flying--;q.done&&q.done();pump()})}}

// pictures are unpacked in background threads (Safari would otherwise do it on the page's own thread and stutter); falls back to the page itself
const plain=window.createImageBitmap?b=>createImageBitmap(b):b=>new Promise((ok,no)=>{const im=new Image(),u=URL.createObjectURL(b);im.onload=()=>{ok(im);setTimeout(()=>URL.revokeObjectURL(u),0)};im.onerror=no;im.src=u});
const crew=[],jobs=new Map();let jid=0,turn=0;
if(window.createImageBitmap&&window.Worker)try{const u=URL.createObjectURL(new Blob(['onmessage=async e=>{const[i,b]=e.data;try{const m=await createImageBitmap(b);postMessage([i,m],[m])}catch(x){postMessage([i])}}'],{type:'text/javascript'}));
  for(let k=0,K=innerWidth<=820?3:Math.max(2,Math.min(3,(navigator.hardwareConcurrency||4)-2));k<K;k++){const w=new Worker(u);w.onmessage=e=>{const j=jobs.get(e.data[0]);jobs.delete(e.data[0]);if(j)e.data[1]?j.ok(e.data[1]):plain(j.b).then(j.ok,j.no)};
    w.onerror=()=>{crew.length=0;const l=[...jobs.values()];jobs.clear();l.forEach(j=>plain(j.b).then(j.ok,j.no))};crew.push(w)}}catch(e){}
const unpack=b=>crew.length?new Promise((ok,no)=>{jobs.set(++jid,{b,ok,no});crew[turn++%crew.length].postMessage([jid,b])}):plain(b);
const small=innerWidth<=820;
// where in the scroll each frame belongs (per mille), from how much the picture really changes, so equal scrolling gives equal movement and no stretch stands still
const PACE={"/work/tumbler":[0,7,14,21,28,35,43,51,60,70,80,93,106,120,136,152,170,189,209,230,251,273,296,319,343,367,393,420,446,472,498,523,548,573,596,619,640,661,680,699,716,732,748,762,776,789,801,813,824,834,844,853,862,870,879,887,895,903,911,918,926,933,940,947,954,961,968,974,981,987,994,1000],"/work/moniolith-reveal":[0,2,4,7,9,11,13,15,18,21,24,26,29,32,36,39,43,47,52,56,61,66,71,76,81,86,91,95,100,105,110,114,118,122,126,130,134,138,141,145,147,150,153,155,158,161,164,168,172,177,182,188,195,202,209,216,224,232,240,249,257,265,275,284,293,303,312,321,331,341,350,360,370,379,389,398,406,415,423,431,438,445,452,457,462,467,471,475,479,482,485,488,491,493,496,498,500,502,504,507,509,513,516,519,522,526,530,535,540,546,551,557,564,571,578,585,593,599,604,611,617,623,628,633,640,646,652,658,664,670,675,681,686,691,697,702,707,712,716,720,723,726,729,732,735,737,739,742,744,747,750,753,757,761,765,769,774,779,785,790,796,802,808,815,821,828,835,842,849,856,863,871,878,886,893,900,908,915,922,929,936,942,948,954,960,965,970,974,978,982,985,988,991,993,996,998,1000],"/work/moniolith-reveal-tall":[0,3,6,10,12,15,17,22,27,30,34,37,42,46,49,53,59,66,71,76,80,85,91,96,104,111,117,122,128,134,141,148,153,159,165,171,175,178,182,187,191,194,199,202,205,208,211,215,219,223,230,235,241,249,255,262,269,276,283,291,298,307,315,322,331,340,348,356,365,373,382,391,402,412,421,431,438,447,456,464,470,476,481,486,490,494,499,504,509,512,515,518,520,522,525,527,529,532,534,537,539,542,545,548,551,556,561,566,571,577,584,588,595,603,609,615,620,625,629,635,639,643,649,653,658,662,667,671,676,680,684,689,695,703,709,712,716,719,723,726,729,733,737,739,742,745,747,751,754,758,762,766,769,774,777,783,788,793,798,802,807,812,816,823,829,834,839,845,851,857,863,869,876,882,889,896,903,910,917,924,931,937,943,949,954,960,966,970,975,979,982,986,989,992,994,997,1000],"/work/full/watch":[0,11,21,32,43,54,65,75,86,97,107,118,128,139,149,159,170,180,190,201,211,221,232,242,253,263,274,284,295,306,318,329,340,351,362,374,385,397,408,420,432,444,456,468,480,492,503,515,527,539,551,563,574,586,598,609,621,632,643,655,666,677,688,699,710,721,731,742,752,762,772,782,792,801,811,820,830,839,848,857,866,875,884,893,902,911,919,928,937,946,955,964,973,982,991,1000],"/work/full/watch-tall":[0,10,20,30,40,51,61,71,81,91,101,111,121,132,142,152,162,172,182,193,203,214,224,234,245,256,266,277,288,299,310,321,332,344,355,366,378,389,401,413,425,437,449,461,473,485,497,509,521,533,545,557,569,581,593,605,617,628,640,652,663,675,686,697,708,719,730,741,751,762,772,782,792,802,812,822,831,841,850,859,868,877,886,895,904,913,922,930,939,948,957,965,974,983,991,1000],"/work/full/movement":[0,6,12,19,25,32,39,46,53,61,69,77,84,93,101,109,117,126,135,143,152,162,171,180,190,200,210,220,231,241,252,263,274,285,296,308,320,332,344,356,368,380,393,405,418,431,444,456,469,482,495,508,521,533,546,559,571,584,596,608,620,632,644,656,668,680,691,703,714,725,737,748,759,770,781,791,802,813,823,834,845,855,866,876,887,897,907,918,928,938,948,959,969,979,990,1000],"/work/full/movement-tall":[0,6,12,19,25,31,38,45,52,60,67,75,83,90,98,106,115,123,131,140,149,158,167,176,185,195,204,214,224,234,245,255,266,277,288,299,310,322,333,345,357,369,381,393,406,418,431,443,456,469,481,494,507,519,532,545,557,570,582,595,607,619,632,644,656,668,680,691,703,715,726,738,749,761,772,783,794,805,817,828,838,849,860,871,882,893,903,914,925,936,946,957,968,979,989,1000],"/work/full/skate":[0,12,23,34,46,57,68,79,90,101,112,122,133,144,154,165,176,187,198,209,220,231,243,254,266,277,288,300,312,322,334,345,356,367,378,388,398,409,419,429,439,449,459,469,480,490,500,511,521,531,542,553,563,574,585,595,605,616,627,637,647,657,668,678,688,698,707,717,727,737,747,757,767,778,788,798,808,818,828,839,849,859,869,878,888,898,908,919,928,939,949,959,969,980,990,1000],"/work/full/skate-tall":[0,12,23,34,45,56,67,78,89,99,110,121,132,142,153,164,175,186,197,208,219,230,242,253,264,276,287,299,310,321,332,343,354,365,375,386,396,407,417,427,438,448,459,469,479,490,500,510,521,531,542,552,563,574,584,595,605,615,626,636,646,656,666,676,686,696,706,715,725,735,745,754,764,774,784,795,805,815,825,836,845,855,866,876,886,896,906,916,927,937,947,958,968,979,989,1000],"/work/full/gyro":[0,5,10,15,21,27,34,41,49,58,67,77,87,97,108,119,131,143,155,168,181,195,209,224,239,255,271,287,303,320,338,355,373,391,408,425,442,458,474,490,506,521,536,551,565,580,594,609,624,639,653,667,681,694,708,721,733,746,759,771,783,794,804,814,824,834,843,852,860,868,875,882,889,896,902,908,913,919,924,929,934,938,943,947,952,956,960,965,969,974,978,983,987,991,996,1000],"/work/full/gyro-tall":[0,4,8,13,18,23,29,35,42,49,57,66,75,84,94,105,116,128,139,152,165,178,192,206,220,235,250,266,282,299,316,333,351,369,386,404,422,440,458,476,494,513,531,549,566,583,600,616,632,647,662,676,690,703,716,729,741,753,765,776,787,797,807,817,827,836,844,853,860,868,875,882,889,896,902,908,913,919,924,929,934,939,944,948,953,957,962,966,970,975,979,983,988,992,996,1000]};

// scroll sequences
const seqs=$$('.scrub').map(sec=>{
  const cv=$('canvas',sec),d=sec.dataset,full='full' in d,ctx=cv.getContext('2d',{alpha:false});
  const n=+d.count,base=d.seqTall&&innerWidth<innerHeight*.8?d.seqTall:d.seq,ver=d.v?'?v='+d.v:'';
  const url=(b,i,x)=>`${b}/${String(i).padStart(3,'0')}.${x||'webp'}${ver}`;
  const blob=new Array(n),lite=new Array(n),lo=new Map(),hi=new Map(),pace=(PACE[base]||[]).length===n?PACE[base]:null; // light half-size frames, sharp frames, and the unpacked ones of each
  const s={sec,cv,n,want:0,p:0,pos:0,v:0,dir:1,near:false,asked:false,stale:true};
  s.at=p=>{if(!pace)return p*(n-1);const t=p*1000;let a=0,b=n-1;while(b-a>1){const m=(a+b)>>1;if(pace[m]<=t)a=m;else b=m}return Math.min(n-1,a+(t-pace[a])/Math.max(1,pace[b]-pace[a]))};
  // the set used for the movement itself follows the real pixels of the screen: phone, up to 2400 px wide, or true 4K on a 4K-class screen with a strong computer
  let sharp=base,ext='webp';const need=innerWidth*Math.min(devicePixelRatio||1,2),strong=(navigator.hardwareConcurrency||4)>=8,tall=!!d.seqTall&&base===d.seqTall;
  s.pick=a=>{if(a&&'av' in d&&!(tall&&d.av==='wide')){ext='avif';sharp=base+(tall?'-a':d.av!=='one'&&need>2600&&strong&&!slowNet?'-a4':'-a2')}
    else if(!tall&&fastNet&&'xl' in d&&need>1700)sharp=base+'-xl'};
  s.fetch=(i,lt,again)=>(lt?lite:blob)[i]?Promise.resolve():fetch(lt?url(base+'-lite',i):url(sharp,i,ext)).then(r=>{if(!r.ok)throw 0;return r.blob()}).then(b=>{(lt?lite:blob)[i]=b;s.fill()})
    .catch(()=>again?0:new Promise(r=>setTimeout(r,600)).then(()=>s.fetch(i,lt,1)));
  // sharp frames are unpacked ahead of the scroll, in its direction; on a fast flick every 2nd or 3rd one, so they still arrive in time.
  // the light frames stay unpacked behind them, only as a safety net until the sharp ones have been downloaded
  const step=small||n>120?2:1,MAX=small?26:12;let busy=0;const work=new Set(),stride=()=>s.v<1.4?1:s.v<3?2:4;
  s.keepLo=i=>i===0||s.near&&(i%step===0||i===n-1||Math.abs(i-s.pos)<=6);
  s.keepHi=i=>{if(!s.near)return false;const k=(i-s.pos)*s.dir,t=stride();return k>=-MAX*.3&&k<=MAX*.7*t};
  const open=(set,src,i,keep,tag)=>{busy++;work.add(tag+i);unpack(src[i]).then(b=>{if(keep(i)){set.set(i,b);s.stale=dirty=true}else b.close&&b.close()},()=>{src[i]=null}).then(()=>{busy--;work.delete(tag+i);s.fill()})};
  s.fill=()=>{
    lo.forEach((b,i)=>{if(!s.keepLo(i)){lo.delete(i);b.close&&b.close()}});hi.forEach((b,i)=>{if(!s.keepHi(i)){hi.delete(i);b.close&&b.close()}});
    const t=stride(),cap=Math.max(3,crew.length+1);
    while(busy<cap){let best=-1,bs=1e9,hq=false;
      for(let i=0;i<n;i++){
        if(blob[i]&&!hi.has(i)&&!work.has('h'+i)&&s.keepHi(i)&&(i%t===0||i===s.want)){const k=(i-s.pos)*s.dir,v=k>=t*.5?k/t:k>=-1?.5:6-k;if(v<bs){bs=v;best=i;hq=true}}
        if(lite[i]&&!lo.has(i)&&!work.has('l'+i)&&s.keepLo(i)){const v=blob[i]?30+Math.abs(i-s.want):Math.abs(i-s.want)*.5+(i%8?4:0);if(v<bs){bs=v;best=i;hq=false}}}
      if(best<0)return;hq?open(hi,blob,best,s.keepHi,'h'):open(lo,lite,best,s.keepLo,'l')}};
  s.ask=()=>{if(s.asked)return;s.asked=true;
    // light frames first, about 25 evenly spaced ones so it moves at once, then all in between; the sharp ones follow (data-saver mode stays on the light ones)
    const c=n>120?8:4,co=[],fi=[],all=[];for(let i=0;i<n;i++){all.push(i);(i%c===0||i===n-1?co:fi).push(i)}
    const t0=performance.now();let left=co.length;const add=(l,tier,lite)=>l.forEach(i=>Q.push({s,i,tier,lite}));
    const first=s===seqs[0]&&!slowNet;if(first)avif.then(a=>{s.pick(a);all.forEach(i=>i%4||Q.push({s,i,tier:.5}));pump()}); // the first section is on screen within seconds: do not wait for the speed check
    co.forEach(i=>Q.push({s,i,tier:0,lite:true,done:()=>{if(--left)return;const m=mbps(t0);s.mbps=m;sec.dataset.mbps=m&&m.toFixed(1);if(m!==null){slowNet=saver()||m<3;fastNet=!slowNet&&m>4}
avif.then(a=>{s.pick(a);
        if(!slowNet){const t=[1,3,2,3];all.forEach(i=>first&&!(i%4)||Q.push({s,i,tier:t[i%4]}))} // normal speed: sharp frames straight away, every 4th, then every 2nd, then all
        else{add(fi,2,true);if(!saver())add(all,12)}pump()});pump()}}));pump()};
  // 4K: moving uses the light frames; once the scroll rests, the true 4K frame of that exact position fades in on top
  const hdBase=d.seqHd&&base===d.seq?d.seqHd:null;let hdT=0,hd=null;
  s.move=()=>{clearTimeout(hdT);hdT=0;if(hd){hd.remove();hd=null}};
  s.rest=()=>{if(hdT||!hdBase||slowNet||cv.clientWidth*Math.min(devicePixelRatio||1,2)<=cv.width*1.06)return;const i=s.want;
    hdT=setTimeout(()=>{const im=new Image();im.className='hd';im.alt='';im.src=url(hdBase,i);im.decode().then(()=>{if(!hdT||s.want!==i||s.pos!==i)return;hd=im;im.style.cssText=cv.style.cssText;cv.after(im);im.offsetWidth;im.classList.add('on')}).catch(()=>{})},140)};
  // the canvas has the frame's own size and the graphics chip scales it, which is far lighter than painting at screen size
  s.size=()=>{const W=innerWidth,H=cv.parentElement.clientHeight,iw=cv.width,ih=cv.height;s.move();dirty=true;if(full||!s.set)return;
    // card: keep it clear of the side caption (free zone = screen minus caption column)
    let k=Math.min(W/iw,H/ih)*(+d.scale||1),dx=W>820?(+d.dx||0):0,x=null;
    if(dx){const c=Math.max(22,.06*W)+Math.min(dx>0?440:420,.8*W)+48,m=Math.max(22,.04*W),fw=W-c-m;k=Math.min(k,fw/iw);const ww=iw*k;x=dx>0?c+(fw-ww)/2:m+(fw-ww)/2}
    const w=iw*k,h=ih*k;if(x===null)x=(W-w)/2;const y=W<=820?H*.14:(H-h)/2;
    cv.style.cssText=`inset:auto;left:${x}px;top:${y}px;width:${w}px;height:${h}px;max-width:none;border-radius:${Math.min(w,h)*.045}px`};
  let was=false;
  // always one single frame, never a mix of two (a mix looks like a soft double image); a sharp one is preferred even if it is a frame or two away
  s.draw=()=>{if(!s.stale)return;const P=s.pos;let i=-1,e=1e9,q=true;
    hi.forEach((_,k)=>{const x=Math.abs(k-P);if(x<e){e=x;i=k}});
    if(i<0||e>Math.min(8,(was?1.6:1)*(2.1+s.v*1.4))){let l=-1,x=1e9;lo.forEach((_,k)=>{const y=Math.abs(k-P);if(y<x){x=y;l=k}});if(l>=0){i=l;q=false}else if(i<0)return}
    const S=q?hi:lo,A=S.get(i),z=q?1:2,w=(A.naturalWidth||A.width)*z,h=(A.naturalHeight||A.height)*z;
    if(!s.set||q&&w>cv.width){s.set=true;cv.width=w;cv.height=h;if(!full)s.size()}const W=cv.width,H=cv.height;
    if(cv._at!==i||cv._hq!==q||cv._w!==W)ctx.drawImage(A,0,0,W,H);cv._w=W;
    was=q;cv._at=i;cv._hq=q;s.stale=false};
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
    const g=geo.get(s.sec),top=g.top-Y,bot=top+g.h,near=bot>-vh&&top<vh*2;
    if(top<vh*(fastNet?60:5)&&bot>-vh*1.5)s.ask();
    if(near!==s.near){s.near=near;s.fill()}
    if(!near)continue;
    const P=clamp(-top/(g.h-vh)),w=Math.round(s.at(P)),on=bot>0&&top<vh;
    if(w!==s.want){s.dir=w>s.want?1:-1;s.want=w;s.move();s.fill()}
    if(s.p!==P||s.v){ // glide towards the scroll position instead of jumping to it
      const o=s.pos;s.p=RM||!on?P:s.p+(P-s.p)*(1-Math.exp(-dt/70));if(Math.abs(s.p-P)*(s.n-1)<.04)s.p=P;
      s.pos=s.p===P?w:s.at(s.p);const v=Math.abs(s.pos-o)*16.7/Math.max(dt,1);s.v=s.p===P?0:s.v*.7+v*.3;s.stale=dirty=true;s.fill()}
    if(on){s.draw();if(s.p===P)s.rest()}
    const p=s.p;
    if(s.iv){const v=s.iv,play=top<vh*.4&&bot>vh*.5;
      if(top<vh*1.5&&v.preload!=='auto')v.preload='auto';
      if(play&&!v._on){v._on=true;v.currentTime=0;const q=v.play();if(q)q.catch(e=>{if(e.name!=='AbortError'){v._off=true;dirty=true}})}
      else if(!play&&v._on&&(top>vh*.98||bot<0)){v._on=false;v.pause();v.currentTime=0}
      v.style.opacity=v._off?0:1-clamp((s.pos-.4)/4.3)}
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

// phone menu: the same tabs as on a computer, behind a menu button
(()=>{const n=document.querySelector('.gnav'),u=n&&n.querySelector('ul');if(!u)return;
  u.id='menu';u.querySelectorAll('a').forEach(a=>{const h=a.getAttribute('href');if(h!=='/'&&!h.includes('#')&&location.pathname.replace(/index\.html$/,'')===h)a.setAttribute('aria-current','page')});
  const b=document.createElement('button');b.type='button';b.className='mbtn';b.setAttribute('aria-controls','menu');b.innerHTML='<i></i><i></i>';n.querySelector('.in').append(b);
  const set=o=>{n.classList.toggle('open',o);b.setAttribute('aria-expanded',o);b.setAttribute('aria-label',o?'Close menu':'Open menu')};set(false);
  b.onclick=()=>set(!n.classList.contains('open'));
  u.addEventListener('click',e=>{if(e.target.closest('a'))set(false)});
  document.addEventListener('click',e=>{if(!n.contains(e.target))set(false)});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&n.classList.contains('open')){set(false);b.focus()}});
  matchMedia('(max-width:720px)').addEventListener('change',()=>set(false))})();
