import { ingredients, recipes, recipeById, shoppingList } from './recipes.js';
import { collectionCard, createSound, drawProgress, menuDialog, paintIcons, recipeDialog } from './ui.js';
import { breadSpots, createViewfinder, shelfSpots } from './views.js';
import { animateIngredient, element, ingredientArt, spot } from './props.js';

const $=(s)=>document.querySelector(s);
const viewport=$('#viewport');
const panel=$('#panel');
const playfield=$('.workroom');
const recipeModal=$('#recipe-dialog');
const menuModal=$('#menu-dialog');
const helpModal=$('#help-dialog');
const promptButton=$('#scene-next');
const description=$('#scene-description');
const toast=$('#toast');
const completionMessage=$('#completion-message');
const sound=createSound();

const timer=$('#timer');
const ovenFadeTimes=[1200,3100,3600];
const goldenHold=1500;
const flourPhoto='assets/kitchen/面粉状态.png';
const kneadedPhoto='assets/kitchen/面团状态.png';
const benchSteps={
  mix:{label:'加入材料', caption:'食材齐了，可以开始制作。', next:'added', photo:flourPhoto},
  added:{label:'揉面', caption:'材料已加入盆中。', next:'kneaded', photo:kneadedPhoto},
  kneaded:{label:'开始面包整形', caption:'面团揉好了。', next:'dough'},
  dough:{label:'拿起烤盘'},
};
let phase='choose', candidate=recipes[0], recipe=null, collected=new Set();
let bakingFrom=0, busy=false;
let benchPhoto=null, ovenPhotos=null, toastTimeout;

paintIcons();

const player=createViewfinder(viewport,{
  enter(id){
    toast.hidden=true;
    $('#scene-error').hidden=true;
    if(id==='bench'&&phase==='gather'&&allCollected()) {
      phase='mix';
      if(document.pointerLockElement===viewport) document.exitPointerLock();
    }
    refresh();
  },
  direction:()=>busy?null:undefined,
  canLeaveStation:()=>!busy,
  readyForBench:()=>phase==='gather'&&allCollected(),
  interact:useSpot,
  error(){
    if(player.view) showToast('这处画面暂时载入失败，可以再试一次。');
    else $('#scene-error').hidden=false;
  },
});

function showToast(message) {
  toast.textContent=message;
  toast.hidden=false;
  clearTimeout(toastTimeout);
  toastTimeout=setTimeout(()=>{toast.hidden=true;},2350);
}

function renderHud() {
  const side=panel.parentElement;
  side.hidden=phase!=='gather'||!player.inKitchen;
  playfield.classList.toggle('has-recipe',!side.hidden);
  panel.innerHTML=side.hidden?'':collectionCard(recipe,collected);
  const batch=$('#batch-name');
  batch.hidden=!recipe;
  batch.textContent=recipe?`今日烘焙 · ${recipe.name}`:'';
  const step=phase==='choose'?0:phase==='gather'?1:benchSteps[phase]?2:3;
  const progress=$('#progress-steps');
  progress.innerHTML=drawProgress(step,phase==='complete');
  paintIcons(panel);
  paintIcons(progress);
  renderPrompt();
}

function refresh() {
  renderHud();
  renderView();
}

function allCollected() {
  return collected.size===shoppingList(recipe).length;
}

function caption(view) {
  if(view==='entrance') return phase==='choose'?'按住 W 走向玻璃展示柜。':'沿柜台右侧继续向前，走到后厨拱门。';
  if(view==='display') return phase==='choose'?'点击玻璃柜里的面包，查看配方。':'按 D 向右绕过柜台，再按 W 走向拱门。';
  if(view==='passage') return phase==='choose'?'回到展示柜，先选这一炉要烤的面包。':'穿过拱门，到左侧材料架取食材。';
  if(phase==='complete') return view==='oven'?'':'回到烤箱查看成品。';
  if(phase==='carry') return view==='oven'?'烤箱已准备好。':'拿稳烤盘，去后厨右侧的烤箱。';
  if(phase==='bake') return view==='oven'?`正在烘焙${recipe.name}…`:'回到烤箱，查看这一炉面包。';
  if(benchSteps[phase]) {
    if(view!=='bench') return '走回中间的操作台继续制作。';
    return benchSteps[phase].caption??`${recipe.name}的生面团准备好了。`;
  }
  if(view==='kitchen'&&phase==='gather') return allCollected()?'食材齐了，按 W 走向中间的操作台。':'按 A 向左、W 向前，走近材料架。';
  if(view==='kitchen') return '中间的岛台是操作台。';
  if(view==='ingredients') return phase==='gather'&&!allCollected()?'点击架上配方所需的食材。':'向右走到中间的操作台，需要时按 W 走近。';
  if(view==='bench') return '先向左走到材料架取齐食材。';
  return '';
}

function renderPrompt() {
  const view=player.view?.id;
  if(!view) return;
  const hint=caption(view);
  description.textContent=hint;
  description.hidden=!hint;
  const action=promptAction(view);
  promptButton.hidden=!action;
  promptButton.disabled=busy;
  if(action) {
    const [command,label]=action;
    promptButton.dataset.command=command;
    promptButton.querySelector('.travel-text').textContent=label;
  }
}

function promptAction(view) {
  if(view==='display'&&phase==='choose') return ['menu','查看面包菜单'];
  if(view==='passage'&&phase!=='choose') return ['go-kitchen','进入后厨'];
  if(phase==='complete') return view==='oven'?['reset','再烤一炉']:['go-oven','查看成品'];
  if(player.inFront) return;
  if(view==='bench'&&benchSteps[phase]) {
    return [phase==='dough'?'pan':'prepare-dough',benchSteps[phase].label];
  }
  if(phase==='carry'||phase==='bake') {
    if(view!=='oven') return ['go-oven','前往烤箱'];
    if(phase==='carry') return ['start-bake','开始烘焙'];
  }
}

function renderView() {
  const view=player.view;
  if(!view) return;
  viewport.dataset.view=view.id;
  const {id}=view, objects=player.objects;
  player.clearBread();
  objects.replaceChildren();
  objects.dataset.view=id;
  $('#location-name').textContent=view.name;
  const nav=$('#scene-back');
  nav.hidden=player.inFront||!view.back;
  nav.dataset.go=view.back??'';
  timer.hidden=phase!=='bake'||id!=='oven';
  completionMessage.hidden=phase!=='complete'||id!=='oven';

  for(const [destination,label,...bounds] of player.links()) {
    if(id==='display'&&destination==='passage'&&phase==='choose') continue;
    spot(objects,'go-'+destination,label,bounds,{look:id==='entrance'||id==='passage'?'waypoint':'waypoint discreet'});
  }

  if(id==='display'&&phase==='choose') {
    const lowerSpots=[
      ['croissant-lower',.196,.826,.244,.221],
      ['sourdough-lower',.383,.83,.143,.209],
    ];
    for(const [recipeId,...bounds] of breadSpots) {
      const button=spot(objects,'bread-'+recipeId,recipeById[recipeId].name,bounds,{look:`bread-spot ${recipeId===candidate.id?'spot-current':''}`});
      player.projectBread(button,bounds);
    }
    for(const [recipeId,...bounds] of lowerSpots) {
      const button=spot(objects,'bread-'+recipeId,recipeById[recipeId.split('-')[0]].name,bounds,{look:'bread-spot alternate-bread'});
      player.projectBread(button,bounds);
    }
  }
  if(id==='ingredients') {
    for(const [itemId,bounds] of Object.entries(shelfSpots)) {
      const art=itemId==='water'||itemId==='milk'?ingredientArt(itemId):null;
      const item=recipe&&shoppingList(recipe).find((line)=>line.id===itemId);
      if(phase!=='gather') {
        if(art) {
          const prop=element('shelf-prop',objects);
          const [x,y,width,height]=bounds;
          Object.assign(prop.style,{left:`${x*100}%`,top:`${y*100}%`,width:`${width*100}%`,height:`${height*100}%`});
          prop.append(art);
        }
        continue;
      }
      const done=collected.has(itemId);
      spot(objects,'ingredient-'+itemId,item?.name??ingredients[itemId].name,bounds,
        {art,done,look:`shelf-spot ${item&&!done?'spot-current':''}`});
    }
  }
  if(id==='bench') player.setBenchPhoto(benchSteps[phase]?benchPhoto:null);
  if(id==='oven'&&ovenPhotos) renderOvenFrame(performance.now()-bakingFrom);
}

function go(id) {
  if(busy||player.travelling) return;
  if(player.inFront) {
    if(id==='kitchen'&&player.view.id==='passage'&&phase!=='choose') {
      if(document.pointerLockElement) document.exitPointerLock();
      player.enterKitchen();
    }
    return;
  }
  player.go(id);
}

function openRecipe() {
  if(phase!=='choose'||busy||player.view?.id!=='display') return;
  if(document.pointerLockElement) document.exitPointerLock();
  $('#recipe-content').innerHTML=recipeDialog(candidate);
  recipeModal.showModal();
  paintIcons(recipeModal);
  sound.play('select');
}

async function startRecipe() {
  if(phase!=='choose'||busy) return;
  recipeModal.close();
  recipe=candidate;
  phase='gather';
  collected.clear();
  benchPhoto=null;
  void Promise.all([flourPhoto,kneadedPhoto,...recipe.photos].map(player.loadPhoto)).catch(()=>{});
  toast.hidden=true;
  refresh();
}

async function gather(id,source) {
  if(phase!=='gather') return;
  const item=shoppingList(recipe).find((entry)=>entry.id===id);
  if(!item) { showToast(`${recipe.name}的配方用不到${ingredients[id].name}。`); return; }
  if(collected.has(id)) { showToast(`已经取过${item.name}了。`); return; }
  busy=true;
  sound.play('gather');
  await animateIngredient(player.objects,source,id);
  collected.add(id);
  busy=false;
  if(allCollected()) {
    player.enterBench();
    return;
  }
  refresh();
  showToast(`已收集 ${item.name}`);
}

async function advanceBench() {
  const step=benchSteps[phase];
  if(player.view?.id!=='bench'||!step?.next) return;
  busy=true;
  renderPrompt();
  try {
    benchPhoto=await player.loadPhoto(step.photo??recipe.photos[0]);
    if(phase==='mix') sound.play('pour');
    phase=step.next;
    toast.hidden=true;
  } catch {
    showToast('操作台照片暂时载入失败，再点一次即可重试。');
  } finally {
    busy=false;
    refresh();
  }
}

async function pickUpPan() {
  if(phase!=='dough'||player.view?.id!=='bench') return;
  busy=true;
  renderPrompt();
  try {
    await player.go('oven');
    if(player.view?.id==='oven') phase='carry';
  } finally {
    busy=false;
    refresh();
  }
}

async function startBake() {
  if(phase!=='carry'||player.view?.id!=='oven') return;
  busy=true;
  renderPrompt();
  let photos;
  try {
    photos=await Promise.all(recipe.photos.slice(1).map(player.loadPhoto));
  } catch {
    showToast('烘焙照片暂时载入失败，再点一次即可重试。');
    return;
  } finally {
    busy=false;
    renderPrompt();
  }

  toast.hidden=true;
  phase='bake';
  ovenPhotos=photos;
  bakingFrom=performance.now();
  sound.play('oven');
  refresh();
  tick(bakingFrom);
}

function smoothStep(value) {
  const t=Math.min(1,Math.max(0,value));
  return t*t*(3-2*t);
}

function renderOvenFrame(elapsed) {
  const bakeTime=recipe.duration*1000;
  const riseStart=bakeTime*.32;
  const goldenStart=bakeTime-ovenFadeTimes[2];
  const stage=elapsed>=goldenStart?2:elapsed>=riseStart?1:0;
  const fadeStart=[0,riseStart,goldenStart][stage];
  const opacity=smoothStep((elapsed-fadeStart)/ovenFadeTimes[stage]);
  const zoom=1.002+.025*smoothStep(elapsed/bakeTime);
  player.setOvenFrame(ovenPhotos,stage,opacity,zoom);
}

function tick(time,goldenShownAt) {
  if(phase!=='bake') return;
  const elapsed=Math.max(0,time-bakingFrom);
  const progress=Math.min(elapsed/(recipe.duration*1000),1);
  renderOvenFrame(elapsed);
  timer.style.setProperty('--baked',`${progress*100}%`);
  $('#timer-count').textContent=`00:${String(Math.max(0,Math.ceil(recipe.duration-elapsed/1000))).padStart(2,'0')}`;
  $('#timer-stage').textContent=progress<.42?'面包入炉':progress<.76?'面团膨胀':'表皮上色';

  if(progress===1) goldenShownAt??=time;
  if(goldenShownAt!==undefined&&time-goldenShownAt>=goldenHold) {
    phase='complete';
    completionMessage.textContent='美味制作完成，请享用。';
    sound.play('done');
    refresh();
  } else requestAnimationFrame((now)=>tick(now,goldenShownAt));
}

function reset() {
  phase='choose';
  recipe=null;
  collected=new Set();
  benchPhoto=null;
  ovenPhotos=null;
  completionMessage.textContent='';
  toast.hidden=true;
  refresh();
  player.go('entrance');
}

function useSpot(source) {
  if(!source?.isConnected||busy||player.travelling||source.closest('[inert]')) return;
  const target=source.dataset.target;
  if(target.startsWith('go-')) {go(target.slice(3));return;}
  if(target.startsWith('bread-')&&phase==='choose') {
    candidate=recipeById[target.split('-')[1]];
    refresh();
    openRecipe();
  }
  if(target.startsWith('ingredient-')) void gather(target.slice(11),source);
}

viewport.addEventListener('click',(event)=>{
  const control=event.target.closest('[data-target]');
  if(control) useSpot(control);
});
$('#scene-back').addEventListener('click',(event)=>go(event.currentTarget.dataset.go));
promptButton.addEventListener('click',()=>{
  if(busy||player.travelling) return;
  const command=promptButton.dataset.command;
  if(command==='menu') {
    if(document.pointerLockElement) document.exitPointerLock();
    $('#menu-content').innerHTML=menuDialog(candidate);
    paintIcons(menuModal);
    menuModal.showModal();
  } else if(command==='reset') reset();
  else if(command==='prepare-dough') void advanceBench();
  else if(command==='pan') void pickUpPan();
  else if(command==='start-bake') void startBake();
  else if(command.startsWith('go-')) go(command.slice(3));
});
menuModal.addEventListener('click',(event)=>{
  const button=event.target.closest('button');
  const command=button?.dataset.action;
  if(!command||busy) return;
  if(command.startsWith('pick-')&&phase==='choose') {
    candidate=recipeById[command.slice(5)];
    menuModal.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed','false');
    button.setAttribute('aria-pressed','true');
    renderView();
    sound.play('select');
  }
  if(command==='inspect') {
    menuModal.close();
    openRecipe();
  }
});

document.addEventListener('click',(event)=>{
  const closer=event.target.closest('[data-close]')?.dataset.close;
  if(closer) document.getElementById(closer).close();
  if(event.target.closest('[data-action="start"]')) void startRecipe();
});
for(const dialog of [recipeModal,helpModal,menuModal]) {
  dialog.addEventListener('click',(event)=>{if(event.target===dialog) dialog.close();});
}
$('#help').addEventListener('click',()=>{
  if(document.pointerLockElement) document.exitPointerLock();
  helpModal.showModal();
});
$('#sound').addEventListener('click',()=>{
  const enabled=sound.toggle();
  $('#sound').setAttribute('aria-pressed',String(enabled));
  $('#sound-label').textContent=enabled?'音效开启':'音效关闭';
  $('#sound [data-icon]').dataset.icon=enabled?'sound':'mute';
  paintIcons($('#sound'));
  if(enabled) sound.play('select');
});
$('#fullscreen').addEventListener('click',async()=>{
  try {
    if(document.fullscreenElement) await document.exitFullscreen();
    else await playfield.requestFullscreen();
  } catch { showToast('当前浏览器未能切换全屏。'); }
});
document.addEventListener('fullscreenchange',()=>{
  const text=document.fullscreenElement?'退出全屏':'全屏';
  $('#fullscreen').title=text;
  $('#fullscreen').setAttribute('aria-label',text);
});
$('#look').addEventListener('click',()=>player.toggleLock().catch(()=>showToast('可以按住画面拖动来环视。')));

renderHud();
