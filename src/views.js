import { createFrontHall } from './front-hall.js';
import { createKitchen } from './kitchen.js';

const photos = (folder, name) => `assets/${folder}/${name}.png`;

const views = {
  entrance: {
    photo:photos('bakery','前厅入口主视图'), name:'前厅 · 店门口', title:'La Boulangerie',
    edges:['display'], forward:'display', eye:[0.43,0.51],
    foreground:'polygon(0 0, 27% 0, 27.6% 100%, 0 100%, 0 0, 69.5% 0, 100% 0, 100% 100%, 69% 100%, 69.5% 0)',
    links:[['display','走近面包柜',0.43,0.64,0.31,0.36]],
  },
  display: {
    photo:photos('bakery','面包展示柜近景'), name:'前厅 · 面包柜', title:'La Vitrine',
    edges:['entrance','passage'], forward:'passage', back:'entrance', eye:[0.63,0.43],
    links:[['passage','通往后厨',0.80,0.13,0.20,0.16]],
  },
  passage: {
    photo:photos('bakery','前厅通往后厨视角'), name:'前厅 · 后厨拱门', title:'L’Atelier',
    edges:['display','kitchen'], forward:'kitchen', back:'display', eye:[0.494,0.57],
    foreground:'polygon(0 0, 50% 0, 50% 3.2%, 43% 4.3%, 37% 10%, 34% 18%, 33.5% 27%, 34.5% 100%, 0 100%, 0 0, 50% 0, 100% 0, 100% 100%, 66% 100%, 66% 29%, 65% 20%, 62% 12%, 57% 6.5%, 50% 3.2%)',
    links:[['kitchen','走进后厨',0.50,0.68,0.30,0.56]],
  },
  kitchen: {
    photo:photos('kitchen','后厨整体主视图'), name:'后厨 · 工作间', title:'L’Atelier',
    edges:['passage','oven'], back:'passage',
  },
  ingredients: {
    photo:photos('kitchen','材料架近景'), name:'后厨 · 材料架', title:'Le Garde-manger',
    edges:['kitchen'],
  },
  bench: {
    photo:photos('kitchen','操作台第一视角'), name:'后厨 · 操作台', title:'Le Plan de travail',
    edges:['kitchen'],
  },
  oven: {
    photo:photos('kitchen','烤箱近景'), name:'后厨 · 烤箱', title:'Le Four',
    edges:['kitchen'], back:'kitchen', eye:[0.601,0.50],
  },
};

for(const [id,view] of Object.entries(views)) view.id=id;

export const breadSpots = [
  ['croissant',0.276,0.499,0.345,0.137],
  ['sourdough',0.733,0.499,0.465,0.14],
  ['baguette',0.657,0.820,0.298,0.222],
  ['donut',0.889,0.818,0.222,0.204],
];

export const shelfSpots = {
  flour:[0.267,0.279,0.333,0.25], sugar:[0.541,0.291,0.106,0.247],
  salt:[0.657,0.293,0.105,0.247], yeast:[0.758,0.299,0.089,0.24],
  egg:[0.334,0.717,0.204,0.24], icing:[0.553,0.677,0.122,0.268],
  butter:[0.728,0.719,0.19,0.16], milk:[0.213,0.709,0.04,0.16],
  water:[0.143,0.732,0.103,0.20],
};
const movement = {KeyW:'forward',ArrowUp:'forward',KeyS:'back',ArrowDown:'back',
  KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right'};
const frontViews = new Set(['entrance','display','passage']);

function pathBetween(first, last) {
  const queue=[[first]], seen=new Set([first]);
  for(const path of queue) {
    const view=views[path.at(-1)];
    if(view.id===last) return path.slice(1);
    for(const next of view.edges) {
      if(seen.has(next)) continue;
      seen.add(next);
      queue.push([...path,next]);
    }
  }
  return [];
}

function makeShot(view, source) {
  const frame=document.createElement('div');
  frame.className='photo-frame';
  const photo=source.cloneNode();
  photo.className='room-photo';
  frame.append(photo);
  if(view.foreground) {
    const layer=document.createElement('div');
    layer.className='photo-foreground';
    layer.style.clipPath=view.foreground;
    layer.append(source.cloneNode());
    frame.append(layer);
  }
  const objects=document.createElement('div');
  objects.className='shot-objects';
  frame.append(objects);
  return { frame, objects, photo, view };
}

export function createViewfinder(viewport, { enter, direction, interact, error, canLeaveStation, readyForBench }) {
  const stage=viewport.querySelector('#photo-stage');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const sources=new Map();
  let current=null, requested='entrance', running=false, gesture=null, hover=null, pan=[0,0];
  let locked=false, held=null, hall=null, kitchen=null;
  const lockButton=document.querySelector('#look');
  const isControl=(target)=>target.closest('.scene-top, .scene-tools, .side, #scene-next');
  const setSurround=(image)=>viewport.style.setProperty('--scene-image',`url(${JSON.stringify(image.src)})`);
  const isCovered=()=>Boolean(document.querySelector('dialog[open]'));
  const loadPhoto=(path)=>{
    if(!sources.has(path)) {
      const img=new Image();
      img.alt='';
      img.decoding='async';
      img.draggable=false;
      img.src=path;
      const ready=img.decode().then(()=>img);
      ready.catch(()=>{sources.delete(path);});
      sources.set(path,ready);
    }
    return sources.get(path);
  };

  const setFraming=(shot,offset=pan)=>{
    const [zoom,x,y]=shot.view.framing??[1,0,0];
    const breathing=1+2.15*Math.max(Math.abs(offset[0]),Math.abs(offset[1]));
    shot.frame.style.transform=`translate(${(x+offset[0])*100}%, ${(y+offset[1])*100}%) scale(${zoom*breathing})`;
    const foreground=shot.frame.querySelector('.photo-foreground');
    if(foreground) foreground.style.transform=`translate(${offset[0]*30}%, ${offset[1]*23}%) scale(${1+Math.hypot(...offset)*0.17})`;
  };

  const inFront=()=>Boolean(hall && current?.frame===hall.frame);
  const inKitchen=()=>Boolean(kitchen && current?.frame===kitchen.frame);
  const walker=()=>inFront()?hall:inKitchen()?kitchen:null;
  const walking=()=>Boolean(walker());

  function removeShot(shot) {
    if(!shot) return;
    if(shot.frame===hall?.frame) hall.hide();
    else if(shot.frame===kitchen?.frame) kitchen.hide();
    else shot.frame.remove();
  }

  async function fadeTo(incoming, previous) {
    if(!previous) return;
    previous.frame.inert=true;
    incoming.inert=true;
    const fade=incoming.animate([{opacity:0},{opacity:1}],{duration:reduced.matches?0:240,easing:'ease-out'});
    await fade.finished;
    removeShot(previous);
    incoming.inert=false;
  }

  function setOvenFrame(photos,stage,opacity,zoom) {
    if(current?.view.id!=='oven') return;
    if(!current.ovenLayers) {
      current.ovenLayers=photos.map((source)=>{
        const layer=document.createElement('div');
        layer.className='oven-baking-photo';
        const photo=source.cloneNode();
        photo.className='room-photo';
        const focus=document.createElement('div');
        focus.className='oven-bread-focus';
        focus.append(photo.cloneNode());
        layer.append(photo,focus);
        current.objects.before(layer);
        return layer;
      });
    }
    const {frame,photo,ovenLayers}=current;
    if(current.ovenStage!==stage) {
      current.ovenStage=stage;
      photo.hidden=stage>0;
      for(const [index,layer] of ovenLayers.entries()) {
        layer.hidden=index<stage-1||index>stage;
      }
      if(stage>0) ovenLayers[stage-1].style.opacity='1';
    }
    ovenLayers[stage].style.opacity=reduced.matches?Number(opacity>=.5):opacity;
    frame.style.setProperty('--bread-zoom',reduced.matches?1.002:zoom);
  }

  async function transition(view) {
    const image=await loadPhoto(view.photo);
    const previous=current;
    const fromKitchen=inKitchen();
    const shot=makeShot(view,image);
    const origin=previous?.view.id;
    pan=[0,0];
    setFraming(shot);
    stage.append(shot.frame);
    shot.frame.inert=true;
    if(fromKitchen) {
      kitchen.stop();
      await fadeTo(shot.frame,previous);
    } else if(previous) {
      previous.frame.inert=true;
      viewport.classList.add('in-transit');
      const backward = previous.view.back===view.id || view.forward===origin;
      const side = view.id==='ingredients'?-1:view.id==='oven'?1:0;
      const settle=shot.frame.style.transform;
      const old=previous.frame.style.transform;
      const [anchorX,anchorY]=previous.view.eye;
      previous.frame.style.transformOrigin=`${anchorX*100}% ${anchorY*100}%`;
      shot.frame.style.transformOrigin='50% 50%';
      const duration=reduced.matches?70:origin==='entrance'&&view.id==='display'?930:685;
      const easing='cubic-bezier(.30,.05,.20,1)';
      const outgoing=previous.frame.animate([
        {transform:old,opacity:1,filter:'blur(0px)',offset:0},
        {transform:`${old} translate(${side*-1.6}%, 0) scale(${backward?0.99:1.08})`,opacity:1,filter:'blur(.35px)',offset:.40},
        {transform:`${old} translate(${side*-4.5}%, 0) scale(${backward?0.995:1.24})`,opacity:0,filter:'blur(2px)',offset:1},
      ],{duration,easing,fill:'forwards'});
      const incoming=shot.frame.animate([
        {transform:`${settle} translate(${side*4.5}%, ${backward?-1:1.7}%) scale(${backward?1.13:1.065})`,opacity:0,filter:'blur(1.5px)',offset:0},
        {transform:`${settle} translate(${side*2.0}%, 0) scale(1.03)`,opacity:.42,filter:'blur(.55px)',offset:.42},
        {transform:settle,opacity:1,filter:'blur(0px)',offset:1},
      ],{duration,easing,fill:'forwards'});
      await incoming.finished;
      outgoing.cancel();
      previous.frame.remove();
      incoming.cancel();
      viewport.classList.remove('in-transit');
    }
    current=shot;
    setSurround(image);
    current.frame.inert=false;
    hover=null;
    enter(view.id);
  }

  async function showFront(id) {
    const images = await Promise.all(['entrance','display','passage'].map((name)=>loadPhoto(views[name].photo)));
    if (!hall) {
      hall = createFrontHall(stage,(zone)=>{
        current.view = views[zone];
        hover = null;
        enter(zone);
      },setSurround);
      hall.prepare(...images);
    }
    const previous = current;
    removeShot(previous);
    const zone = hall.show(id==='passage');
    hall.frame.inert = false;
    current = {frame:hall.frame, objects:hall.objects, view:views[zone]};
    hover = null;
    enter(zone);
  }

  async function showKitchen() {
    if(!kitchen) {
      const images=await Promise.all(['kitchen','ingredients','bench'].map(async(id)=>[id,await loadPhoto(views[id].photo)]));
      kitchen=createKitchen(stage,images,{
        onStation(zone) {
          current={frame:kitchen.frame, objects:kitchen.objects, view:views[zone]};
          hover=null;
          enter(zone);
        },
        canLeaveStation,
        onPhoto:setSurround,
        readyForBench,
      });
    }
    const previous=current;
    const zone=kitchen.show(inFront());
    await fadeTo(kitchen.frame,previous);
    current={frame:kitchen.frame, objects:kitchen.objects, view:views[zone]};
    hover = null;
    enter(zone);
  }

  async function travel() {
    if(running) return;
    running=true;
    try {
      if(!current) await showFront('entrance');
      while(requested!==current.view.id) {
        const path=pathBetween(inKitchen()?'kitchen':current.view.id,requested);
        if(!path.length) break;
        if(frontViews.has(path[0])) {
          await showFront(requested==='entrance'?'entrance':'passage');
          requested = current.view.id;
        } else if(path[0]==='kitchen') {
          await showKitchen();
          if(requested==='kitchen') requested=current.view.id;
        } else await transition(views[path[0]]);
      }
    } catch {
      requested=current?.view.id??'entrance';
      error();
    } finally {
      running=false;
      if(held && !isCovered()) {
        const key=held;
        held=null;
        move(key);
      }
    }
  }

  function go(id) {
    if(!views[id] || running || (inFront() && id!=='entrance')) return;
    if(inKitchen() && ['bench','ingredients','kitchen'].includes(id)) return;
    requested=id;
    return travel();
  }

  function move(key) {
    if(!current||isCovered()||running||walking()) return;
    const choose=direction(current.view.id,key);
    const to=choose===null?null:choose??current.view[key];
    if(to) go(to);
    else if(key==='left'||key==='right') turn(key==='left'?0.017:-0.017,0);
  }

  function turn(dx,dy) {
    if(!current||running||isCovered()) return;
    if(walking()) {
      walker().look(dx,dy);
      return;
    }
    const limit=(n)=>Math.min(0.042,Math.max(-0.042,n));
    pan=[limit(pan[0]+dx),limit(pan[1]+dy)];
    setFraming(current);
  }

  viewport.addEventListener('pointerdown',(event)=>{
    if(event.button!==0||isControl(event.target)||running) return;
    if(locked) { interact(spotAtCenter()); return; }
    gesture={x:event.clientX,y:event.clientY,total:0};
  });
  viewport.addEventListener('pointermove',(event)=>{
    if(locked||running) return;
    hover=event.target.closest('[data-target]');
    if(!gesture) return;
    const dx=event.clientX-gesture.x, dy=event.clientY-gesture.y;
    gesture.total+=Math.hypot(dx,dy);
    if(gesture.total>5) {
      if(walking()) turn(dx,dy);
      else turn(dx/stage.clientWidth*.56,dy/stage.clientHeight*.43);
    }
    gesture.x=event.clientX; gesture.y=event.clientY;
  });
  const endGesture=()=>{gesture=null;};
  let draggedUntil=0;
  window.addEventListener('pointerup',()=>{
    if(gesture?.total>5) draggedUntil=performance.now()+125;
    endGesture();
  });
  viewport.addEventListener('pointerleave',()=>{hover=null; endGesture();});
  viewport.addEventListener('pointercancel',endGesture);
  viewport.addEventListener('click',(event)=>{
    if(isControl(event.target)) return;
    if(running||locked||performance.now()<draggedUntil) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  },true);

  function spotAtCenter() {
    const rect=stage.getBoundingClientRect();
    return document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2)?.closest('[data-target]');
  }

  document.addEventListener('keydown',(event)=>{
    if(isCovered()||event.ctrlKey||event.metaKey||event.altKey) return;
    const step=movement[event.code];
    if(step) {
      event.preventDefault();
      if(walking()) {
        if(!running) walker().press(event.code,step);
      }
      else if(running&&event.repeat) held=step;
      else if(!running) move(step);
    }
    if(event.code==='KeyE'&&!event.repeat) {
      event.preventDefault();
      interact(locked?spotAtCenter():hover??spotAtCenter());
    }
  });
  document.addEventListener('keyup',(event)=>{
    hall?.release(event.code);
    kitchen?.release(event.code);
    if(movement[event.code]===held) held=null;
  });
  document.addEventListener('mousemove',(event)=>{
    if(!locked) return;
    if(walking()) turn(event.movementX,event.movementY);
    else turn(-event.movementX/stage.clientWidth*.62,-event.movementY/stage.clientHeight*.62);
  });
  document.addEventListener('pointerlockchange',()=>{
    locked=document.pointerLockElement===viewport;
    viewport.classList.toggle('locked',locked);
    lockButton.lastElementChild.textContent=locked?'退出视角锁定':'锁定视角';
  });
  window.addEventListener('blur',()=>{held=null; walker()?.stop(); endGesture();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden) walker()?.stop();});

  go('entrance');
  // Warm the immediately adjacent shot first, then decode the remaining route.
  const preload=async()=>{
    for(const view of Object.values(views).slice(1)) {
      try { await loadPhoto(view.photo); }
      catch { /* A requested view retries its load. */ }
    }
  };
  void preload();
  return {
    go,
    loadPhoto,
    setBenchPhoto(image) {kitchen.setBenchPhoto(image);},
    setOvenFrame,
    get view() {return current?.view;},
    get objects() {return current?.objects;},
    get travelling() {return running;},
    get inKitchen() {return inKitchen();},
    get inFront() {return inFront();},
    links:()=>walking()?[]:current?.view.links??[],
    clearBread() {hall?.clearBread();},
    projectBread(button,bounds) {if(inFront()) hall.projectBread(button,bounds);},
    enterBench() {
      if(inKitchen()&&current.view.id==='ingredients'&&!running) kitchen.enterBench();
    },
    enterKitchen() {
      if(!inFront()||current.view.id!=='passage'||running) return;
      hall.stop();
      held = null;
      requested = 'kitchen';
      void travel();
    },
    toggleLock() {
      if(locked) {document.exitPointerLock(); return Promise.resolve();}
      viewport.focus({preventScroll:true});
      return viewport.requestPointerLock?Promise.resolve(viewport.requestPointerLock()):Promise.reject();
    },
  };
}
