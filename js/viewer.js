// Pacecraft 3D product viewer: click any [data-model] element to open the model in a modal.
// The model turns on its own (no drag/zoom); visitors only pick colours.
(function(){
const ROOT=document.currentScript&&document.currentScript.src?new URL('..',document.currentScript.src).href:'/';
const MODELS={
  kokum:{src:'models/kokum.glb',name:'kokum',kind:'Beverage · 330 ml can',
    text:'Brushed aluminium, a printed label and a metallic paint finish. Pick a colour to see a new variant without a new shoot.',
    orbit:'20deg 80deg 4.5m',target:'0m 0.56m 0m',mat:'paint',label:'Can colour',
    colours:[['Plum','#52082a'],['Orange','#e2531d'],['Teal','#0f5c55'],['Black','#1b1b1d']]},
  serum:{src:'models/serum.glb',name:'Solenne',kind:'Skincare · 30 ml dropper bottle',
    text:'Tinted glass, a gold collar and a wrapped paper label. Pick a glass colour to see each variant.',
    orbit:'15deg 78deg 3.1m',target:'0m 0.5m 0m',mat:'glass',label:'Glass colour',
    colours:[['Amber','#9a4a12'],['Cobalt','#1f3f99'],['Bottle green','#2c6141'],['Frosted white','#f2f2f2']]}
};
function hexLin(h){return [1,3,5].map(i=>{const c=parseInt(h.substr(i,2),16)/255;return c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4)}).concat(1)}
window.pcHexLin=hexLin;

const css=`
.pv{position:fixed;inset:0;z-index:200;display:grid;place-items:center;padding:20px;visibility:hidden;pointer-events:none}
.pv.open{visibility:visible;pointer-events:auto}
.pv-bg{position:absolute;inset:0;background:rgba(17,17,16,.62);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);opacity:0;transition:opacity .45s ease}
.pv.open .pv-bg{opacity:1}
.pv-box{position:relative;width:min(1040px,100%);max-height:calc(100vh - 40px);overflow:auto;background:#f5f2ec;color:#141414;border-radius:28px;display:grid;grid-template-columns:1.15fr .85fr;box-shadow:0 40px 120px rgba(0,0,0,.35);opacity:0;transform:translateY(40px) scale(.96);transition:opacity .45s ease,transform .6s cubic-bezier(.2,.8,.2,1)}
.pv.open .pv-box{opacity:1;transform:none}
.pv-stage{min-height:560px;background:radial-gradient(circle at 50% 42%,#fffaf3 0%,#efe4d6 55%,#dfcfbb 100%);border-radius:28px 0 0 28px;position:relative}
.pv-stage model-viewer{width:100%;height:100%;min-height:560px;--poster-color:transparent;--progress-bar-color:#e2531d;pointer-events:none}
.pv-info{padding:44px 40px;display:flex;flex-direction:column;justify-content:center}
.pv-info .k{font:600 12.5px Inter,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#e2531d}
.pv-info h3{font:700 clamp(34px,4vw,52px)/1.05 "Space Grotesk",Inter,sans-serif;letter-spacing:-.02em;margin:12px 0 14px}
.pv-info p{color:#4a4741;font-size:16px;line-height:1.6}
.pv-info .lbl{margin-top:26px;font-size:13.5px;font-weight:600;color:#141414}
.pv-sw{display:flex;gap:12px;margin:12px 0 8px;flex-wrap:wrap}
.pv-sw button{width:44px;height:44px;border-radius:50%;border:0;cursor:pointer;background:var(--c);box-shadow:0 0 0 3px #f5f2ec,0 0 0 4.5px rgba(0,0,0,.12);transition:transform .3s ease,box-shadow .3s}
.pv-sw button:hover{transform:scale(1.1)}
.pv-sw button.on{box-shadow:0 0 0 3px #f5f2ec,0 0 0 5px #141414}
.pv-cn{font-size:14px;color:#4a4741;min-height:1.4em}
.pv-x{position:absolute;top:16px;right:16px;z-index:2;width:44px;height:44px;border-radius:50%;border:0;background:#141414;color:#f5f2ec;font-size:22px;line-height:1;cursor:pointer;transition:transform .3s ease}
.pv-x:hover{transform:rotate(90deg)}
.pv-note{margin-top:22px;font-size:13px;color:#7a756c}
@media (max-width:820px){
  .pv{padding:0;align-items:end}
  .pv-box{grid-template-columns:1fr;border-radius:24px 24px 0 0;max-height:94vh}
  .pv-stage{border-radius:24px 24px 0 0;min-height:340px}
  .pv-stage model-viewer{min-height:340px}
  .pv-info{padding:22px 22px 30px}
  .pv-info h3{margin:8px 0 8px}
  .pv-info .lbl{margin-top:16px}
}
@media (prefers-reduced-motion:reduce){.pv-box,.pv-bg{transition:none}}`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

const el=document.createElement('div');el.className='pv';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','3D product view');
el.innerHTML=`<div class="pv-bg"></div><div class="pv-box"><button class="pv-x" aria-label="Close">×</button>
<div class="pv-stage"></div><div class="pv-info"><span class="k"></span><h3></h3><p class="d"></p>
<div class="lbl"></div><div class="pv-sw"></div><div class="pv-cn"></div>
<p class="pv-note">Concept product with a made-up brand, modelled and rendered by Pacecraft.</p></div></div>`;
document.body.appendChild(el);
const stage=el.querySelector('.pv-stage'),sw=el.querySelector('.pv-sw'),cn=el.querySelector('.pv-cn');
let mv=null,cur=null,lastFocus=null;

function paint(hex){ if(!mv||!mv.model)return; const m=mv.model.materials.find(m=>m.name===cur.mat); if(m)m.pbrMetallicRoughness.setBaseColorFactor(hexLin(hex)); }
function open(key){
  const c=MODELS[key]; if(!c)return; cur=c; lastFocus=document.activeElement;
  el.querySelector('.k').textContent=c.kind; el.querySelector('h3').textContent=c.name;
  el.querySelector('.d').textContent=c.text; el.querySelector('.lbl').textContent=c.label;
  stage.innerHTML=`<model-viewer src="${ROOT}${c.src}" alt="3D model of the ${c.name} concept product, turning slowly" auto-rotate auto-rotate-delay="0" rotation-per-second="22deg" interaction-prompt="none" disable-tap shadow-intensity="1.1" shadow-softness="0.9" exposure="1.05" environment-image="neutral" camera-orbit="${c.orbit}" max-camera-orbit="auto auto ${c.orbit.split(' ')[2]}" min-camera-orbit="auto auto ${c.orbit.split(' ')[2]}" camera-target="${c.target}" field-of-view="24deg"></model-viewer>`;
  mv=stage.querySelector('model-viewer');
  sw.innerHTML=c.colours.map((x,i)=>`<button class="${i?'':'on'}" style="--c:${x[1]}" data-c="${x[1]}" data-n="${x[0]}" aria-label="${x[0]}"></button>`).join('');
  cn.textContent=c.colours[0][0];
  sw.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{
    sw.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b)); cn.textContent=b.dataset.n; paint(b.dataset.c);}));
  el.classList.add('open'); document.documentElement.style.overflow='hidden';
  if(window.lenis)window.lenis.stop();
  setTimeout(()=>el.querySelector('.pv-x').focus(),50);
}
function close(){
  el.classList.remove('open'); document.documentElement.style.overflow='';
  if(window.lenis)window.lenis.start();
  setTimeout(()=>{ if(!el.classList.contains('open')){stage.innerHTML='';mv=null;} },500);
  if(lastFocus)lastFocus.focus();
}
el.querySelector('.pv-x').addEventListener('click',close);
el.querySelector('.pv-bg').addEventListener('click',close);
addEventListener('keydown',e=>{ if(e.key==='Escape'&&el.classList.contains('open'))close(); });
document.addEventListener('click',e=>{ const t=e.target.closest('[data-model]'); if(t){e.preventDefault();open(t.dataset.model);} });
window.pcOpenModel=open;
})();
