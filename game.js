'use strict';
(() => {
const $ = id => document.getElementById(id);
const entry=$('entry'), nameInput=$('name'), enter=$('enter'), gesture=$('gesture');
const screens=['intro','play','cooldown'];
let active='intro', label='', ready=false, sound=true, effects=true, haptics=true;
let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let scene,camera,renderer,boxer,hips,head,arms=[],legs=[],faceTexture,faceContext,THREE;
let audio=null, breathStart=0, breathTimer=0, shake=0, flashTimer=0, lastHit=0, chain=0;
let lastFrame=0, frameId=0, drag=null, bursts=[], clock=0;
const motion={x:0,vx:0,y:0,vy:0,tilt:0,vt:0,twist:0,vw:0,nod:0,vn:0,lean:0,vl:0,flop:0,vf:0};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const rand=(a,b)=>a+Math.random()*(b-a);
$('reduced').checked=reduced;
enter.disabled=true;
function show(screen){
  active=screen;document.body.dataset.screen=screen;
  screens.forEach(s=>$(s).hidden=s!==screen);
  $('home').hidden=screen==='intro';$('actions').hidden=screen==='intro';
  $('options').hidden=true;$('settings').setAttribute('aria-expanded','false');
  clearInterval(breathTimer);
  if(screen==='cooldown'){breathStart=performance.now();breathe();breathTimer=setInterval(breathe,100);}
  if(boxer)boxer.visible=screen==='play';
  if(screen!=='play'){drag=null;shake=0;}
  if(screen==='play')requestAnimationFrame(()=>gesture.focus({preventScroll:true}));
  if(screen==='intro')nameInput.focus({preventScroll:true});
}
document.body.dataset.screen='intro';
function breathe(){
  const elapsed=(performance.now()-breathStart)/1000, t=elapsed%8, inward=t<4;
  $('breathText').textContent=inward?'Breathe in':'Breathe out';
  $('breathCount').textContent=Math.ceil(inward?4-t:8-t)+'s';
  const amount=inward?t/4:(8-t)/4;
  $('orb').style.transform=reduced?'none':'scale('+(.90+.25*amount)+')';
}
function resetMotion(){Object.keys(motion).forEach(k=>motion[k]=0);chain=0;shake=0;}
entry.addEventListener('submit',e=>{
  e.preventDefault();if(!ready)return;
  label=nameInput.value.trim();if(!label){nameInput.focus();return;}
  $('target').textContent=label;paintFace(label);resetMotion();unlockAudio();show('play');
});
function end(){label='';nameInput.value='';$('target').textContent='';if(faceContext)paintFace('');resetMotion();show('intro');}
$('home').onclick=end;$('change').onclick=end;$('finish').onclick=end;
$('cool').onclick=()=>show('cooldown');$('again').onclick=()=>{resetMotion();show('play');};
$('sound').onclick=()=>{sound=!sound;$('sound').setAttribute('aria-pressed',String(sound));$('sound').setAttribute('aria-label',sound?'Mute sound':'Unmute sound');if(sound)unlockAudio();};
$('settings').onclick=()=>{const open=$('options').hidden;$('options').hidden=!open;$('settings').setAttribute('aria-expanded',String(open));};
$('effects').onchange=e=>{effects=e.target.checked;};$('haptics').onchange=e=>{haptics=e.target.checked;};
$('reduced').onchange=e=>{reduced=e.target.checked;shake=0;};
function unlockAudio(){if(!sound)return;try{const AC=window.AudioContext||window.webkitAudioContext;if(AC&&!audio)audio=new AC();if(audio&&audio.state==='suspended')audio.resume().catch(()=>{});}catch(_){}}
function impactAudio(power){
  if(!sound||!audio||audio.state!=='running')return;
  const t=audio.currentTime,d=.10+power*.025;
  const osc=audio.createOscillator(),gain=audio.createGain();
  osc.type='triangle';osc.frequency.setValueAtTime(110+power*25,t);osc.frequency.exponentialRampToValueAtTime(42,t+d);
  gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.12+power*.04,t+.008);gain.gain.exponentialRampToValueAtTime(.0001,t+d);
  osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+d);
  const n=audio.createBuffer(1,Math.floor(audio.sampleRate*.055),audio.sampleRate),a=n.getChannelData(0);
  for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*Math.pow(1-i/a.length,2);
  const src=audio.createBufferSource(),ng=audio.createGain(),f=audio.createBiquadFilter();
  src.buffer=n;f.type='lowpass';f.frequency.value=1300+power*500;ng.gain.value=.13;
  src.connect(f).connect(ng).connect(audio.destination);src.start(t);
}
function mat(color,roughness=.65,metalness=0){return new THREE.MeshStandardMaterial({color,roughness,metalness});}
function mesh(geo,material,parent,x=0,y=0,z=0,shadow=true){
  const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=shadow;parent.add(m);return m;
}
function group(parent,x=0,y=0,z=0){const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);return g;}
function sphere(parent,material,x,y,z,sx,sy,sz,detail=20){const m=mesh(new THREE.SphereGeometry(1,detail,12),material,parent,x,y,z);m.scale.set(sx,sy,sz);return m;}
function rounded(w,h,d,r=.15){
  r=Math.min(r,w*.48,h*.48);const s=new THREE.Shape(),x=-w/2,y=-h/2;
  s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);
  const bevel=Math.min(.08,d*.18,r*.45),g=new THREE.ExtrudeGeometry(s,{depth:d-2*bevel,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:bevel,bevelThickness:bevel,curveSegments:10});g.center();return g;
}
function box(parent,m,x,y,z,w,h,d,r=.08){return mesh(rounded(w,h,d,r),m,parent,x,y,z);}
function rod(parent,m,a,b,r=.03){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),v=B.clone().sub(A);const o=mesh(new THREE.CylinderGeometry(r,r,v.length(),12),m,parent);o.position.copy(A.add(B).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());return o;}
function textPlane(parent,txt,w,h,x,y,z,color='#ffffff'){
  const c=document.createElement('canvas');c.width=512;c.height=256;const g=c.getContext('2d');
  g.clearRect(0,0,c.width,c.height);g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';g.font='900 italic 112px Arial,sans-serif';g.fillText(txt,256,128,460);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  return mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}),parent,x,y,z,false);
}
function paintFace(name){
  if(!faceContext)return;const c=faceContext; c.clearRect(0,0,1024,512); c.fillStyle='#362019';c.textAlign='center';c.textBaseline='middle';
  let size=180;c.font='italic 900 '+size+'px system-ui,sans-serif';
  while(c.measureText(name).width>875&&size>38){size-=5;c.font='italic 900 '+size+'px system-ui,sans-serif';}
  c.fillText(name,512,256,890);faceTexture.needsUpdate=true;
}
function buildBoxer(){
  const skin=mat(0xf5aa77,.57),skinShade=mat(0xe89a6a,.65),red=mat(0xe92b37,.43),darkRed=mat(0x9c1028,.59),white=mat(0xf5f3eb,.6),black=mat(0x151925,.75),sole=mat(0x303243,.8),hair=mat(0x412016,.53),hair2=mat(0x773719,.5),hair3=mat(0xa45a31,.55);
  boxer=group(scene);hips=group(boxer,0,1.15,0);
  box(hips,black,0,.07,0,.73,.34,.46,.13);
  const torso=box(hips,red,0,.46,.015,.76,.70,.51,.22);torso.scale.set(1,1,1);
  box(hips,darkRed,0,.15,.015,.78,.12,.52,.045);
  sphere(hips,darkRed,0,.79,-.09,.40,.22,.31);
  box(hips,red,0,.36,.31,.42,.17,.045,.055);
  rod(hips,white,[-.11,.74,.32],[-.12,.47,.33],.011);
  rod(hips,white,[.11,.74,.32],[.12,.47,.33],.011);
  textPlane(hips,'R/R',.39,.20,0,.55,.30);
  sphere(hips,skin,0,.85,0,.17,.19,.17);
  head=group(hips,0,1.24,0);
  box(head,skin,0,.04,0,1.23,1.01,.84,.24);
  sphere(head,skinShade,-.66,.02,0,.15,.22,.14);sphere(head,skinShade,.66,.02,0,.15,.22,.14);
  sphere(head,skin,-.67,.03,.04,.095,.14,.08);sphere(head,skin,.67,.03,.04,.095,.14,.08);
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;faceContext=canvas.getContext('2d');faceTexture=new THREE.CanvasTexture(canvas);faceTexture.colorSpace=THREE.SRGBColorSpace;
  mesh(new THREE.PlaneGeometry(1.12,.56),new THREE.MeshBasicMaterial({map:faceTexture,transparent:true,depthWrite:false}),head,0,.02,.433,false);
  // Layered, sculpted hair cap and swept locks.
  const cap=sphere(head,hair,0,.51,-.08,.69,.34,.46);cap.rotation.z=.08;
  for(let i=0;i<7;i++){
    const x=-.52+i*.165, y=.51+.18*Math.sin(i/6*Math.PI), z=.19+.035*Math.cos(i);
    const lock=sphere(head,i%3===0?hair2:hair,x,y,z,.145,.29,.29);
    lock.rotation.z=-.48+i*.09;
    const sheen=sphere(head,i%2?hair2:hair3,x-.028,y+.09,z+.105,.063,.175,.14);
    sheen.rotation.z=lock.rotation.z;
  }
  sphere(head,hair,-.62,.30,-.06,.115,.29,.25).rotation.z=-.12;
  sphere(head,hair,.62,.30,-.06,.115,.29,.25).rotation.z=.12;
  // Shoulder, elbow and glove groups animate separately.
  for(const side of [-1,1]){
    const shoulder=group(hips,side*.44,.62,0);
    sphere(shoulder,red,0,-.08,0,.19,.22,.20);
    const upper=sphere(shoulder,skin,0,-.25,0,.135,.23,.14);
    const elbow=group(shoulder,0,-.40,0);
    sphere(elbow,skin,0,-.13,.055,.125,.19,.13);
    const glove=group(elbow,0,-.30,.08);
    box(glove,darkRed,0,.09,0,.24,.22,.25,.07);
    box(glove,white,0,.10,.012,.25,.065,.26,.025);
    sphere(glove,red,0,-.12,.04,.235,.255,.255);
    sphere(glove,red,-side*.16,-.025,.13,.115,.16,.13);
    sphere(glove,darkRed,0,-.30,.035,.16,.045,.16);
    arms.push({side,shoulder,elbow,glove});
    const thigh=group(boxer,side*.25,1.11,0);
    box(thigh,black,0,-.16,0,.38,.39,.39,.12);
    box(thigh,white,0,-.31,.005,.39,.065,.40,.025);
    sphere(thigh,skin,0,-.43,0,.13,.20,.14);
    const knee=group(thigh,0,-.49,0);
    sphere(knee,skin,0,-.14,0,.13,.18,.13);
    box(knee,white,0,-.25,0,.24,.14,.25,.045);
    const shoe=group(knee,0,-.39,.075);
    box(shoe,red,0,.045,.015,.35,.25,.55,.09);
    box(shoe,sole,0,-.08,.035,.38,.085,.59,.035);
    box(shoe,white,0,-.035,.045,.38,.095,.58,.04);
    box(shoe,white,0,.05,.26,.34,.11,.16,.045);
    for(let i=0;i<3;i++)rod(shoe,white,[-.095,.16,.06+i*.05],[.095,.16,.06+i*.05],.012);
    legs.push({side,thigh,knee,shoe});
  }
  boxer.visible=false;
}
function buildArena(){
  scene.background=new THREE.Color(0x0b1020);scene.fog=new THREE.FogExp2(0x0b1020,.045);
  scene.add(new THREE.HemisphereLight(0xc4d6ff,0x442034,2.05));
  const key=new THREE.SpotLight(0xffd1a2,70,18,.55,.62,1.5);key.position.set(-2.5,6.8,5);key.target.position.set(0,1.1,0);scene.add(key,key.target);
  key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.0002;key.shadow.normalBias=.025;key.shadow.camera.near=.5;key.shadow.camera.far=18;
  const fill=new THREE.DirectionalLight(0x8bbcff,2.0);fill.position.set(4,3,4);scene.add(fill);
  const rim=new THREE.DirectionalLight(0xff405c,2.5);rim.position.set(-3,3,-3);scene.add(rim);
  const back=new THREE.PointLight(0x367cff,24,10,2);back.position.set(3,2,-3);scene.add(back);
  const floor=mat(0x192239,.75),base=mat(0x101526,.76),ropeR=mat(0xc62342,.38),ropeB=mat(0x4264aa,.4),ropeW=mat(0xe1e2e7,.5),metal=mat(0x212a3d,.43,.25);
  box(scene,base,0,-.22,0,7.1,.35,6.1,.055);
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1024;const c=canvas.getContext('2d');
  const g=c.createLinearGradient(0,0,1024,1024);g.addColorStop(0,'#344365');g.addColorStop(.48,'#1a2949');g.addColorStop(1,'#59233c');c.fillStyle=g;c.fillRect(0,0,1024,1024);
  c.strokeStyle='#99a8c955';c.lineWidth=6;c.strokeRect(35,35,954,954);c.strokeStyle='#ff65777a';c.lineWidth=12;c.strokeRect(15,15,994,994);
  c.beginPath();c.arc(512,512,214,0,Math.PI*2);c.fillStyle='#b52e43a0';c.fill();c.lineWidth=6;c.strokeStyle='#ffac8c';c.stroke();c.fillStyle='#ffd7c1bb';c.textAlign='center';c.textBaseline='middle';c.font='italic 900 166px Arial';c.fillText('R / R',512,512);
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  const ground=mesh(new THREE.PlaneGeometry(7,6),new THREE.MeshStandardMaterial({map:tex,roughness:.91}),scene,0,.002,0,false);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;
  for(const side of [-1,1]){
    const postX=side*3.05, color=side<0?ropeR:ropeB;
    box(scene,metal,postX,1.02,-2.35,.22,2.1,.22,.04);
    box(scene,color,postX,1.33,-2.35,.42,1.46,.45,.12);
    box(scene,color,postX,2.05,-2.35,.32,.18,.32,.05);
    // Rear and side ropes, open foreground keeps the boxer unobstructed.
    for(let i=0;i<3;i++){
      const y=.69+i*.57,m=i===1?ropeW:color;
      rod(scene,m,[postX,y,-2.35],[side*3.36,y,1.85],.042);
      box(scene,color,postX,y,-2.09,.21,.13,.17,.04);
    }
  }
  for(let i=0;i<3;i++){
    const y=.69+i*.57,m=i===1?ropeW:i===0?ropeB:ropeR;
    const pts=[];for(let j=0;j<=24;j++){const t=j/24;pts.push(new THREE.Vector3(-3.05+6.1*t,y-.055*Math.sin(t*Math.PI),-2.35));}
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),32,.047,8,false),m,scene);
  }
  const wall=mat(0x121a2c,.85);
  for(let i=0;i<11;i++){box(scene,wall,(i-5)*.9,2.65,-5.1,.78,4.7,.17,.04);}
  const lamp=new THREE.MeshBasicMaterial({color:0xffe2bb});
  for(let i=0;i<5;i++){
    const x=(i-2)*1.55;
    box(scene,metal,x,4.9,-3.8,.58,.22,.38,.07);
    sphere(scene,lamp,x,4.78,-3.62,.19,.07,.12,12);
  }
  // Soft decorative glows behind the ring, not expensive postprocessing.
  const glowCanvas=document.createElement('canvas');glowCanvas.width=128;glowCanvas.height=128;const gc=glowCanvas.getContext('2d');const gr=gc.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(255,255,255,.85)');gr.addColorStop(.15,'rgba(255,255,255,.32)');gr.addColorStop(1,'rgba(255,255,255,0)');gc.fillStyle=gr;gc.fillRect(0,0,128,128);
  const glowTex=new THREE.CanvasTexture(glowCanvas);
  for(let i=0;i<5;i++){const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:i%2?0x749cff:0xffbc82,transparent:true,opacity:.7,depthWrite:false,blending:THREE.AdditiveBlending}));glow.position.set((i-2)*1.55,4.78,-3.55);glow.scale.set(1.3,1.3,1);scene.add(glow);}
  buildBoxer();
}
function resize(){
  const host=$('arena'),w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);
  renderer.setSize(w,h,false);camera.aspect=w/h;
  // Fit the character in portrait and landscape without stretching.
  camera.fov=clamp(2*Math.atan(Math.max(2.5,1.48/camera.aspect)/6.4)*180/Math.PI,36,62);
  camera.updateProjectionMatrix();
}
function hit(dx,dy,power){
  if(active!=='play')return;
  const now=performance.now();chain=now-lastHit<430?Math.min(chain+1,6):0;lastHit=now;
  const direction=dx===0?(Math.random()<.5?-1:1):Math.sign(dx);
  const p=clamp(power,.65,1.6)*(reduced?.55:1);
  motion.vx+=direction*p*1.65;motion.vt-=direction*p*3.8;motion.vw+=direction*p*2.7;motion.vn+=clamp(dy,-1,1)*p*2.2;
  motion.vl+=p*rand(.7,1.6);motion.vy+=p*(dy<-.35?1.8:.7);
  if(chain>=4&&!reduced){motion.vf-=direction*p*3.3;chain=0;}
  motion.vx=clamp(motion.vx,-3.5,3.5);motion.vt=clamp(motion.vt,-6,6);motion.vw=clamp(motion.vw,-5,5);motion.vy=clamp(motion.vy,-2,2.5);motion.vf=clamp(motion.vf,-5,5);
  if(effects&&!reduced){shake=Math.min(.075,shake+.025*p);$('flash').classList.add('hit');clearTimeout(flashTimer);flashTimer=setTimeout(()=>$('flash').classList.remove('hit'),80);spawnBurst(direction,p);}
  unlockAudio();impactAudio(p);
  if(haptics&&navigator.vibrate)try{navigator.vibrate(Math.round(12+8*p));}catch(_){}
}
function spawnBurst(dir,power){
  if(bursts.length>28)return;
  const material=new THREE.MeshBasicMaterial({color:0xffc28d,transparent:true,opacity:1,depthWrite:false});
  const g=new THREE.Group();g.position.set(boxer.position.x+dir*.45,2.2,.65);scene.add(g);
  const geo=new THREE.BoxGeometry(.04,.11,.035);
  for(let i=0;i<7;i++){
    const b=new THREE.Mesh(geo,material),angle=i*2*Math.PI/7+rand(-.2,.2);
    b.rotation.z=-angle;b.userData.vx=Math.cos(angle)*rand(.75,1.7)*power;b.userData.vy=Math.sin(angle)*rand(.75,1.7)*power;g.add(b);
  }
  bursts.push({g,geo,material,life:.25});
}
function spring(k,v,stiffness,damping,dt){motion[v]+=(-stiffness*motion[k]-damping*motion[v])*dt;motion[k]+=motion[v]*dt;}
function pose(dt){
  clock+=dt;const m=motion;
  spring('x','vx',22,6,dt);spring('y','vy',38,8,dt);spring('tilt','vt',29,6,dt);spring('twist','vw',24,6,dt);spring('nod','vn',40,7,dt);spring('lean','vl',33,8,dt);spring('flop','vf',12,4,dt);
  m.x=clamp(m.x,-.75,.75);m.tilt=clamp(m.tilt,-.42,.42);m.flop=clamp(m.flop,-.82,.82);
  const idle=reduced?0:Math.sin(clock*2.2);
  boxer.position.set(m.x,Math.max(0,m.y)+Math.abs(m.flop)*.07,0);
  boxer.rotation.z=m.flop;
  hips.rotation.z=m.tilt;hips.rotation.y=m.twist;hips.rotation.x=clamp(m.lean,-.28,.32);
  hips.position.y=1.15+.018*idle-Math.abs(m.flop)*.09;
  head.rotation.z=m.tilt*.75+m.flop*.12;head.rotation.x=clamp(m.nod,-.32,.32);head.rotation.y=m.twist*.6;
  for(const {side,shoulder,elbow,glove} of arms){
    shoulder.rotation.z=side*(.37+.05*idle)-m.tilt*.6;shoulder.rotation.x=-.66+Math.abs(m.flop)*.5+m.lean*.6;shoulder.rotation.y=side*.12+m.twist*.45;
    elbow.rotation.x=-1.12+Math.abs(m.flop)*.6+m.nod*.4;elbow.rotation.z=-side*.16-m.tilt*.4;glove.rotation.z=side*.10;
  }
  for(const {side,thigh,knee,shoe} of legs){
    thigh.rotation.z=side*.18-m.tilt*.35;thigh.rotation.x=-.08+side*m.twist*.22+Math.abs(m.flop)*.4;
    knee.rotation.x=.14+Math.abs(m.flop)*.38;shoe.rotation.x=-.06;
  }
  for(let i=bursts.length-1;i>=0;i--){const b=bursts[i];b.life-=dt;if(b.life<=0){scene.remove(b.g);b.geo.dispose();b.material.dispose();bursts.splice(i,1);continue;}b.material.opacity=b.life/.25;for(const p of b.g.children){p.position.x+=p.userData.vx*dt;p.position.y+=p.userData.vy*dt;}}
}
function frame(t){
  frameId=requestAnimationFrame(frame);
  if(document.hidden){lastFrame=0;return;}
  if(lastFrame&&t-lastFrame<14)return;
  const dt=Math.min(.033,lastFrame?(t-lastFrame)/1000:.016);lastFrame=t;
  if(active==='play')pose(dt);
  shake*=Math.exp(-dt*15);
  camera.position.set((Math.random()-.5)*shake,2.65+(Math.random()-.5)*shake,6.4);
  camera.lookAt(0,1.65,0);try{renderer.render(scene,camera);}catch(err){failure(err);if(active!=='intro')show('intro');}
}
function touchesBoxer(x,y){
  if(!boxer||!boxer.visible)return false;
  const r=renderer.domElement.getBoundingClientRect(),p=new THREE.Vector2((x-r.left)/r.width*2-1,-(y-r.top)/r.height*2+1),ray=new THREE.Raycaster();ray.setFromCamera(p,camera);
  return ray.intersectObject(boxer,true).some(o=>o.object.isMesh);
}
gesture.addEventListener('pointerdown',e=>{
  if(active!=='play'||drag||!touchesBoxer(e.clientX,e.clientY))return;
  e.preventDefault();unlockAudio();gesture.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,time:performance.now(),moved:false,lastMove:0};
});
gesture.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dx=e.clientX-drag.lastX,dy=e.clientY-drag.lastY,now=performance.now();
  if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>14)drag.moved=true;
  if(drag.moved&&now-drag.lastMove>100&&Math.hypot(dx,dy)>12){hit(clamp(dx/45,-1,1),clamp(dy/45,-1,1),clamp(Math.hypot(dx,dy)/42,.65,1.2));drag.lastMove=now;drag.lastX=e.clientX;drag.lastY=e.clientY;}
});
gesture.addEventListener('pointerup',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y,d=Math.hypot(dx,dy);
  if(!drag.moved||performance.now()-drag.lastMove>110)hit(d>12?clamp(dx/50,-1,1):0,d>12?clamp(dy/50,-1,1):0,clamp(.7+d/100,.7,1.6));
  drag=null;
});
gesture.addEventListener('pointercancel',()=>drag=null);
gesture.addEventListener('lostpointercapture',()=>drag=null);
gesture.addEventListener('keydown',e=>{if(e.code==='Space'||e.key==='Enter'){e.preventDefault();hit(0,0,.8);}});
document.addEventListener('visibilitychange',()=>{drag=null;lastFrame=0;});
function failure(err){console.warn('RageReset 3D unavailable',err);ready=false;$('arena').classList.remove('is-ready');enter.disabled=true;$('load').textContent='3D is unavailable on this connection or device.';$('legacy').hidden=false;if(frameId)cancelAnimationFrame(frameId);}
async function init(){
  const slow=setTimeout(()=>{$('legacy').hidden=false;$('load').textContent='Still loading 3D…';},6000);
  try{
    THREE=await import('https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js');
    renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
    renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();failure(new Error('WebGL context lost'));if(active!=='intro')show('intro');});
    $('arena').appendChild(renderer.domElement);scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(42,1,.1,40);
    buildArena();resize();
    camera.position.set(0,2.65,6.4);camera.lookAt(0,1.65,0);renderer.render(scene,camera);
    $('arena').classList.add('is-ready');new ResizeObserver(resize).observe($('arena'));
    ready=true;enter.disabled=false;$('load').textContent='3D arena ready · Private session';$('legacy').hidden=true;frameId=requestAnimationFrame(frame);
  }catch(err){failure(err);}finally{clearTimeout(slow);}
}
init();
})();
