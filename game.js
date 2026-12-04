'use strict';
(() => {
  const $ = id => document.getElementById(id), canvas = $('arena'), ctx = canvas.getContext('2d');
  const W = 420, H = 640, floor = 520, TAU = Math.PI*2;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let sound = true, effects = !reduced, mode = 'intro', label = 'DUMMY', audio, shake = 0, energy = 0, tilt = 0, fall = 0, fallSide = 1, lastHit = -1000, phase = 0, breathStart = 0;
  let viewport = {scale:1,x:0,y:0,w:420,h:640}, particles = [], pointer = new Map(), points = {}, last = performance.now(), accumulator = 0;
  const rest = {head:[210,242],chest:[210,328],hip:[210,405],ls:[169,326],rs:[251,326],le:[151,369],re:[269,369],lh:[160,409],rh:[260,409],lk:[185,459],rk:[235,459],lf:[177,508],rf:[243,508]};
  const edges = [['head','chest',.95],['chest','hip',.98],['ls','rs',1],['ls','chest',.9],['rs','chest',.9],['ls','hip',.85],['rs','hip',.85],['ls','le',.95],['rs','re',.95],['le','lh',.95],['re','rh',.95],['hip','lk',.95],['hip','rk',.95],['lk','lf',.95],['rk','rf',.95],['lk','rk',.32]] .map(([a,b,k])=>({a,b,k,len:Math.hypot(rest[a][0]-rest[b][0],rest[a][1]-rest[b][1])}));
  const clamp = (x,a,b)=>Math.max(a,Math.min(b,x));
  const rand = (a,b)=>a+Math.random()*(b-a);
  const mix = (a,b,t)=>a+(b-a)*t;
  function resetPhysics(){points=Object.fromEntries(Object.entries(rest).map(([k,[x,y]])=>[k,{x,y,px:x,py:y}]));energy=tilt=fall=shake=0;particles=[];lastHit=-1000;pointer.clear();}
  resetPhysics();
  function resize(){const r=canvas.getBoundingClientRect(), dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.max(1,Math.round(r.width*dpr));canvas.height=Math.max(1,Math.round(r.height*dpr));const scale=Math.min(r.width/W,r.height/H);viewport={w:r.width,h:r.height,scale,x:(r.width-W*scale)/2,y:(r.height-H*scale)/2,dpr};}
  new ResizeObserver(resize).observe(canvas); resize();
  function pose(k){const [x,y]=rest[k]; const breath=effects?Math.sin(phase*2.3)*1.8:0; const angle=tilt+fall*fallSide*1.12, ox=x-210,oy=y-405; return [210+ox*Math.cos(angle)-oy*Math.sin(angle)+fall*fallSide*45,405+ox*Math.sin(angle)+oy*Math.cos(angle)+fall*72+(k.endsWith('f')?0:breath)];}
  function physics(dt, now){phase+=dt;const still=now-lastHit>650;energy*=Math.pow(still?.91:.975,dt*60);const wantFall=energy>4.6?1:0;fall=mix(fall,wantFall,dt*(wantFall?3.5:1.8));tilt*=Math.pow(.93,dt*60);shake*=Math.pow(.83,dt*60);
    for(const [k,p] of Object.entries(points)){const [tx,ty]=pose(k), foot=k==='lf'||k==='rf';let stiffness=foot?.048:.022;stiffness*=1-fall*.36;const vx=(p.x-p.px)*.91,vy=(p.y-p.py)*.91;p.px=p.x;p.py=p.y;p.x+=vx+(tx-p.x)*stiffness;p.y+=vy+(ty-p.y)*stiffness+.13;}
    for(let i=0;i<6;i++){for(const {a,b,k,len} of edges){const p=points[a],q=points[b],dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy)||1, delta=(d-len)/d*.5*k;p.x+=dx*delta;p.y+=dy*delta;q.x-=dx*delta;q.y-=dy*delta;}
      for(const [k,p] of Object.entries(points)){const r=k==='head'?50:k.endsWith('f')?9:12;p.x=clamp(p.x,54+r,366-r);p.y=clamp(p.y,115+r,floor-r);}}
    for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=130*dt;p.life-=dt;}particles=particles.filter(p=>p.life>0);}
  function round(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);}
  function fillRound(x,y,w,h,r,fill,stroke){round(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}}
  function path(vertices,fill,stroke,width=1){ctx.beginPath();vertices.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}}
  function ellipse(x,y,rx,ry,fill){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);ctx.fillStyle=fill;ctx.fill();}
  function line(a,b,color,width){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();}
  function grad(x,y,x2,y2,stops){const g=ctx.createLinearGradient(x,y,x2,y2);stops.forEach(([i,c])=>g.addColorStop(i,c));return g;}
  function arena(){const g=grad(0,0,0,H,[[0,'#151823'],[.5,'#252b3b'],[1,'#171c2a']]);ctx.fillStyle=g;ctx.fillRect(-W,-H,W*3,H*3);
    // Seating silhouettes, wall panels, overhead spotlights.
    for(let i=0;i<9;i++){const x=i*54-12;fillRound(x,72,44,183,6,'#202534');ctx.fillStyle='#2c3140';ctx.fillRect(x+3,73,1,175);}
    for(let i=0;i<3;i++){const x=95+i*115;ctx.save();ctx.globalAlpha=.18;const beam=grad(x,30,x,430,[[0,'#ffe4a4'],[1,'#ffe4a400']]);path([[x-12,35],[x+12,35],[x+117,445],[x-117,445]],beam);ctx.restore();fillRound(x-15,25,30,9,4,'#414754');fillRound(x-10,31,20,4,2,'#ffe4af');}
    ctx.fillStyle='#151925';ctx.font='800 26px system-ui';ctx.textAlign='center';ctx.letterSpacing='4px';ctx.fillText('RAGE / RESET',210,118);ctx.letterSpacing='0px';
    // Ring mat, perspective geometry and apron.
    path([[61,329],[359,329],[418,570],[2,570]],grad(0,329,0,570,[[0,'#444d66'],[.5,'#354059'],[1,'#29364c']]),'#65718b',2);
    path([[2,570],[418,570],[418,595],[2,595]],'#202738','#495266',1);
    path([[7,575],[413,575]],null,'#ffb45c',2);
    ctx.save();ctx.globalAlpha=.15;path([[88,354],[332,354],[391,546],[29,546]],null,'#9ba6bc',2);ellipse(210,461,94,36,'#131c2a');ctx.restore();
    // Back posts and tensioned ropes.
    for(const x of [62,358]){fillRound(x-6,164,12,183,4,'#111622');fillRound(x-9,163,18,24,5,'#d9a05e');}
    for(const [i,y] of [185,230,275].entries()){const rope=i===1?'#e2e3e6':'#ce8056';ctx.strokeStyle='#121722';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(62,y);ctx.quadraticCurveTo(210,y+6,358,y);ctx.stroke();ctx.strokeStyle=rope;ctx.lineWidth=3.5;ctx.stroke();for(const s of [-1,1]){let x=s<0?62:358,ex=s<0?-9:429;path([[x,y],[ex,y+114]],null,'#151a25',6);path([[x,y],[ex,y+114]],null,rope,3);}}
    // Edge lines provide depth without obstructing the character.
    ctx.strokeStyle='#9da9be33';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(20,552);ctx.lineTo(400,552);ctx.stroke();
  }
  function limb(a,b,c,color,highlight,w){line(a,b,'#19202c',w+4);line(b,c,'#19202c',w+4);line(a,b,color,w);line(b,c,color,w);line({x:a.x-2,y:a.y},{x:b.x-2,y:b.y},highlight,w*.28);}
  function drawCharacter(){const p=points, head=p.head, chest=p.chest, hip=p.hip;
    const shadowX=clamp((hip.x+head.x)/2,80,340);ellipse(shadowX,519,62+fall*22,13,'#11182775');ellipse(shadowX,519,39,7,'#1118278c');
    limb(hip,p.lk,p.lf,'#343d52','#59647c',25);limb(hip,p.rk,p.rf,'#343d52','#59647c',25);
    for(const [k,s] of [['lf',-1],['rf',1]]){let f=p[k];ctx.save();ctx.translate(f.x,f.y);ctx.rotate(clamp((f.x-p[k==='lf'?'lk':'rk'].x)*.02,-.6,.6));fillRound(-20+(s===-1?-2:2),-12,41,22,9,'#101621','#596478');fillRound(-18+(s===-1?-2:2),3,37,6,3,'#a6a9ad');fillRound(-8,-9,16,5,3,'#414b60');ctx.restore();}
    // Soft padded arms, joint continuity and mitts.
    limb(p.ls,p.le,p.lh,'#bb7650','#e7a16a',23);limb(p.rs,p.re,p.rh,'#bb7650','#e7a16a',23);
    const bodyAngle=Math.atan2(hip.x-chest.x,hip.y-chest.y);ctx.save();ctx.translate(chest.x,chest.y);ctx.rotate(-bodyAngle);const length=Math.hypot(hip.x-chest.x,hip.y-chest.y);
    const bodyG=grad(-47,0,47,0,[[0,'#a84c35'],[.35,'#e68b53'],[.72,'#d97845'],[1,'#9b422d']]);
    ctx.beginPath();ctx.moveTo(-39,-16);ctx.quadraticCurveTo(0,-28,39,-16);ctx.quadraticCurveTo(53,8,42,length-3);ctx.quadraticCurveTo(0,length+19,-42,length-3);ctx.quadraticCurveTo(-53,8,-39,-16);ctx.closePath();ctx.fillStyle=bodyG;ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#713e35';ctx.stroke();
    ctx.beginPath();ctx.moveTo(-27,-13);ctx.quadraticCurveTo(0,1,27,-13);ctx.strokeStyle='#f4b278';ctx.lineWidth=3;ctx.stroke();
    fillRound(-31,length-8,62,12,5,'#303b50');ctx.fillStyle='#f8d6b3';ctx.font='900 15px system-ui';ctx.textAlign='center';ctx.fillText('R / R',0,35);ctx.restore();
    for(const k of ['lh','rh']){const a=p[k];const g=ctx.createRadialGradient(a.x-5,a.y-8,2,a.x,a.y,20);g.addColorStop(0,'#ffd29a');g.addColorStop(1,'#a75c3d');ellipse(a.x,a.y,14,17,g);ellipse(a.x-5,a.y-7,4,5,'#ffdeb16b');}
    line(chest,head,'#c58b63',25);
    // Nameplate is the head, not an image of a person.
    const headAngle=clamp(Math.atan2(chest.x-head.x,chest.y-head.y)*-.8,-1.4,1.4);ctx.save();ctx.translate(head.x,head.y);ctx.rotate(headAngle);const stretch=effects?clamp(Math.hypot(head.x-head.px,head.y-head.py)*.006,0,.075):0;ctx.scale(1+stretch,1-stretch*.7);
    const hg=ctx.createRadialGradient(-22,-30,5,8,9,83);hg.addColorStop(0,'#ffdfac');hg.addColorStop(.52,'#eab783');hg.addColorStop(1,'#ae6846');
    round(-66,-60,132,120,48);ctx.fillStyle=hg;ctx.fill();ctx.strokeStyle='#754f43';ctx.lineWidth=3;ctx.stroke();
    round(-55,-49,110,98,38);ctx.strokeStyle='#ffdfb55e';ctx.lineWidth=2;ctx.stroke();
    fillRound(-52,-32,104,64,20,'#292936','#fff0c550');
    let words=label.trim(), size=23;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`850 ${size}px system-ui`;while(ctx.measureText(words).width>90&&size>12){size--;ctx.font=`850 ${size}px system-ui`;}
    let lines=[words];if(ctx.measureText(words).width>90){let arr=Array.from(words);lines=[arr.slice(0,Math.ceil(arr.length/2)).join(''),arr.slice(Math.ceil(arr.length/2)).join('')];while(lines.some(s=>ctx.measureText(s).width>90)&&size>8){size--;ctx.font=`850 ${size}px system-ui`;}}
    ctx.fillStyle='#fff4e2';lines.forEach((s,i)=>ctx.fillText(s,0,(i-(lines.length-1)/2)*(size+3),91));
    ctx.textBaseline='alphabetic';ctx.restore();
  }
  function render(){const {w,h,dpr,scale,x,y}=viewport;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#171b28';ctx.fillRect(0,0,w,h);ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);if(effects&&shake>0.1)ctx.translate(rand(-shake,shake),rand(-shake,shake));arena();drawCharacter();for(const p of particles){ctx.save();ctx.globalAlpha=clamp(p.life/p.max,0,1);if(p.ring){ctx.strokeStyle='#ffcf90';ctx.lineWidth=2;ctx.beginPath();ctx.arc(p.x,p.y,7+(1-p.life/p.max)*29,0,TAU);ctx.stroke();}else{ctx.strokeStyle=p.color;ctx.lineWidth=3;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-p.vx*.04,p.y-p.vy*.04);ctx.stroke();}ctx.restore();}ctx.restore();}
  function loop(now){let delta=Math.min((now-last)/1000,.05);last=now;accumulator+=delta;while(accumulator>=1/60){physics(1/60,now);accumulator-=1/60;}if(mode==='cooldown'){const t=((now-breathStart)/1000)%10, inhaling=t<4;const p=inhaling?t/4:(10-t)/6;const smooth=(1-Math.cos(Math.PI*p))/2;$('orb').style.transform=`scale(${reduced?1:.75+smooth*.5})`;$('breath-label').textContent=inhaling?'Breathe in':'Breathe out';}render();requestAnimationFrame(loop);}
  requestAnimationFrame(loop);
  function unlockAudio(){try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;audio=audio||new Audio();if(audio.state==='suspended')audio.resume().catch(()=>{});}catch{}}
  function thump(strength){if(!sound||!audio||audio.state!=='running')return;try{const t=audio.currentTime,osc=audio.createOscillator(),gain=audio.createGain();osc.type='sine';osc.frequency.setValueAtTime(rand(115,170),t);osc.frequency.exponentialRampToValueAtTime(42,t+.12);gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.12*strength,t+.008);gain.gain.exponentialRampToValueAtTime(.0001,t+.17);osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+.18);const n=audio.createBuffer(1,Math.round(audio.sampleRate*.055),audio.sampleRate),arr=n.getChannelData(0);for(let i=0;i<arr.length;i++)arr[i]=(Math.random()*2-1)*Math.pow(1-i/arr.length,2);const src=audio.createBufferSource(),ng=audio.createGain(),filter=audio.createBiquadFilter();src.buffer=n;filter.type='lowpass';filter.frequency.value=1100;ng.gain.value=.065*strength;src.connect(filter).connect(ng).connect(audio.destination);src.start(t);}catch{}}
  function local(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left-viewport.x)/viewport.scale,y:(e.clientY-r.top-viewport.y)/viewport.scale};}
  function nearest(x,y){let best=null,dist=Infinity;for(const [k,p] of Object.entries(points)){const d=Math.hypot(p.x-x,p.y-y)/(k==='head'?1.5:1);if(d<dist){dist=d;best=k;}}return dist<58?best:null;}
  function impact(x,y,dx,dy,power=1,force=false){if(mode!=='game')return;const k=nearest(x,y);if(!k&&!force)return;const p=points[k||'chest'];const now=performance.now();power=clamp(power,.55,1.45);const norm=Math.hypot(dx,dy)||1;dx/=norm;dy/=norm;const strength=(effects?10:5)*power;for(const q of Object.values(points)){const distance=Math.hypot(q.x-p.x,q.y-p.y),weight=Math.exp(-distance/110);q.px-=dx*strength*weight;q.py-=dy*strength*weight;}tilt=clamp(tilt+dx*.075*power,-.45,.45);energy=clamp(energy+power*.92,0,7);fallSide=dx>=0?1:-1;lastHit=now;shake=effects?Math.min(3.3,1.5+power):0;if(effects){particles.push({x,y,vx:0,vy:0,life:.24,max:.24,ring:true});for(let i=0;i<8;i++){const a=rand(0,TAU),v=rand(50,160);particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:.3,max:.3,color:i%2?'#ffbd70':'#fff2ca'});}if(particles.length>100)particles.splice(0,particles.length-100);try{navigator.vibrate?.(12);}catch{}}thump(power);}
  canvas.addEventListener('pointerdown',e=>{if(mode!=='game')return;e.preventDefault();unlockAudio();const p=local(e),k=nearest(p.x,p.y);pointer.set(e.pointerId,{...p,t:performance.now(),active:!!k});try{canvas.setPointerCapture(e.pointerId);}catch{}if(k){const sign=p.x<points.chest.x?1:-1;impact(p.x,p.y,sign,.18+rand(-.28,.28),.86);}});
  canvas.addEventListener('pointermove',e=>{const prev=pointer.get(e.pointerId);if(!prev||!prev.active||mode!=='game')return;const p=local(e),dx=p.x-prev.x,dy=p.y-prev.y,dist=Math.hypot(dx,dy),now=performance.now();if(dist>24&&now-prev.t>65){impact(prev.x,prev.y,dx,dy,clamp(dist/50,.7,1.35),true);pointer.set(e.pointerId,{...p,t:now,active:true});}});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>pointer.delete(e.pointerId));
  canvas.addEventListener('keydown',e=>{if(mode==='game'&&(e.code==='Space'||e.key==='Enter')){e.preventDefault();if(e.repeat)return;unlockAudio();impact(points.chest.x,points.chest.y,Math.random()<.5?-1:1,-.15,1,true);}});
  function show(next){mode=next;$('intro').hidden=next!=='intro';$('cooldown').hidden=next!=='cooldown';$('tools').hidden=next==='intro';$('game-top').hidden=next!=='game';$('game-bottom').hidden=next!=='game';pointer.clear();if(next==='game')canvas.focus({preventScroll:true});if(next==='intro'){$('target').value='';label='DUMMY';resetPhysics();}if(next==='cooldown'){breathStart=performance.now();$('resume').focus();}}
  function start(value){const name=value.trim().replace(/\s+/g,' ').slice(0,32);if(!name)return;label=name;$('session-label').textContent=name;resetPhysics();unlockAudio();show('game');$('status').textContent='The ring is ready. Tap or swipe the practice dummy.';}
  $('entry').addEventListener('submit',e=>{e.preventDefault();start($('target').value);});$('anonymous').addEventListener('click',()=>start('DUMMY'));$('change').addEventListener('click',()=>show('intro'));$('brand').addEventListener('click',e=>{e.preventDefault();show('intro');});$('reset').addEventListener('click',()=>show('cooldown'));$('resume').addEventListener('click',()=>show('game'));$('finish').addEventListener('click',()=>show('intro'));
  $('sound').addEventListener('click',()=>{sound=!sound;$('sound').setAttribute('aria-pressed',String(sound));$('sound').setAttribute('aria-label',sound?'Sound on':'Sound off');if(sound)unlockAudio();});$('motion').addEventListener('click',()=>{effects=!effects;$('motion').setAttribute('aria-pressed',String(effects));$('motion').setAttribute('aria-label',effects?'Impact effects on':'Impact effects off');if(!effects){particles=[];shake=0;}});$('motion').setAttribute('aria-pressed',String(effects));$('motion').setAttribute('aria-label',effects?'Impact effects on':'Impact effects off');
  document.addEventListener('visibilitychange',()=>{pointer.clear();if(document.hidden)accumulator=0;});
})();
