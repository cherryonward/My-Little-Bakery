import * as T from '../vendor/three.module.min.js';
import { ingredients, recipes, recipeById, shoppingList } from './recipes.js';
import { canvasTexture, group, makeBread, makeIngredient, mat, random } from './models.js';
import { canStand, clearSight, createShop, doorClear, roomSection, spawn } from './shop.js';
import { makePlayer } from './player.js';
import { createSound, drawProgress, paintIcons, panelMarkup, recipeDialog } from './ui-walk.js';

const $ = (selector) => document.querySelector(selector);
const viewport = $('#viewport');
paintIcons();
boot();

function boot() {
  let renderer;
  try {
    renderer = new T.WebGLRenderer({antialias:true, powerPreference:'high-performance'});
  } catch {
    $('#scene-error').hidden = false;
    return;
  }
  renderer.domElement.className = 'game-canvas';
  viewport.prepend(renderer.domElement);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.10;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const world = createShop();
  const {scene, bench, bowl, mixFill, pan, oven, finish} = world;
  const camera = new T.PerspectiveCamera(55, 1, .045, 44);
  scene.add(camera);
  const hands = group(camera, 0, -.60, -.89);
  const panel = $('#panel'), recipeModal = $('#recipe-dialog'), helpModal = $('#help-dialog');
  const timer = $('#timer'), labels = $('#world-labels'), sound = createSound();
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const rng = random(97);
  const animations = [];
  let phase = 'choose', candidate = recipes[0], recipe = null, collected = new Set(), next = 0;
  let busy = false, bakeStep = 1, bakingFrom = 0, doorAngle = 0, toastTimeout;
  let bread = null, dustTarget = null, mixTargets = [], targets = [];
  let view = 'entrance', nearCase = false, hovered = null;

  const onPan = group(bench,0,.11,0);
  const onOven = group(oven.root,0,1.38,.65);
  const onRack = group(finish,0,.07,.18);
  const panTarget = {root:onPan, id:'pan', fixture:'bench', hit:[1.57,.32,.84], tag:[0,.12,.37]};
  const ovenTarget = {root:onOven, id:'oven', fixture:'oven', hit:[1.81,.81,.25]};
  const rackTarget = {root:onRack, id:'cooling', fixture:'cooling', hit:[1.43,.30,.68]};
  const raycaster = new T.Raycaster();
  const point = new T.Vector3(), projected = new T.Vector3(), worldOffset = new T.Vector3();
  const size = new T.Vector3(), forward = new T.Vector3(), hit = new T.Vector3();
  const box = new T.Box3(), sight = new T.Ray();
  const grainGeo = new T.SphereGeometry(1, 7, 5);
  const particle = new T.Object3D();
  const sugarMaterial = mat(0xfffbef,{roughness:1});
  const caption = {
    choose:'走到展示柜前，点击你想烤的面包。',
    gather:'穿过展示柜右侧的拱门，到后厨左侧材料架取料。',
    mix:'到中央操作台，依次把食材倒进搅拌碗。',
    dough:'点击操作台上的烤盘，把面团拿起来。',
    carry:'拿着烤盘走到后厨右侧的烤箱，点击炉门。',
    bake:'可以透过炉窗观察面团膨胀和上色。',
    ready:'面包烤好了。走到烤箱前，打开炉门。',
    cool:'把刚出炉的烤盘放到烤箱左侧的冷却架上。',
    dust:'点冷却架旁的糖粉，给甜甜圈撒上一层。',
    complete:'和刚出炉的面包一起休息一下。',
  };
  const sections = {
    entrance:['前厅 · 店门口','La Boulangerie'], display:['前厅 · 展示柜','La Vitrine'],
    passage:['前厅 · 后厨拱门','L’Atelier'], kitchen:['后厨 · 工作间','L’Atelier'],
    ingredients:['后厨 · 材料架','Le Garde-manger'], bench:['后厨 · 操作台','Le Plan de travail'],
    oven:['后厨 · 烤箱','Le Four'], cooling:['后厨 · 冷却架','La Grille'],
  };

  const player = makePlayer({
    viewport, camera, spawn, hover:setHover,
    canStand:(x,z)=>canStand(x,z,doorAngle>.15 || oven.door.rotation.x>.24),
    interact:(coords)=>activate(pick(coords)),
  });

  function showToast(message) {
    const toast = $('#toast');
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(()=>{toast.hidden=true;},2350);
  }

  function refreshPanel() {
    panel.innerHTML = panelMarkup({phase, recipe, candidate, collected, next, busy, bakeStep, nearCase});
    const step = phase==='choose' ? 0 : phase==='gather' ? 1 : ['mix','dough'].includes(phase) ? 2 : 3;
    $('#progress-steps').innerHTML = drawProgress(step,phase==='complete');
    paintIcons(panel);
    paintIcons($('#progress-steps'));
  }

  function refreshCaption() {
    $('#location-name').textContent = sections[view][0];
    $('.scene-caption-title').textContent = phase==='complete' ? 'Bon appétit !' : sections[view][1];
    $('#scene-description').textContent = phase==='gather' && view==='ingredients'
      ? '点击架上配方需要的食材。' : caption[phase];
  }

  function targetInfo(target) {
    const item = recipe && shoppingList(recipe).find((line)=>line.id===target.id);
    if (target.type==='bread') return [target.label,target.id===candidate.id];
    if (target.type==='ingredient') return [item?.name ?? target.label, Boolean(item && !collected.has(target.id))];
    if (target.type==='mix') return [target.label,recipe.mix[next]?.id===target.id];
    if (target===panTarget) return ['拿起烤盘',true];
    if (target===ovenTarget) return [phase==='ready'?'打开炉门取出':'打开炉门入炉',true];
    if (target===rackTarget) return ['放到冷却架',true];
    return ['撒上糖粉',true];
  }

  function refreshTargets() {
    const choices = {
      choose:world.displays, gather:world.items, mix:mixTargets.filter((t)=>t.root.visible), dough:[panTarget],
      carry:[ovenTarget], bake:[], ready:[ovenTarget], cool:[rackTarget], dust:dustTarget?[dustTarget]:[], complete:[],
    };
    targets = choices[phase];
    labels.replaceChildren();
    for (const target of targets) {
      const [label, active] = targetInfo(target);
      const node = document.createElement('button');
      node.type = 'button';
      node.className = 'world-action';
      node.classList.toggle('world-current',active);
      node.classList.toggle('world-done',phase==='gather' && collected.has(target.id));
      node.dataset.target = target.type ? `${target.type}-${target.id}` : target.id;
      node.textContent = label;
      node.addEventListener('click',()=>activate(target));
      labels.append(node);
      target.button = node;
    }
    setHover(null);
  }

  function refresh() {
    refreshPanel();
    refreshCaption();
    refreshTargets();
  }

  function targetPoint(target, offset) {
    target.root.getWorldPosition(point);
    if (offset) point.add(worldOffset.fromArray(offset));
    return point;
  }

  function reach(target) {
    if (target.type==='ingredient' || target.type==='mix') return 2.65;
    return target.type==='bread' ? 2.95 : 2.24;
  }

  function available(target, offset) {
    targetPoint(target, offset);
    if (target.type==='bread' && !nearCase) return false;
    const distance = camera.position.distanceTo(point);
    if (distance>reach(target)) return false;
    sight.origin.copy(camera.position);
    sight.direction.copy(point).sub(camera.position).normalize();
    return clearSight(sight,distance,target.fixture ?? (target.type==='bread'?'display':target.type==='ingredient'?'ingredients':'bench'));
  }

  function updateTargets() {
    const showingModal = Boolean(document.querySelector('dialog[open]'));
    camera.getWorldDirection(forward);
    for (const target of targets) {
      const node = target.button;
      if (showingModal || !available(target,target.tag ?? target.offset) ||
          forward.dot(projected.copy(point).sub(camera.position))<=0) {
        node.hidden = true;
        continue;
      }
      projected.copy(point).project(camera);
      const visible = Math.abs(projected.x)<.91 && Math.abs(projected.y)<.89;
      node.hidden = !visible;
      if (!visible) continue;
      node.style.left = `${(projected.x+1)*50}%`;
      node.style.top = `${(1-projected.y)*50}%`;
    }
  }

  function pick(coords) {
    if (!coords || busy) return null;
    raycaster.setFromCamera(coords,camera);
    let chosen = null, closest = Infinity;
    for (const target of targets) {
      if (!available(target,target.offset)) continue;
      box.setFromCenterAndSize(point,size.fromArray(target.hit));
      if (!raycaster.ray.intersectBox(box,hit)) continue;
      const distance = raycaster.ray.origin.distanceTo(hit);
      if (distance<closest) {
        chosen = target;
        closest = distance;
      }
    }
    return chosen;
  }

  function setHover(coords) {
    const target = pick(coords);
    if (hovered===target) return;
    hovered?.button?.classList.remove('world-hover');
    hovered = target;
    hovered?.button?.classList.add('world-hover');
    viewport.classList.toggle('aiming', Boolean(target));
    const hint = $('#aim-hint');
    hint.hidden = !target;
    if (target) hint.textContent = targetInfo(target)[0];
  }

  function animate(duration, update) {
    return new Promise((resolve)=>{
      animations.push({start:performance.now(), duration:reduceMotion.matches?Math.min(duration,125):duration, update, resolve});
    });
  }

  function openRecipe() {
    if (phase!=='choose' || !nearCase) return;
    if (document.pointerLockElement) document.exitPointerLock();
    $('#recipe-content').innerHTML = recipeDialog(candidate);
    recipeModal.showModal();
    paintIcons(recipeModal);
    sound.play('select');
  }

  function startRecipe() {
    if (phase!=='choose' || !recipeModal.open) return;
    recipeModal.close();
    recipe = candidate;
    phase = 'gather';
    $('#page-title').textContent = `今日烘焙 · ${recipe.name}`;
    $('#page-intro').textContent = '沿柜台右侧走过拱门，在后厨取齐配方所需的食材。';
    refresh();
  }

  function gather(target) {
    const item = shoppingList(recipe).find((line)=>line.id===target.id);
    if (!item) { showToast(`${recipe.name}的配方用不到${target.label}。`); return; }
    if (collected.has(item.id)) { showToast(`已经取过${item.name}了。`); return; }
    collected.add(item.id);
    const root = target.root;
    const y = root.position.y;
    void animate(285,(p)=>{root.position.y=y+.10*Math.sin(Math.PI*p);});
    sound.play('gather');
    if (collected.size===shoppingList(recipe).length) {
      prepMix();
      showToast('食材齐了。走到中间的操作台开始配料。');
    } else {
      refresh();
      showToast(`已收集 ${item.name}`);
    }
  }

  function prepMix() {
    phase = 'mix';
    next = 0;
    bowl.visible = true;
    for (const [index,item] of recipe.mix.entries()) {
      const root = makeIngredient(item.id);
      root.scale.setScalar(.91);
      root.position.set([-.96,-.54,.54,.96][index%4], .004, index<4?.40:-.45);
      bench.add(root);
      mixTargets.push({type:'mix', id:item.id, label:item.name, root,
        hit:[.37,.34,.36], offset:[0,.14,0], tag:[0,.29,.07]});
    }
    $('#page-intro').textContent = '走到中央操作台，按配方逐样加入食材。';
    refresh();
  }

  function scatter(from,to,color,count=24,icing=false) {
    const material = icing?sugarMaterial:mat(color);
    const flecks = new T.InstancedMesh(grainGeo,material,count);
    flecks.frustumCulled = false;
    scene.add(flecks);
    const seeds = Array.from({length:count},()=>[rng()*.42,rng()-.5,rng()-.5,.005+rng()*.011]);
    void animate(icing?640:370,(p)=>{
      for (const [i,[delay,x,z,r]] of seeds.entries()) {
        const progress = T.MathUtils.clamp((p-delay)/(1-delay),0,1);
        const spread = icing?.72:.30*progress;
        particle.position.lerpVectors(from,to,progress**1.7);
        particle.position.x += x*spread;
        particle.position.z += z*spread;
        particle.scale.setScalar(progress>0&&progress<.98?r:0);
        particle.updateMatrix();
        flecks.setMatrixAt(i,particle.matrix);
      }
      flecks.instanceMatrix.needsUpdate = true;
    }).then(()=>{
      scene.remove(flecks);
      flecks.dispose();
      if (!icing) material.dispose();
    });
  }

  async function mix(target) {
    const item = recipe.mix[next];
    if (item.id!==target.id) { showToast(`先加入${item.name}。`); return; }
    busy = true;
    refreshPanel();
    const source = target.root.position.clone();
    const lifted = new T.Vector3(-.10,.61,0);
    const bowlCenter = bench.localToWorld(new T.Vector3(0,.14,0));
    let poured = false;
    sound.play('pour');
    await animate(740,(p)=>{
      target.root.position.lerpVectors(source,lifted,T.MathUtils.smoothstep(p,0,.58));
      target.root.position.y += Math.sin(Math.PI*p)*.10;
      target.root.rotation.z = -T.MathUtils.smoothstep(p,.27,.8)*1.39;
      if (p>=.55 && !poured) {
        poured = true;
        scatter(target.root.getWorldPosition(new T.Vector3()).add(new T.Vector3(.10,0,0)),bowlCenter,ingredients[item.id].color);
      }
    });
    target.root.visible = false;
    next++;
    mixFill.visible = true;
    mixFill.scale.set(.087+next*.020,.039+next*.010,.085+next*.020);
    mixFill.position.y = .045+next*.008;
    if (next===recipe.mix.length) {
      await animate(360,(p)=>{mixFill.scale.y=.12+Math.sin(Math.PI*p)*.037;});
      bowl.visible = false;
      mixFill.visible = false;
      pan.visible = true;
      bread = makeBread(recipe,0);
      bread.position.y = .054;
      if (recipe.id==='baguette') bread.rotation.y = .13;
      pan.add(bread);
      phase = 'dough';
      showToast('面团成形了。点击烤盘把它拿起来。');
    }
    busy = false;
    refresh();
  }

  async function movePan(parent, destination, duration, scale=1) {
    parent.attach(pan);
    const initial = pan.position.clone(), tilt = pan.quaternion.clone(), level = new T.Quaternion();
    const startScale = pan.scale.x;
    await animate(duration,(p)=>{
      const ease = T.MathUtils.smoothstep(p,0,1);
      pan.position.lerpVectors(initial,destination,ease);
      pan.position.y += Math.sin(Math.PI*p)*.12;
      pan.quaternion.copy(tilt).slerp(level,ease);
      pan.scale.setScalar(T.MathUtils.lerp(startScale,scale,ease));
    });
  }

  async function pickUp() {
    busy = true;
    await movePan(hands,new T.Vector3(0,-.018,0),470,.81);
    phase = 'carry';
    busy = false;
    refresh();
  }

  async function useOven() {
    const loading = phase==='carry';
    if (!doorClear(player.position.x,player.position.z)) {
      showToast('往后退一步，给炉门留一点空间。');
      return;
    }
    busy = true;
    doorAngle = 1.40;
    oven.setTemperature(recipe.temp);
    sound.play('oven');
    refreshPanel();
    await animate(450,()=>{});
    if (loading) {
      await movePan(oven.root,new T.Vector3(0,1.13,0),590,.88);
      doorAngle = 0;
      phase = 'bake';
      bakeStep = 1;
      bakingFrom = performance.now();
    } else {
      await movePan(hands,new T.Vector3(0,-.018,0),550,.81);
      doorAngle = 0;
      phase = 'cool';
    }
    busy = false;
    refresh();
  }

  async function coolPan() {
    busy = true;
    await movePan(finish,new T.Vector3(0,.015,0),510,.86);
    busy = false;
    if (recipe.finish) {
      const root = makeIngredient('icing');
      root.position.set(.49,0,.19);
      finish.add(root);
      dustTarget = {id:'dust',fixture:'cooling',root,hit:[.32,.35,.34],offset:[0,.17,0]};
      phase = 'dust';
      refresh();
    } else complete();
  }

  async function dustSugar() {
    busy = true;
    sound.play('pour');
    const root = dustTarget.root;
    const origin = root.position.clone();
    const above = new T.Vector3(.02,.46,.10);
    const from = finish.localToWorld(above.clone());
    const to = finish.localToWorld(new T.Vector3(0,.24,0));
    let poured = false;
    await animate(920,(p)=>{
      const wave = Math.sin(Math.PI*p);
      root.position.lerpVectors(origin,above,wave);
      root.rotation.z = -1.79*wave;
      if (p>.29&&!poured) {
        poured = true;
        scatter(from,to,0xffffff,60,true);
      }
    });
    const topping = new T.InstancedMesh(grainGeo,sugarMaterial,105);
    for (let i=0;i<105;i++) {
      const a = rng()*Math.PI*2, t = .5+rng()*2.13;
      particle.position.set((.305+.186*Math.cos(t))*Math.cos(a),.155+.147*Math.sin(t),
        (.305+.186*Math.cos(t))*Math.sin(a));
      particle.scale.setScalar(.004+rng()*.006);
      particle.updateMatrix();
      topping.setMatrixAt(i,particle.matrix);
    }
    topping.name = 'icing';
    bread.add(topping);
    complete();
  }

  function complete() {
    phase = 'complete';
    busy = false;
    sound.play('done');
    refresh();
    showToast(`叮！你的${recipe.name}烤好啦！`);
  }

  function activate(target) {
    if (!target || busy || !targets.includes(target) || !available(target,target.offset)) return;
    if (target.type==='bread') {
      candidate = recipeById[target.id];
      refresh();
      openRecipe();
    } else if (target.type==='ingredient') gather(target);
    else if (target.type==='mix') void mix(target);
    else if (target===panTarget) void pickUp();
    else if (target===ovenTarget) void useOven();
    else if (target===rackTarget) void coolPan();
    else if (target===dustTarget) void dustSugar();
  }

  function reset() {
    phase = 'choose';
    recipe = null;
    next = 0;
    bakeStep = 1;
    collected = new Set();
    oven.setTemperature(null);
    doorAngle = 0;
    bench.add(pan);
    pan.position.set(0,0,0);
    pan.quaternion.identity();
    pan.scale.setScalar(1);
    pan.visible = false;
    pan.remove(bread);
    bread.getObjectByName('icing')?.dispose();
    bread.geometry.dispose();
    bread.material.dispose();
    bread = null;
    dustTarget?.root.removeFromParent();
    dustTarget = null;
    for (const target of mixTargets) target.root.removeFromParent();
    mixTargets = [];
    $('#page-title').textContent = '今天，烤点什么？';
    $('#page-intro').textContent = '回到前厅展示柜，挑选下一炉想烤的面包。';
    renderer.shadowMap.needsUpdate = true;
    refresh();
  }

  panel.addEventListener('click',(event)=>{
    const command = event.target.closest('button')?.dataset.action;
    if (!command || busy) return;
    if (command.startsWith('pick-') && phase==='choose') {
      candidate = recipeById[command.slice(5)];
      refresh();
      panel.querySelector(`[data-action="${command}"]`)?.focus({preventScroll:true});
      sound.play('select');
    } else if (command==='inspect') openRecipe();
    else if (command==='reset' && phase==='complete') reset();
  });
  document.addEventListener('click',(event)=>{
    const closer = event.target.closest('[data-close]')?.dataset.close;
    if (closer) document.getElementById(closer).close();
    if (event.target.closest('[data-action="start"]')) startRecipe();
  });
  for (const dialog of [recipeModal,helpModal]) {
    dialog.addEventListener('click',(event)=>{if (event.target===dialog) dialog.close();});
  }
  $('#help').addEventListener('click',()=>{
    if (document.pointerLockElement) document.exitPointerLock();
    helpModal.showModal();
  });
  $('#sound').addEventListener('click',()=>{
    const enabled = sound.toggle();
    $('#sound').setAttribute('aria-pressed',String(enabled));
    $('#sound-label').textContent = enabled?'音效开启':'音效关闭';
    $('#sound [data-icon]').dataset.icon = enabled?'sound':'mute';
    paintIcons($('#sound'));
    if (enabled) sound.play('select');
  });
  $('#fullscreen').addEventListener('click',async()=>{
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await viewport.requestFullscreen();
    } catch { showToast('当前浏览器未能切换全屏。'); }
  });
  $('#look').addEventListener('click',()=>player.toggleLock().catch(()=>showToast('也可以按住游戏画面拖动来环视。')));
  $('#enter-look').addEventListener('click',()=>player.toggleLock().catch(()=>showToast('按住画面拖动来环视，用 WASD 走动。')));

  const haze = canvasTexture(64,64,(ctx)=>{
    const glow = ctx.createRadialGradient(32,32,0,32,32,32);
    glow.addColorStop(0,'#fff1d593');
    glow.addColorStop(.50,'#ffe6bd37');
    glow.addColorStop(1,'#ffe6bd00');
    ctx.fillStyle = glow;
    ctx.fillRect(0,0,64,64);
  });
  const steam = Array.from({length:6},()=>{
    const puff = new T.Sprite(new T.SpriteMaterial({map:haze,depthWrite:false,transparent:true,opacity:0}));
    puff.visible = false;
    oven.root.add(puff);
    return puff;
  });

  function tickBaking(now) {
    if (phase!=='bake') return;
    const seconds = (now-bakingFrom)/1000;
    const p = Math.min(seconds/recipe.duration,1);
    bread.userData.bake(p);
    const remain = Math.max(0,Math.ceil(recipe.duration-seconds));
    timer.style.setProperty('--baked',`${p*100}%`);
    $('#timer-count').textContent = `00:${String(remain).padStart(2,'0')}`;
    $('#timer-stage').textContent = p<.3?'面团升温':p<.72?'面团膨胀':'表皮上色';
    const stage = p<.3?1:p<.85?2:3;
    if (stage!==bakeStep) { bakeStep=stage; refreshPanel(); }
    if (p>=1) {
      phase = 'ready';
      sound.play('done');
      refresh();
      showToast('叮！可以打开烤箱了。');
    }
  }

  function updateLocations() {
    const {x,z} = player.position;
    const section = roomSection(x,z);
    if (view!==section) { view=section; refreshCaption(); }
    const byCounter = z>=1.50 && z<3.70 && x>-3.47 && x<2.53;
    if (nearCase!==byCounter) {
      nearCase = byCounter;
      if (phase==='choose') refreshPanel();
    }
    timer.hidden = phase!=='bake' || view!=='oven';
    $('#enter-look').hidden = z<4.4 || phase!=='choose' || Boolean(document.pointerLockElement);
  }

  function resize() {
    const {clientWidth,clientHeight} = viewport;
    if (!clientWidth || !clientHeight) return;
    renderer.setSize(clientWidth,clientHeight,false);
    camera.aspect = clientWidth/clientHeight;
    camera.fov = camera.aspect>1.50?51:56;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(viewport);
  resize();
  refresh();
  let previous = performance.now(), shadowAt = 0;

  function frame(time) {
    const dt = Math.min(.075,Math.max(0,(time-previous)/1000));
    previous = time;
    player.tick(dt);
    updateLocations();
    tickBaking(time);
    const priorDoor = oven.door.rotation.x;
    oven.door.rotation.x = T.MathUtils.damp(priorDoor,doorAngle,11,dt);
    oven.light.intensity = phase==='bake'||phase==='ready' ? 7.7+Math.sin(time*.003)*.46 : 3.0;
    const moving = animations.length || Math.abs(priorDoor-doorAngle)>.005 || phase==='bake';
    for (const animation of [...animations]) {
      const p = T.MathUtils.clamp((time-animation.start)/animation.duration,0,1);
      animation.update(p);
      if (p>=1) {
        animations.splice(animations.indexOf(animation),1);
        animation.resolve();
      }
    }
    for (const [i,puff] of steam.entries()) {
      puff.visible = phase==='bake' && !reduceMotion.matches;
      if (!puff.visible) continue;
      const cycle = (time*.00044+i/steam.length)%1;
      puff.position.set((i-2.5)*.14+Math.sin(i+cycle*3)*.04,1.32+cycle*.36,-.02);
      puff.scale.setScalar(.10+.19*cycle);
      puff.material.opacity = Math.sin(cycle*Math.PI)*.30;
    }
    if (moving && time-shadowAt>110) {
      renderer.shadowMap.needsUpdate = true;
      shadowAt = time;
    }
    updateTargets();
    renderer.render(scene,camera);
  }
  renderer.setAnimationLoop(frame);
}
