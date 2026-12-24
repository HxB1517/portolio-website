/** VALEN Calibre 04 model adapter.
 * External CC-BY 4.0 Dress Watch body by vinish.dev; original watch.glb unchanged.
 * Its face, machined case, lugs, spring bars, crown and three hands are retained.
 * The old band components are pruned and fitted with three new articulated straps.
 * Unit ≈10 mm; +Z is the face, +Y twelve o'clock, +X crown.
 */
export async function loadWatch(T, GLTFLoader, onProgress = () => {}) {
  const TAU=Math.PI*2;
  const root=new T.Group(); root.name='VALEN Calibre 04';
  const content=new T.Group(); root.add(content);
  const asset=name=>new URL('../assets/'+name,import.meta.url).href;
  const textures=new T.TextureLoader();
  let complete=0;
  const done=()=>onProgress(++complete/7);
  const gltfTask=new GLTFLoader().loadAsync(asset('watch.glb')).then(g=>{done();return g});
  const textureTask=(name, color=true)=>textures.loadAsync(asset(name)).then(t=>{
    if(color)t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;done();return t;
  });
  const [gltf,blackMap,whiteMap,blueMap,leatherMap,leatherNormal,leatherRough]=await Promise.all([
    gltfTask,textureTask('dial-black.png'),textureTask('dial-white.png'),textureTask('dial-blue.png'),
    textureTask('leather-color.jpg'),textureTask('leather-normal.jpg',false),textureTask('leather-roughness.jpg',false)
  ]);
  const maps={black:blackMap,white:whiteMap,blue:blueMap};for(const map of Object.values(maps)){map.flipY=false;map.needsUpdate=true;}
  for(const map of [leatherMap,leatherNormal,leatherRough]){
    map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(.6,3.8);map.needsUpdate=true;
  }
  const main=gltf.scene.children[0];main.position.set(0,0,0);main.quaternion.identity();
  const original=new T.Group();original.name='Licensed external GLB / retained watch head';original.add(gltf.scene);
  original.scale.set(106.2,106.2,122);content.add(original);
  const metal=(name,color,roughness,metalness=.99)=>new T.MeshStandardMaterial({name,color,roughness,metalness});
  const caseMat=metal('Case · satin steel','#8a8e90',.34);
  const bevelMat=metal('Bezel · polished edge','#d5d9d9',.18);
  const hardware=metal('Crown · fluted / spring pins','#b6bbbc',.27);
  const centerMat=metal('Bracelet · middle links','#a4a9ab',.23);
  const brushMat=metal('Bracelet · outer links','#969d9f',.37);
  const faceIndex=metal('Indices / applied markers','#e1e3e1',.24,.88);
  const handMat=metal('Dauphine hands','#dce0df',.20,.85);
  const secondMat=metal('Small seconds · polished steel','#c3c6c6',.22,.72);
  const crystalMat=new T.MeshPhysicalMaterial({
    name:'Sapphire · transparent optical crystal',color:0xffffff,
    roughness:.065,metalness:0,ior:1.5,transmission:.94,thickness:.025,
    transparent:true,opacity:.035,clearcoat:1,clearcoatRoughness:.065,
    envMapIntensity:.22,depthWrite:false
  });
  const allMaterials=new Set([caseMat,bevelMat,hardware,centerMat,brushMat,faceIndex,handMat,secondMat,crystalMat]);
  let dialMat,hour,minute,seconds;
  // Weld only spatially coincident source vertices to identify original physical parts.
  // Never rebuild the head; keep the original position, UV and normal buffers verbatim.
  function components(g){
    const p=g.attributes.position,idx=g.index,ids=Array.from({length:p.count},(_,i)=>i),byPoint=new Map();
    function find(i){while(ids[i]!==i){ids[i]=ids[ids[i]];i=ids[i];}return i;}
    function union(a,b){a=find(a);b=find(b);if(a!==b)ids[b]=a;}
    for(let i=0;i<p.count;i++){
      const k=[p.getX(i),p.getY(i),p.getZ(i)].map(n=>Math.round(n*1e7)).join('/');
      if(byPoint.has(k))union(i,byPoint.get(k));else byPoint.set(k,i);
    }
    const n=idx?idx.count:p.count,at=i=>idx?idx.getX(i):i;
    for(let i=0;i<n;i+=3){union(at(i),at(i+1));union(at(i),at(i+2));}
    const groups=new Map();
    for(let i=0;i<n;i+=3){
      const triple=[at(i),at(i+1),at(i+2)],key=find(triple[0]);let c=groups.get(key);
      if(!c){c={box:new T.Box3(),indices:[]};groups.set(key,c);}
      for(const a of triple){c.box.expandByPoint(new T.Vector3().fromBufferAttribute(p,a));c.indices.push(a);}
    }
    return [...groups.values()];
  }
  function sliceMesh(obj, classifier){
    const buckets=new Map();
    for(const c of components(obj.geometry)){
      const mat=classifier(c.box);
      if(!mat)continue;
      let ids=buckets.get(mat);if(!ids){ids=[];buckets.set(mat,ids);}ids.push(...c.indices);
    }
    const p=obj.parent;
    for(const [mat,indices] of buckets){
      const geo=obj.geometry.clone();geo.setIndex(indices);geo.clearGroups();
      // This mesh keeps source attributes but does not draw the omitted band islands.
      // Trim unused bounds, otherwise camera fitting would still see deleted buckle parts.
      const bounds=new T.Box3(),v=new T.Vector3();
      for(const i of indices)bounds.expandByPoint(v.fromBufferAttribute(geo.attributes.position,i));
      geo.boundingBox=bounds;geo.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
      const m=new T.Mesh(geo,mat);m.name=obj.name+' / '+mat.name;
      m.position.copy(obj.position);m.quaternion.copy(obj.quaternion);m.scale.copy(obj.scale);p.add(m);
    }
    p.remove(obj);obj.geometry.dispose();
  }
  const bodyMeshes=main.children.filter(o=>o.isMesh&&o.name.indexOf('Watch_')===0);
  for(const obj of bodyMeshes){
    const n=obj.material.name;
    if(n==='Croc_Brown'||n==='Thread'){main.remove(obj);obj.geometry.dispose();continue;}
    if(n==='Gold'){
      sliceMesh(obj,b=>{
        const m=b.min,M=b.max,W=M.x-m.x,H=M.y-m.y;
        if(m.z<-.020)return null; // original buckle and tongue on rear of old band
        if(m.z>0&&W<.015&&H<.015)return faceIndex; // hand-applied markers / subdial ring
        if(m.z>.0009&&W>.028&&H>.028)return bevelMat;
        if(W>.015&&H<.002)return hardware; // original spring bar
        return caseMat;
      });continue;
    }
    if(n==='Dark'){sliceMesh(obj,b=>b.min.z<-.020?null:obj.material);allMaterials.add(obj.material);continue;}
    if(n==='Crystal'){obj.material=crystalMat;obj.renderOrder=10;continue;}
    if(n==='Dial_Dress'){dialMat=obj.material;dialMat.map=blackMap;dialMat.color.set('#e5e5e4');dialMat.roughness=.54;dialMat.metalness=.07;dialMat.needsUpdate=true;}
    allMaterials.add(obj.material);
  }
  hour=main.getObjectByName('Hour_Hand');minute=main.getObjectByName('Minute_Hand');seconds=main.getObjectByName('Small_Second_Hand');
  const crown=main.getObjectByName('Crown');
  function assign(o,mat){if(o)o.traverse(x=>{if(x.isMesh)x.material=mat;});}
  assign(hour,handMat);assign(minute,handMat);assign(seconds,secondMat);assign(crown,hardware);
  // New bands begin precisely at the retained GLB spring-bar axes:
  // x±1.0195, y±2.2833, z=-0.1952 (after 106.2/122 normalization).
  const curve=new T.CatmullRomCurve3([
    [2.2833,-.1952],[2.76,-.60],[3.10,-1.30],[3.28,-2.36],[3.12,-3.44],
    [2.57,-4.47],[1.50,-5.24],[0,-5.48],[-1.50,-5.24],[-2.57,-4.47],
    [-3.12,-3.44],[-3.28,-2.36],[-3.10,-1.30],[-2.76,-.60],[-2.2833,-.1952]
  ].map(([y,z])=>new T.Vector3(0,y,z)));
  curve.arcLengthDivisions=360;curve.updateArcLengths();
  const strapLength=curve.getLength(),X=new T.Vector3(1,0,0);
  const width=t=>1.90-.32*Math.sin(Math.PI*t)**.65;
  function basis(t){
    t=Math.max(0,Math.min(1,t));
    const P=curve.getPointAt(t),Y=curve.getTangentAt(t).normalize(),N=new T.Vector3().crossVectors(X,Y).normalize();
    const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(X,Y,N));
    return {P,Y,N,q};
  }
  function point(t,x=0,z=0){
    const b=basis(t);return b.P.clone().addScaledVector(X,x).addScaledVector(b.N,z);
  }
  function tr(group,geo,mat){const m=new T.Mesh(geo,mat);group.add(m);return m;}
  // Small beveled link blanks, machined edge highlights and curved hinge path.
  const sh=new T.Shape();sh.moveTo(-.43,-.38);sh.lineTo(.43,-.38);sh.quadraticCurveTo(.47,-.38,.47,-.32);sh.lineTo(.47,.32);sh.quadraticCurveTo(.47,.38,.43,.38);sh.lineTo(-.43,.38);sh.quadraticCurveTo(-.47,.38,-.47,.32);sh.lineTo(-.47,-.32);sh.quadraticCurveTo(-.47,-.38,-.43,-.38);
  const linkGeo=new T.ExtrudeGeometry(sh,{depth:.8,bevelEnabled:true,bevelThickness:.10,bevelSize:.034,bevelSegments:2,steps:1,curveSegments:2});
  linkGeo.translate(0,0,-.4);linkGeo.computeBoundingBox();const linkSize=linkGeo.boundingBox.getSize(new T.Vector3());linkGeo.scale(1/linkSize.x,1/linkSize.y,1/linkSize.z);
  const compose=(p,q,scale)=>new T.Matrix4().compose(p,q,scale);
  function blank(group,t,x,w,len,thick,mat,z=0){
    const b=basis(t),m=tr(group,linkGeo,mat);m.position.copy(b.P).addScaledVector(X,x).addScaledVector(b.N,z);m.quaternion.copy(b.q);m.scale.set(w,len,thick);return m;
  }
  // Curved terminal inserts fill the original gap between case flank and spring bar.
  // Their near edges follow the real case's circular radius instead of leaving open sky.
  function terminal(group,side,x0,x1,material,depth=.24,zOffset=0){
    const R=1.975, pos=[],uv=[],ix=[],start=basis(0);
    const nearY=x=>Math.sqrt(Math.max(.01,R*R-x*x))+.009;
    // Hermite-like sweep with subdivided surface normals: curved fit, no
    // triangulated n-gon facets or triangular glints over the end link.
    const evalPoint=(u,t,top)=>{
      const x=x0+(x1-x0)*u;
      const edge=Math.min(1,Math.min(u,1-u)*7),h=(top?.115:-.107)*(.82+.18*edge);
      const far=start.P.clone().addScaledVector(start.N,h);
      const ny=nearY(x),nz=(top?.046:.046-depth)+zOffset;
      const y=T.MathUtils.lerp(ny,far.y+.011,t);
      const z=T.MathUtils.lerp(nz,far.z+zOffset,t*t*(3-2*t));
      return [x,y,z];
    };
    function patch(nx,nt,fn,flip=false){
      const offset=pos.length/3;
      for(let j=0;j<=nt;j++)for(let i=0;i<=nx;i++){
        pos.push(...fn(i/nx,j/nt));uv.push(i/nx,j/nt);
        if(i<nx&&j<nt){const a=offset+j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;
          if(flip)ix.push(a,c,b,b,c,d);else ix.push(a,b,c,b,d,c);}
      }
    }
    const interp=(a,b,t)=>a.map((v,i)=>T.MathUtils.lerp(v,b[i],t));
    patch(10,12,(u,t)=>evalPoint(u,t,true));patch(10,12,(u,t)=>evalPoint(u,t,false),true);
    patch(10,1,(u,k)=>interp(evalPoint(u,0,false),evalPoint(u,0,true),k));
    patch(10,1,(u,k)=>interp(evalPoint(u,1,false),evalPoint(u,1,true),k),true);
    patch(1,12,(k,t)=>interp(evalPoint(0,t,true),evalPoint(0,t,false),k),true);
    patch(1,12,(k,t)=>interp(evalPoint(1,t,true),evalPoint(1,t,false),k));
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
    const m=tr(group,g,material);m.scale.y=side;m.name='Fitted curved end-link';return m;
  }
  const strapGroups={};
  const bracelet=new T.Group();bracelet.name='Bracelet · articulated steel';content.add(bracelet);strapGroups.bracelet=bracelet;
  {
    const N=46, pitch=strapLength/N;
    const outer=new T.InstancedMesh(linkGeo,brushMat,N*2),inner=new T.InstancedMesh(linkGeo,centerMat,N);
    bracelet.add(outer,inner);
    const pinG=new T.CylinderGeometry(.040,.040,1,12);pinG.rotateZ(Math.PI/2);
    const pins=new T.InstancedMesh(pinG,hardware,N-1);bracelet.add(pins);
    for(let i=0;i<N;i++){
      const t=(i+.5)/N,b=basis(t),w=width(t),c=w*.398,side=(w-c)/2-.025;
      const len=pitch-.025,thick=.22;
      for(let j=0;j<2;j++){
        const x=(j===0?-1:1)*(c*.5+side*.5+.013),p=b.P.clone().addScaledVector(X,x);
        outer.setMatrixAt(i*2+j,compose(p,b.q,new T.Vector3(side,len,thick)));
      }
      inner.setMatrixAt(i,compose(b.P.clone().addScaledVector(b.N,.027),b.q,new T.Vector3(c-.012,len+.005,thick+.035)));
      if(i<N-1){const f=(i+1)/N,p=point(f,0,-.014);pins.setMatrixAt(i,compose(p,new T.Quaternion(),new T.Vector3(width(f)-.13,1,1)));}
    }
    for(const obj of [outer,inner,pins]){obj.instanceMatrix.needsUpdate=true;obj.computeBoundingBox();obj.computeBoundingSphere();}
    for(const side of [-1,1]){
      terminal(bracelet,side,-.946,-.372,brushMat,.23);
      terminal(bracelet,side,-.357,.357,centerMat,.245,.018);
      terminal(bracelet,side,.372,.946,brushMat,.23);
    }
    // A broad low-profile deployant cover spans the center links on the wrist underside.
    blank(bracelet,.5,0,1.56,1.05,.14,brushMat,.115);
    blank(bracelet,.5,-.74,.095,.48,.12,hardware,.035);
    blank(bracelet,.5,.74,.095,.48,.12,hardware,.035);
  }
  const leatherMat=new T.MeshStandardMaterial({
    name:'Smooth dark leather · ambientCG 026',map:leatherMap,normalMap:leatherNormal,
    roughnessMap:leatherRough,normalScale:new T.Vector2(.17,.17),
    roughness:.96,color:'#d8c0aa',metalness:0
  });
  const rubberMat=new T.MeshStandardMaterial({name:'Black rubber · molded channels',color:'#191b1c',roughness:.80,metalness:0});
  const rubberEdge=metal('Rubber · molded seam','#252729',.84,0);
  [leatherMat,rubberMat,rubberEdge].forEach(m=>allMaterials.add(m));
  // Swept anatomically curved strap cross-sections. Broad top is smooth, bevels wrap around the edge.
  const leatherProfile=[
    [-1,-.025],[-.99,.052],[-.96,.102],[-.84,.132],[-.52,.153],[0,.166],[.52,.153],[.84,.132],[.96,.102],[.99,.052],[1,-.025],[.97,-.094],[.89,-.130],[-.89,-.130],[-.97,-.094]
  ];
  const rubberProfile=[
    [-1,-.018],[-.99,.075],[-.94,.131],[-.79,.138],[-.71,.095],[-.66,.095],[-.59,.145],[-.42,.155],[0,.17],[.42,.155],[.59,.145],[.66,.095],[.71,.095],[.79,.138],[.94,.131],[.99,.075],[1,-.018],[.97,-.116],[.88,-.14],[-.88,-.14],[-.97,-.116]
  ];
  function wrapGeometry(profile){
    const pos=[],uv=[],ix=[],N=128,E=14,L=profile.length,total=N+2*E;
    const ring=(i,u,h)=>{
      const t=(i-E)/N;
      if(t>=0&&t<=1)return point(t,u*width(t)*.5,h);
      const near=t<0?0:1,side=t<0?1:-1,end=point(near,u*width(near)*.5,h),x=end.x;
      // The strap itself extends between the lugs. Exact common boundary with
      // the molded sweep prevents a join seam or detached-looking insert.
      const k=T.MathUtils.clamp(t<0?i/E:(total-i)/E,0,1);
      const y=side*(Math.sqrt(Math.max(.01,1.975**2-x*x))+.009);
      const z=h-.115;
      return new T.Vector3(x,T.MathUtils.lerp(y,end.y,k),T.MathUtils.lerp(z,end.z,k));
    };
    for(let i=0;i<=total;i++){
      const t=(i-E)/N;
      for(let k=0;k<L;k++){
        const [u,h]=profile[k];pos.push(...ring(i,u,h));uv.push((u+1)*.5,t);
        if(i<total){const a=i*L+k,c=i*L+(k+1)%L,d=a+L,e=c+L;ix.push(a,c,d,c,e,d);}
      }
    }
    for(let k=1;k<L-1;k++){ix.push(0,k+1,k,total*L,total*L+k,total*L+k+1);}
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix);geo.computeVertexNormals();geo.computeBoundingSphere();return geo;
  }
  function clasp(group){
    blank(group,.5,0,1.55,.97,.135,brushMat,.145);
    blank(group,.5,-.72,.085,.45,.12,hardware,.06);blank(group,.5,.72,.085,.45,.12,hardware,.06);
  }
  const leather=new T.Group();leather.name='Leather · smooth grain';content.add(leather);strapGroups.leather=leather;
  tr(leather,wrapGeometry(leatherProfile),leatherMat);clasp(leather);
  const rubber=new T.Group();rubber.name='Rubber · molded matte';content.add(rubber);strapGroups.rubber=rubber;
  tr(rubber,wrapGeometry(rubberProfile),rubberMat);clasp(rubber);
  // Position the camera target consistently across all three fitted attachments.
  content.updateMatrixWorld(true);
  // Bounds from active bracelet and actual retained head (trimmed source indices).
  leather.visible=rubber.visible=false;
  const bbox=new T.Box3().setFromObject(content),center=bbox.getCenter(new T.Vector3());
  content.position.sub(center);root.updateMatrixWorld(true);
  const faceCenter=new T.Vector3(0,0,.00115*122).sub(center);
  const colors={
    steel:['#979d9f','#dce0df','#b8bdbe','#b2b7b8','#a1a7aa',.33,.16,.28,.21,.38],
    pvd:['#303235','#4a4b4d','#3b3e40','#37393b','#333538',.48,.33,.40,.36,.51],
    titanium:['#777d80','#b3babd','#8e9497','#92989a','#7f898d',.48,.24,.36,.32,.49]
  };
  const labels={
    black:['#e5e5e4','#e0e3e2','#f1f3f2','#c9cbca'],
    white:['#d7dada','#344147','#2e3538','#44545b'],
    blue:['#e6e8e8','#e0e4e6','#f0f3f4','#c4cbd0']
  };
  const cmats=[caseMat,bevelMat,hardware,centerMat,brushMat,dialMat,faceIndex,handMat,secondMat];
  const targets=cmats.map(m=>m.color.clone()),roughTargets=cmats.map(m=>m.roughness);
  let currentFinish='steel',currentDial='black';
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  function setFinish(k){
    if(k==='dlc'||k==='black')k='pvd';
    if(!own(colors,k))return;currentFinish=k;const data=colors[k];
    for(let i=0;i<5;i++){targets[i].set(data[i]);roughTargets[i]=data[i+5];}
  }
  function setDial(k){
    if(k==='obsidian')k='black';if(k==='ivory')k='white';
    if(!own(labels,k))return;currentDial=k;
    dialMat.map=maps[k];dialMat.needsUpdate=true;
    labels[k].forEach((v,i)=>targets[5+i].set(v));
  }
  function setStrap(k){
    if(k==='steel')k='bracelet';
    if(!own(strapGroups,k))return;
    for(const [key,g] of Object.entries(strapGroups))g.visible=key===k;
  }
  function updateTime(now=new Date()){
    if(!(now instanceof Date))now=new Date(now);
    const s=now.getSeconds()+now.getMilliseconds()/1000,m=now.getMinutes()+s/60,h=now.getHours()%12+m/60;
    if(hour)hour.rotation.z=-h*TAU/12;if(minute)minute.rotation.z=-m*TAU/60;if(seconds)seconds.rotation.z=-s*TAU/60;
  }
  function update(dt=1/60){
    const a=1-Math.exp(-11*Math.max(0,Math.min(dt,.25)));
    for(let i=0;i<cmats.length;i++){
      cmats[i].color.lerp(targets[i],a);cmats[i].roughness+=(roughTargets[i]-cmats[i].roughness)*a;
    }
  }
  setFinish('steel');setDial('black');setStrap('bracelet');updateTime();for(let i=0;i<6;i++)update(.25);
  return {group:root,faceCenter,setFinish,setDial,setStrap,updateTime,update,materials:[...allMaterials],bounds:new T.Box3().setFromObject(root)};
}
