/* VALEN Calibre 04 — one locally rendered product stage. */
const q=(selector,root=document)=>root.querySelector(selector);
const qa=(selector,root=document)=>Array.from(root.querySelectorAll(selector));
const stage=q('#stage'),viewer=q('#viewer')||stage;
const small=window.matchMedia('(max-width: 800px)');
const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const clamp=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const labels={
  finish:{steel:'Сталь',pvd:'Чёрный PVD',titanium:'Титан'},
  dial:{black:'Чёрный',white:'Белый',blue:'Тёмно-синий'},
  strap:{bracelet:'Стальной браслет',rubber:'Чёрный каучук',leather:'Тёмно-коричневая кожа'}
};
const pricing={
  base:185000,
  finish:{steel:0,pvd:15000,titanium:25000},
  dial:{black:0,white:0,blue:0},
  strap:{bracelet:0,rubber:-12000,leather:-8000}
};
const leadDays={steel:14,pvd:18,titanium:21};
const priceFormatter=new Intl.NumberFormat('ru-RU');
const choice={finish:'steel',dial:'black',strap:'bracelet'};
const methods={finish:'setFinish',dial:'setDial',strap:'setStrap'};
let watch=null,moveToView=()=>{},refreshBounds=()=>{},syncTouchMode=()=>{},hasFailure=false;
let currentView='threequarter',touchMode='rotate';
const viewLabels={threequarter:'¾',front:'Фронт',profile:'Профиль',back:'Задняя крышка'};
let progress=0,loaderDone=false;

function formatPrice(amount){
  return priceFormatter.format(amount)+' ₽';
}
function formatDays(n){
  const mod100=n%100,mod10=n%10;
  if(mod100>=11&&mod100<=14)return n+' дней';
  if(mod10===1)return n+' день';
  if(mod10>=2&&mod10<=4)return n+' дня';
  return n+' дней';
}
function calculateOrder(){
  const total=pricing.base+(pricing.finish[choice.finish]||0)+(pricing.dial[choice.dial]||0)+(pricing.strap[choice.strap]||0);
  const days=leadDays[choice.finish]||14;
  return {price:formatPrice(total),lead:formatDays(days)};
}
function syncViewerStickyHeight(){
  if(!viewer)return;
  const h=Math.round(viewer.getBoundingClientRect().height);
  if(h>0)document.documentElement.style.setProperty('--viewer-sticky-h',h+'px');
}
syncViewerStickyHeight();
if(window.ResizeObserver&&viewer){
  new ResizeObserver(syncViewerStickyHeight).observe(viewer);
}else{
  window.addEventListener('resize',syncViewerStickyHeight,{passive:true});
}

/* Sticky header active section highlight via IntersectionObserver. */
(function initNavigationObserver(){
  const links=qa('.navigation a[href^="#"]');
  if(!links.length)return;
  const items=links.map(link=>{
    const id=link.getAttribute('href').slice(1);
    return {id,link,section:q('#'+id)};
  }).filter(item=>item.section);
  if(!items.length)return;

  let activeId=items[0].id;
  let lockUntil=0;
  const visibleMap=new Map();

  function setActive(id){
    if(!id||id===activeId)return;
    activeId=id;
    for(const item of items){
      if(item.id===id)item.link.setAttribute('aria-current','location');
      else item.link.removeAttribute('aria-current');
    }
  }
  function resolveActive(){
    if(performance.now()<lockUntil)return;
    const doc=document.documentElement;
    if(window.scrollY<40){setActive(items[0].id);return;}
    if(window.innerHeight+window.scrollY>=doc.scrollHeight-24){setActive(items[items.length-1].id);return;}
    const headerHeight=q('.masthead')?.getBoundingClientRect().height||64;
    const stickyExtra=small.matches&&viewer&&getComputedStyle(viewer).position==='sticky'?viewer.getBoundingClientRect().height:0;
    const thresholdY=headerHeight+stickyExtra+48;
    const intersecting=items.filter(item=>visibleMap.get(item.id));
    if(intersecting.length){
      intersecting.sort((a,b)=>Math.abs(a.section.getBoundingClientRect().top-thresholdY)-Math.abs(b.section.getBoundingClientRect().top-thresholdY));
      setActive(intersecting[0].id);
      return;
    }
    let fallback=items[0].id;
    for(const item of items){
      if(item.section.getBoundingClientRect().top<=thresholdY)fallback=item.id;
    }
    setActive(fallback);
  }
  for(const item of items){
    item.link.addEventListener('click',()=>{
      lockUntil=performance.now()+650;
      setActive(item.id);
    });
  }
  if(window.IntersectionObserver){
    const navObserver=new IntersectionObserver(entries=>{
      for(const entry of entries)visibleMap.set(entry.target.id,entry.isIntersecting);
      resolveActive();
    },{rootMargin:'-18% 0px -52% 0px',threshold:[0,.1,.25,.5,.75,1]});
    for(const item of items)navObserver.observe(item.section);
  }
  window.addEventListener('scroll',resolveActive,{passive:true});
  window.addEventListener('resize',resolveActive,{passive:true});
  resolveActive();
})();

function progressTo(n){
  progress=Math.max(progress,Math.round(clamp(n,0,100)));
  const bar=q('#progress-bar'),text=q('#progress-text'),loader=q('#loader');
  if(bar){bar.style.width=progress+'%';bar.style.transform='none';}
  if(text)text.textContent=progress+'%';
  if(loader)loader.setAttribute('aria-valuenow',String(progress));
}
function releaseLoader(){
  if(loaderDone)return;loaderDone=true;progressTo(100);
  const el=q('#loader');if(!el)return;
  requestAnimationFrame(()=>{el.classList.add('is-done');el.style.opacity='0';el.style.pointerEvents='none';setTimeout(()=>{el.hidden=true;syncViewerStickyHeight();},reduce.matches?0:340);});
}
function updateLabels(){
  for(const key of Object.keys(choice)){
    const selected=choice[key];
    for(const button of qa('button[data-'+key+']'))button.setAttribute('aria-pressed',String(button.dataset[key]===selected));
    for(const selector of ['#'+key+'-label','#order-'+key]){const e=q(selector);if(e)e.textContent=labels[key][selected];}
  }
  const {price,lead}=calculateOrder();
  const priceEl=q('#order-price'),leadEl=q('#order-lead');
  if(priceEl)priceEl.textContent=price;
  if(leadEl)leadEl.textContent=lead;
  const summary=q('#order-summary');
  if(summary&&!q('#order-finish',summary))summary.textContent=[labels.finish[choice.finish],labels.dial[choice.dial],labels.strap[choice.strap],price,lead].join(' / ');
}
function select(key,value){
  const alias=key==='strap'&&value==='steel'?'bracelet':value;
  if(!own(labels[key],alias))return;
  choice[key]=alias;updateLabels();
  if(watch&&typeof watch[methods[key]]==='function'){
    watch[methods[key]](alias);
    if(stage)stage.dataset[key]=alias;
    if(key==='strap')refreshBounds();
  }
}
for(const key of Object.keys(choice))for(const e of qa('button[data-'+key+']'))e.addEventListener('click',()=>select(key,e.dataset[key]));
updateLabels();
function updateViewButtons(name){
  for(const button of qa('button[data-view]')){
    const view=button.dataset.view;
    if(view!=='reset')button.setAttribute('aria-pressed',String(view===name));
  }
  const text=q('#view-status')||q('#view-label');if(text)text.textContent=viewLabels[name]||'Свободный ракурс';
  if(stage)stage.dataset.view=name||'manual';
}
for(const button of qa('button[data-view]'))button.addEventListener('click',()=>moveToView(button.dataset.view==='reset'?'threequarter':button.dataset.view));
updateViewButtons('threequarter');
function setTouchMode(mode){
  touchMode=mode==='scroll'?'scroll':'rotate';
  const rotate=q('#mode-rotate'),scroll=q('#mode-scroll');
  rotate?.setAttribute('aria-pressed',String(touchMode==='rotate'));scroll?.setAttribute('aria-pressed',String(touchMode==='scroll'));
  if(viewer)viewer.dataset.touchMode=touchMode;
  syncTouchMode();
}
q('#mode-rotate')?.addEventListener('click',()=>setTouchMode('rotate'));
q('#mode-scroll')?.addEventListener('click',()=>setTouchMode('scroll'));
setTouchMode('rotate');
const tick=()=>{
  const text=q('#live-time');if(!text)return;
  const now=new Date(),two=n=>String(n).padStart(2,'0');
  text.textContent=two(now.getHours())+':'+two(now.getMinutes())+':'+two(now.getSeconds());
  if(text.tagName==='TIME')text.dateTime=now.toISOString();
};
tick();setInterval(()=>{if(!document.hidden)tick();},500);

/* Offline request card. There is deliberately no fictional server or booking. */
const form=q('#order-form');
if(form){
  form.noValidate=true;
  const inputName=form.elements.namedItem('name'),inputContact=form.elements.namedItem('contact'),inputComment=form.elements.namedItem('comment');
  const status=q('#form-status');let blobUrl=null;
  function fieldError(input,message){
    if(!input)return;input.setAttribute('aria-invalid',message?'true':'false');
    const error=q('#'+input.name+'-error');if(error){error.textContent=message;error.hidden=!message;}
  }
  for(const field of [inputName,inputContact,inputComment])field?.addEventListener('input',()=>fieldError(field,''));
  form.addEventListener('submit',event=>{
    event.preventDefault();
    if(!inputName||!inputContact||!status)return;
    const name=inputName.value.trim(),contact=inputContact.value.trim(),comment=inputComment?.value.trim()||'';
    const nameValid=name.length>=2&&name.length<=(inputName.maxLength>0?inputName.maxLength:100);
    const numbers=contact.replace(/\D/g,'');
    const emailValid=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
    const phoneValid=/^[+\d\s().-]+$/.test(contact)&&numbers.length>=7&&numbers.length<=15;
    const telegramValid=/^@[A-Za-z][A-Za-z0-9_]{2,31}$/.test(contact);
    const contactValid=emailValid||phoneValid||telegramValid;
    fieldError(inputName,nameValid?'':'Введите имя (не менее двух символов).');
    fieldError(inputContact,contactValid?'':'Укажите Telegram (@username) или email.');
    const commentLimit=inputComment&&inputComment.maxLength>0?inputComment.maxLength:1200;
    fieldError(inputComment,comment.length>commentLimit?'Сократите комментарий.':'');
    if(blobUrl){URL.revokeObjectURL(blobUrl);blobUrl=null;}
    status.replaceChildren();status.hidden=false;
    if(!nameValid||!contactValid||comment.length>commentLimit){
      (!nameValid?inputName:!contactValid?inputContact:inputComment)?.focus();return;
    }
    const {price,lead}=calculateOrder();
    const card={model:'VALEN Calibre 04',name,contact,comment,finish:labels.finish[choice.finish],dial:labels.dial[choice.dial],strap:labels.strap[choice.strap],price,lead,date:new Date().toISOString()};
    let saved=false;try{localStorage.setItem('valen:order:v3',JSON.stringify(card));saved=true;}catch{}
    status.textContent=saved?'Карточка заказа сохранена на устройстве. Данные не отправлены. ':'Карточка заказа подготовлена. Данные не отправлены. ';
    const content=['VALEN HORLOGERIE','CALIBRE 04 — КАРТОЧКА ЗАКАЗА','','Имя: '+name,'Контакт: '+contact,'Корпус: '+card.finish,'Циферблат: '+card.dial,'Ремешок: '+card.strap,'Цена: '+card.price,'Срок изготовления: '+card.lead,'Комментарий: '+comment,'Дата: '+new Date(card.date).toLocaleDateString('ru-RU'),'','Локальная копия. Заказ не передан в ателье.'].join('\n');
    blobUrl=URL.createObjectURL(new Blob(['\ufeff',content],{type:'text/plain;charset=utf-8'}));
    const a=document.createElement('a');a.href=blobUrl;a.download='VALEN-Calibre-04-order.txt';a.textContent='Скачать карточку';status.append(a);
  });
}

function messageOf(error){return (error?.message||String(error||'Не удалось открыть модель.')).replace(/\s+/g,' ').slice(0,240);}
function reportFailure(error){
  if(hasFailure)return;hasFailure=true;watch=null;
  if(stage){
    stage.dataset.renderMode='error';stage.querySelectorAll('canvas').forEach(el=>el.remove());
    const errorElement=q('#stage-error');if(errorElement){errorElement.textContent=messageOf(error);errorElement.hidden=false;}
    else{const el=document.createElement('p');el.className='stage-error';el.textContent=messageOf(error);stage.append(el);}
  }
  for(const b of qa('button[data-finish], button[data-dial], button[data-strap], button[data-view], #mode-rotate, #mode-scroll'))b.disabled=true;
  console.error('VALEN · 3D',error);releaseLoader();
}
function deadline(label,ms,work){
  let timer;
  return Promise.race([Promise.resolve().then(work),new Promise((_,no)=>timer=setTimeout(()=>no(new Error(label+': время ожидания истекло.')),ms))]).finally(()=>clearTimeout(timer));
}
async function boot(){
  if(!stage){releaseLoader();return;}
  progressTo(5);
  let sources;
  try{
    sources=await deadline('Локальные модули Three.js',20000,()=>Promise.all([
      import('../vendor/three/build/three.module.js'),
      import('../vendor/three/examples/jsm/controls/OrbitControls.js'),
      import('../vendor/three/examples/jsm/loaders/GLTFLoader.js'),
      import('../vendor/three/examples/jsm/loaders/RGBELoader.js'),
      import('../vendor/three/examples/jsm/environments/RoomEnvironment.js'),
      import('./watch.js')
    ]));
    if(String(sources[0].REVISION)!=='169'||typeof sources[5].loadWatch!=='function')throw new Error('В комплекте отсутствует совместимый загрузчик модели.');
  }catch(e){reportFailure(new Error('Не загружены локальные модули: '+messageOf(e)+' Запустите сайт через HTTP-сервер.'));return;}
  progressTo(22);await new Promise(requestAnimationFrame);
  let run=0;
  async function launch(mode){
    const id=++run;
    const retry=(error,profile)=>{
      if(id!==run||hasFailure)return;++run;
      console.warn('VALEN · режим '+profile,error);
      if(error?.code==='WEBGL2_UNAVAILABLE'||error?.code==='ASSET_UNAVAILABLE'){reportFailure(error);return;}
      const next=profile==='normal'?'safe':profile==='safe'?'basic':null;
      if(next)setTimeout(()=>launch(next),60);else reportFailure(error);
    };
    try{await initRenderer(...sources,mode,retry);}
    catch(e){retry(e,e.graphicsProfile||mode);}
  }
  launch('normal');
}

async function initRenderer(THREE,{OrbitControls},{GLTFLoader},{RGBELoader},{RoomEnvironment},{loadWatch},requestedMode,onFailure){
  const canvas=document.createElement('canvas'),disposers=[];
  let gl,renderer,scene,controls,environment,observer,visibilityObserver,model,frame=0,stopped=false,profile=requestedMode;
  const listen=(target,type,fn,opts)=>{target.addEventListener(type,fn,opts);disposers.push(()=>target.removeEventListener(type,fn,opts));};
  function stop(){
    if(stopped)return;stopped=true;cancelAnimationFrame(frame);frame=0;
    for(const f of disposers.splice(0))try{f();}catch{}
    observer?.disconnect();visibilityObserver?.disconnect();controls?.dispose();
    if(scene){
      const resources=new Set();
      scene.traverse(obj=>{
        if(obj.geometry)resources.add(obj.geometry);
        for(const m of (Array.isArray(obj.material)?obj.material:obj.material?[obj.material]:[])){
          resources.add(m);for(const v of Object.values(m))if(v?.isTexture)resources.add(v);
        }
      });
      for(const r of resources)try{r.dispose();}catch{}
    }
    environment?.dispose();
    try{renderer?.dispose();}catch{}
    try{if(gl&&!gl.isContextLost())gl.getExtension('WEBGL_lose_context')?.loseContext();}catch{}
    canvas.remove();watch=null;moveToView=()=>{};refreshBounds=()=>{};syncTouchMode=()=>{};
  }
  function failed(e){if(!stopped){stop();onFailure(e,profile);}}
  try{
    const attr={alpha:true,antialias:profile==='normal'&&!small.matches,depth:true,stencil:false,failIfMajorPerformanceCaveat:false,powerPreference:profile==='normal'?'high-performance':'default'};
    gl=canvas.getContext('webgl2',attr)||canvas.getContext('webgl2',{alpha:true,antialias:false,depth:true,stencil:false,failIfMajorPerformanceCaveat:false});
    if(!gl){const e=new Error('WebGL 2 недоступен. Включите аппаратное ускорение браузера и перезагрузите страницу.');e.code='WEBGL2_UNAVAILABLE';throw e;}
    const float=Boolean(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'));
    const lowGpu=gl.getParameter(gl.MAX_TEXTURE_SIZE)<4096||(navigator.deviceMemory&&navigator.deviceMemory<=2);
    if(profile==='normal'&&(!float||lowGpu))profile='safe';
    const safe=profile!=='normal';
    renderer=new THREE.WebGLRenderer({canvas,context:gl,alpha:true,antialias:attr.antialias,stencil:false});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,safe?1.35:2));
    renderer.setClearColor(0xF2F2EF,1);renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=safe?1.03:1.04;
    renderer.debug.checkShaderErrors=true;
    renderer.debug.onShaderError=(context,program,vertex,fragment)=>{
      const detail=[context.getProgramInfoLog(program),context.getShaderInfoLog(vertex),context.getShaderInfoLog(fragment)].filter(Boolean).join(' | ');
      throw new Error('Ошибка графического драйвера / shader: '+(detail||'не удалось собрать программу.').slice(0,350));
    };
    canvas.style.cssText='display:block;width:100%;height:100%;outline-offset:-3px;cursor:grab;';
    canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Интерактивная трёхмерная модель VALEN Calibre 04. Мышь или палец: вращение. Колесо или два пальца: масштаб.');canvas.tabIndex=0;
    stage.querySelectorAll('canvas').forEach(c=>c.remove());stage.prepend(canvas);
    scene=new THREE.Scene();
    const camera=new THREE.PerspectiveCamera(33,1,.08,150);
    function light(color,intensity,x,y,z){const l=new THREE.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l);}
    if(!safe){
      const pmrem=new THREE.PMREMGenerator(renderer);let hdr=null,room=null;
      try{
        try{
          hdr=await deadline('studio.hdr',12000,()=>new RGBELoader().loadAsync(new URL('../assets/studio.hdr',import.meta.url).href));
          environment=pmrem.fromEquirectangular(hdr);stage.dataset.environment='hdr';
        }catch(e){
          console.warn('VALEN · локальный HDR недоступен; применяется RoomEnvironment.',e);
          room=new RoomEnvironment();
          const strip=(position,size,mult)=>{
            const m=new THREE.MeshBasicMaterial({color:new THREE.Color('#faf9f5').multiplyScalar(mult),side:THREE.DoubleSide});
            const plane=new THREE.Mesh(new THREE.PlaneGeometry(...size),m);plane.position.set(...position);plane.lookAt(0,0,0);room.add(plane);
          };
          strip([-4,3.8,5],[1.5,6],3.7);strip([4,1,-3],[.85,5],4.7);
          environment=pmrem.fromScene(room,.05);stage.dataset.environment='room';
        }
        scene.environment=environment.texture;scene.environmentIntensity=.94;scene.environmentRotation.y=.36;
        const err=gl.getError();if(err!==gl.NO_ERROR)throw new Error('Ошибка студийного отражения WebGL: '+err);
      }finally{hdr?.dispose();room?.dispose();pmrem.dispose();}
      light(0xfff6e8,1.08,-3.5,6,6);light(0xeef3f7,.58,5.2,1.8,3.8);light(0xffffff,1.05,1.0,5,-4.5);
    }else{
      stage.dataset.environment='direct';
      scene.add(new THREE.HemisphereLight(0xffffff,0x93938f,2.1));
      light(0xfaf9f4,2.3,-3.5,6,6);light(0xffffff,1.2,5.2,1.8,3.8);light(0xffffff,1.50,1,5,-4.5);
    }
    progressTo(42);
    try{model=await deadline('watch.glb',32000,()=>loadWatch(THREE,GLTFLoader,n=>progressTo(42+36*clamp(n>1?n/100:n))));}
    catch(e){const error=new Error('Не удалось загрузить модель: '+messageOf(e));error.code='ASSET_UNAVAILABLE';throw error;}
    if(!model||!model.group||!model.setStrap){const e=new Error('В комплекте нет геометрии или конфигуратора ремешка.');e.code='ASSET_UNAVAILABLE';throw e;}
    watch=model;scene.add(model.group);
    for(const key of Object.keys(choice)){model[methods[key]](choice[key]);stage.dataset[key]=choice[key];}
    model.update?.(.3);model.updateTime?.(new Date());

    // A soft contact shadow sits below the original asset, not part of its geometry.
    const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;
    const shadowCtx=shadowCanvas.getContext('2d'),g=shadowCtx.createRadialGradient(64,64,5,64,64,62);
    g.addColorStop(0,'rgba(61,62,60,.19)');g.addColorStop(.50,'rgba(61,62,60,.095)');g.addColorStop(1,'rgba(61,62,60,0)');shadowCtx.fillStyle=g;shadowCtx.fillRect(0,0,128,128);
    const shadowMap=new THREE.CanvasTexture(shadowCanvas);shadowMap.colorSpace=THREE.SRGBColorSpace;
    const shadow=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:shadowMap,transparent:true,opacity:.8,depthWrite:false,side:THREE.FrontSide}));
    shadow.rotation.x=-Math.PI*.5;scene.add(shadow);

    // Keep an actual 3D object on low-end GPUs. Only shading features are removed.
    const simplified=new Map();
    function compatibilityMaterials(){
      if(!safe)return;
      model.group.traverse(obj=>{
        if(!obj.isMesh||!obj.material)return;
        const multi=Array.isArray(obj.material),mats=multi?obj.material:[obj.material];
        let changed=false;
        const replacements=mats.map(material=>{
          let m=material;
          if(m.userData?.valenSource)m=m.userData.valenSource;
          if(!m.isMeshStandardMaterial)return material;
          if(m.isMeshPhysicalMaterial&&m.transmission>0){m.transmission=0;m.opacity=Math.min(.09,m.opacity||.09);m.transparent=true;m.depthWrite=false;m.needsUpdate=true;}
          if(m.isMeshPhysicalMaterial&&m.clearcoat>0){m.clearcoat=0;m.needsUpdate=true;}
          m.metalness=Math.min(m.metalness,.67);
          if(profile!=='basic')return material;
          let replacement=simplified.get(m);
          if(!replacement){
            replacement=new THREE.MeshPhongMaterial({name:m.name,color:m.color,map:m.map,shininess:Math.max(3,62*(1-m.roughness)),specular:0x62625f,transparent:m.transparent,opacity:m.opacity,depthWrite:m.depthWrite,side:m.side});
            replacement.userData.valenSource=m;simplified.set(m,replacement);
          }
          replacement.color.copy(m.color);replacement.shininess=Math.max(3,62*(1-m.roughness));
          if(replacement.map!==m.map){replacement.map=m.map;replacement.needsUpdate=true;}
          if(material!==replacement)changed=true;return replacement;
        });
        if(changed)obj.material=multi?replacements:replacements[0];
      });
    }
    compatibilityMaterials();

    controls=new OrbitControls(camera,canvas);
    controls.enableDamping=true;controls.dampingFactor=.06;controls.enableZoom=true;controls.enablePan=false;
    controls.rotateSpeed=.68;controls.zoomSpeed=.8;controls.minPolarAngle=.045;controls.maxPolarAngle=Math.PI-.045;
    controls.touches.ONE=THREE.TOUCH.ROTATE;controls.touches.TWO=THREE.TOUCH.DOLLY_PAN;

    const V=THREE.Vector3, center=new V(),extent=new V(),points=[];
    const bound=new THREE.Box3(),v=new V(),sphere=new THREE.Sphere();
    const dirRight=new V(),dirUp=new V(),up=new V(0,1,0),temp=new V(),startTarget=new V(),endTarget=new V(),sph=new THREE.Spherical();
    const directions={threequarter:[.63,.18,1],front:[0,0,1],profile:[1,.025,0],back:[0,.035,-1]};
    let width=1,height=1,visible=true,isFirst=true,manual=false,animation=null,current='threequarter',last=0,slow=0;
    function actuallyVisible(node){for(let o=node;o&&o!==model.group.parent;o=o.parent)if(!o.visible)return false;return true;}
    function getGeometryBounds(){
      points.length=0;bound.makeEmpty();model.group.updateMatrixWorld(true);
      const instance=new THREE.Matrix4(),world=new THREE.Matrix4();
      function capture(x,y,z,matrix,include){v.set(x,y,z).applyMatrix4(matrix);bound.expandByPoint(v);if(include)points.push(v.x,v.y,v.z);}
      model.group.traverse(obj=>{
        if(!obj.isMesh||!actuallyVisible(obj)||!obj.geometry?.attributes.position)return;
        const geo=obj.geometry,attr=geo.attributes.position;
        // Instanced articulated bracelet links and stitching must be measured
        // using each instance matrix (base geometry alone sits at the origin).
        if(obj.isInstancedMesh){
          if(!geo.boundingBox)geo.computeBoundingBox();
          const bb=geo.boundingBox;
          for(let index=0;index<obj.count;index++){
            obj.getMatrixAt(index,instance);world.multiplyMatrices(obj.matrixWorld,instance);
            for(const x of [bb.min.x,bb.max.x])for(const y of [bb.min.y,bb.max.y])for(const z of [bb.min.z,bb.max.z])capture(x,y,z,world,true);
          }
          return;
        }
        // Removed source GLB triangle islands may leave orphan vertices, so
        // consider only actual rendered, indexed vertices.
        if(geo.index){
          const used=new Set();for(let j=0;j<geo.index.count;j++)used.add(geo.index.getX(j));
          const stride=Math.max(1,Math.floor(used.size/1800));let j=0;
          for(const i of used)capture(attr.getX(i),attr.getY(i),attr.getZ(i),obj.matrixWorld,++j%stride===0);
        }else{
          const stride=Math.max(1,Math.floor(attr.count/1800));
          for(let i=0;i<attr.count;i++)capture(attr.getX(i),attr.getY(i),attr.getZ(i),obj.matrixWorld,i%stride===0);
        }
      });
      if(bound.isEmpty())bound.setFromObject(model.group);
      bound.getCenter(center);bound.getSize(extent);bound.getBoundingSphere(sphere);
      if(!Number.isFinite(sphere.radius)||sphere.radius<=0)throw new Error('У модели отсутствуют размеры.');
      controls.minDistance=Math.max(2.25,sphere.radius*1.06);
      controls.maxDistance=Math.max(controls.minDistance*4,sphere.radius*5.2);
      shadow.position.set(center.x,bound.min.y-.055,center.z);
      shadow.scale.set(Math.max(extent.x*1.38,1),Math.max(extent.z*1.18,1),1);
    }
    const tan=Math.tan(THREE.MathUtils.degToRad(camera.fov*.5));
    function viewDestination(name){
      const direction=new V().fromArray(directions[name]||directions.threequarter).normalize();
      const target=center.clone();
      // The centre of the physical bounding volume anchors every orbit. Shift
      // along the front axis only for the face, preserving full object framing.
      if(model.faceCenter&&name==='front')target.z=model.faceCenter.z-.25;
      else if(model.faceCenter&&name==='threequarter')target.z=THREE.MathUtils.lerp(center.z,model.faceCenter.z,.24);
      dirRight.crossVectors(up,direction).normalize();dirUp.crossVectors(direction,dirRight).normalize();
      const margin=small.matches?.86:.91;let distance=0;
      const scaleX=1/(tan*camera.aspect*margin),scaleY=1/(tan*margin);
      for(let i=0;i<points.length;i+=3){
        const x=points[i]-target.x,y=points[i+1]-target.y,z=points[i+2]-target.z;
        const projected=x*direction.x+y*direction.y+z*direction.z;
        const sx=Math.abs(x*dirRight.x+y*dirRight.y+z*dirRight.z);
        const sy=Math.abs(x*dirUp.x+y*dirUp.y+z*dirUp.z);
        distance=Math.max(distance,projected+Math.max(sx*scaleX,sy*scaleY));
      }
      distance=clamp(Math.max(distance+.16,controls.minDistance),controls.minDistance,controls.maxDistance);
      return {target,direction,distance};
    }
    function allowInteraction(){return touchMode==='rotate';}
    function updateControlState(){
      const allowed=allowInteraction()&&!animation;
      controls.enabled=allowed;canvas.style.touchAction=allowInteraction()?'none':'pan-y';canvas.style.cursor=allowed?'grab':'auto';
      canvas.tabIndex=allowed?0:-1;
      stage.dataset.touchMode=allowInteraction()?'rotate':'scroll';stage.dataset.mode=stage.dataset.touchMode;
    }
    syncTouchMode=updateControlState;updateControlState();
    const onMedia=()=>updateControlState();if(small.addEventListener)listen(small,'change',onMedia);else{small.addListener(onMedia);disposers.push(()=>small.removeListener(onMedia));}
    function sizeCanvas(){
      const w=Math.round(stage.clientWidth),h=Math.round(stage.clientHeight);if(w<2||h<2)return false;
      if(w!==width||h!==height){
        width=w;height=h;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);return true;
      }
      return false;
    }
    function clearDamping(){controls.enableDamping=false;controls.update();controls.enableDamping=true;}
    function settle(name,immediate=false){
      if(!own(directions,name))name='threequarter';
      const dest=viewDestination(name);current=name;currentView=name;manual=false;updateViewButtons(name);
      if(immediate||reduce.matches){
        animation=null;controls.target.copy(dest.target);camera.position.copy(dest.direction).multiplyScalar(dest.distance).add(dest.target);camera.lookAt(dest.target);clearDamping();updateControlState();return;
      }
      clearDamping();
      startTarget.copy(controls.target);endTarget.copy(dest.target);
      const from=new THREE.Spherical().setFromVector3(temp.copy(camera.position).sub(startTarget));
      const to=new THREE.Spherical().setFromVector3(temp.copy(dest.direction).multiplyScalar(dest.distance));
      const angle=Math.atan2(Math.sin(to.theta-from.theta),Math.cos(to.theta-from.theta));
      animation={from,to,angle,start:performance.now(),duration:650};
      updateControlState();
    }
    function interrupted(){
      if(!animation)return;
      animation=null;clearDamping();manual=true;current=null;updateViewButtons(null);updateControlState();
    }
    listen(canvas,'pointerdown',()=>{if(allowInteraction())interrupted();},{capture:true});
    listen(canvas,'wheel',()=>{if(allowInteraction())interrupted();},{capture:true,passive:true});
    controls.addEventListener('start',()=>{manual=true;current=null;updateViewButtons(null);canvas.style.cursor='grabbing';});
    controls.addEventListener('end',()=>{canvas.style.cursor=allowInteraction()?'grab':'auto';});
    listen(canvas,'keydown',event=>{
      if(!allowInteraction())return;
      const key=event.key;if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home'].includes(key))return;
      event.preventDefault();if(key==='Home'){settle('threequarter');return;}
      interrupted();manual=true;current=null;updateViewButtons(null);
      sph.setFromVector3(temp.copy(camera.position).sub(controls.target));
      if(key==='ArrowLeft')sph.theta-=.12;if(key==='ArrowRight')sph.theta+=.12;
      if(key==='ArrowUp')sph.phi-=.12;if(key==='ArrowDown')sph.phi+=.12;
      if(key==='+'||key==='=')sph.radius*=.9;if(key==='-')sph.radius*=1.11;
      sph.phi=clamp(sph.phi,controls.minPolarAngle,controls.maxPolarAngle);sph.radius=clamp(sph.radius,controls.minDistance,controls.maxDistance);
      camera.position.copy(controls.target).add(temp.setFromSpherical(sph));clearDamping();
    });
    function updateAnimation(now){
      if(!animation){controls.update();return;}
      const a=animation,t=clamp((now-a.start)/a.duration),k=smooth(t);
      sph.radius=THREE.MathUtils.lerp(a.from.radius,a.to.radius,k);sph.theta=a.from.theta+a.angle*k;
      sph.phi=THREE.MathUtils.lerp(a.from.phi,a.to.phi,k);
      controls.target.copy(startTarget).lerp(endTarget,k);camera.position.copy(controls.target).add(temp.setFromSpherical(sph));camera.lookAt(controls.target);
      if(t>=1){animation=null;clearDamping();updateControlState();}
    }
    moveToView=name=>settle(name);
    refreshBounds=()=>{try{getGeometryBounds();if(!manual&&current)settle(current);}catch(e){console.warn('VALEN · границы модели',e);}};
    sizeCanvas();getGeometryBounds();settle(currentView,true);
    if(window.ResizeObserver){observer=new ResizeObserver(()=>{if(sizeCanvas()&&current&&!manual)settle(current);});observer.observe(stage);}
    else listen(window,'resize',()=>{if(sizeCanvas()&&current&&!manual)settle(current);});
    if(window.IntersectionObserver){visibilityObserver=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;},{rootMargin:'80px'});visibilityObserver.observe(viewer);}
    progressTo(88);

    function draw(now){
      frame=0;if(stopped||document.hidden)return;
      const elapsed=last?(now-last)*.001:1/60;last=now;const dt=clamp(elapsed,.001,.1);
      try{
        if(visible||isFirst){
          if(sizeCanvas()&&current&&!manual&&!animation)settle(current);
          updateAnimation(now);
          model.updateTime?.(new Date());model.update?.(dt);
          compatibilityMaterials();renderer.render(scene,camera);
          const distanceText=camera.position.distanceTo(controls.target).toFixed(4);if(stage.dataset.cameraDistance!==distanceText)stage.dataset.cameraDistance=distanceText;
          if(isFirst){
            const err=gl.getError();if(err!==gl.NO_ERROR)throw new Error('WebGL: код ошибки '+err);
            isFirst=false;stage.dataset.renderMode='webgl';stage.dataset.graphicsProfile=profile;stage.dataset.model='watch.glb';releaseLoader();
          }
          if(small.matches&&elapsed>.047&&elapsed<.3)slow++;else slow=Math.max(0,slow-2);
          if(slow>100&&renderer.getPixelRatio()>1.05){renderer.setPixelRatio(Math.max(1,renderer.getPixelRatio()*.82));renderer.setSize(width,height,false);slow=0;}
        }
        frame=requestAnimationFrame(draw);
      }catch(e){failed(e);}
    }
    listen(document,'visibilitychange',()=>{
      if(document.hidden){cancelAnimationFrame(frame);frame=0;}
      else if(!stopped&&!frame){last=0;tick();frame=requestAnimationFrame(draw);}
    });
    listen(canvas,'webglcontextlost',event=>{event.preventDefault();failed(new Error('Графический контекст WebGL потерян.'));});
    frame=requestAnimationFrame(draw);
  }catch(e){e.graphicsProfile=profile;stop();throw e;}
}
boot();
