import { ingredients, recipes, shoppingList } from './recipes.js';

const cabinetPhoto='assets/bakery/面包展示柜近景.png';

const paths = {
  wheat:'M5 21C9 16 14 11 19 4 M8 17C4 16 3 12 4 10C7 10 9 13 8 17Z M12 13C8 11 8 7 10 5C13 7 14 10 12 13Z M15 10C14 6 16 3 20 2C21 6 18 9 15 10Z M9 17C13 18 17 17 18 14C14 13 11 14 9 17Z M13 13C17 14 21 12 22 9C18 8 15 10 13 13Z',
  mute:'M3 9H7L12 5V19L7 15H3Z M16 9L22 15 M22 9L16 15',
  sound:'M3 9H7L12 5V19L7 15H3Z M16 9Q19 12 16 15 M19 6Q25 12 19 18',
  help:'M22 12A10 10 0 1 1 2 12A10 10 0 0 1 22 12 M9.5 8.8A2.5 2.5 0 1 1 12.8 11.7Q12 12.2 12 14 M12 17H12.02',
  expand:'M9 4H4V9 M15 4H20V9 M9 20H4V15 M15 20H20V15',
  focus:'M8 4H4V8 M16 4H20V8 M8 20H4V16 M16 20H20V16 M15 12A3 3 0 1 1 9 12A3 3 0 0 1 15 12',
  mouse:'M5 10A7 7 0 0 1 19 10V15A7 7 0 1 1 5 15Z M12 6V10',
  pointer:'M5 3L20 12L13 13L16 20L13 21L10 14L6 19Z',
  flame:'M13 3C14 8 9 9 9 13C7 12 6 11 6 9C2 13 3 21 11.5 21C19 21 23 13 17 8C17 11 16 12 15 12C16 7 13 4 13 3Z',
  book:'M12 6Q8 3 3 5V18Q8 16 12 19Q16 16 21 18V5Q16 3 12 6V19',
  basket:'M3 10H21L19 21H5Z M7 10L11 4 M17 10L13 4 M9 14V17 M15 14V17',
  arrow:'M4 12H20 M14 6L20 12L14 18',
  close:'M6 6L18 18 M18 6L6 18',
  check:'M5 12L9 16L19 6',
  drop:'M12 3C11 6 6 10 6 14A6 6 0 1 0 18 14C18 10 13 6 12 3Z M9 14Q9 17 12 17',
};

export const icon=(name)=>`<span data-icon="${name}" aria-hidden="true"></span>`;

export function paintIcons(root=document) {
  for(const holder of root.querySelectorAll('[data-icon]')) {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=72;
    const ctx=canvas.getContext('2d');
    ctx.scale(3,3); ctx.lineCap='round'; ctx.lineJoin='round'; ctx.lineWidth=1.6;
    ctx.strokeStyle=getComputedStyle(holder).color;
    ctx.stroke(new Path2D(paths[holder.dataset.icon]||paths.check));
    holder.replaceChildren(canvas);
  }
}

export function ingredientCard(item,state='') {
  const image=ingredients[item.id].image;
  const art=image ? `<img src="assets/ingredients/${image}" alt="">` :
    `<span class="water-icon">${icon('drop')}</span>`;
  return `<div class="material ${state}">${art}<span>${item.name}<small>${item.amount}${item.stage==='finish'?' · 出炉装饰':''}</small></span><i>${state==='is-done'?'✓':''}</i></div>`;
}
const action=(label,id,options={})=>`<button type="button" class="${options.secondary?'secondary':'primary'}" data-action="${id}" ${options.disabled?'disabled':''}>${label}${icon(options.icon||'arrow')}</button>`;
const head=(label,title,intro,badge='book')=>`<div class="panel-head"><div class="panel-label">${icon(badge)}${label}</div><h2>${title}</h2><p>${intro}</p></div>`;

export function recipeDialog(recipe) {
  return `<div class="dialog-body">
    <button class="close-dialog" data-close="recipe-dialog" aria-label="关闭">${icon('close')}</button>
    <p class="eyebrow"><span></span> ${recipe.french.toUpperCase()}</p>
    <h2 id="recipe-title">${recipe.name}</h2>
    <p class="description">${recipe.description}</p>
    <img class="bread-reference" src="${recipe.photos[3]}" alt="${recipe.name}的金黄色成品参考">
    <p class="photo-label">成品参考</p><h3>这次需要的食材</h3>
    <div class="material-grid">${shoppingList(recipe).map((item)=>ingredientCard(item)).join('')}</div>
    ${action('开始制作','start')}
  </div>`;
}

export function panelMarkup({phase,recipe,candidate,collected,next,busy,bakeStep,nearCase}) {
  if(phase==='choose') return `
    ${head('今日菜单','选择面包','四款新鲜出炉的面包，选一款亲手做。','basket')}
    <div class="choices">${recipes.map((r)=>`
      <button class="choice" data-action="pick-${r.id}" aria-pressed="${r.id===candidate.id}">
        <span class="choice-thumb cabinet-thumb thumb-${r.id}" style='--cabinet-photo:url("${cabinetPhoto}")' aria-hidden="true"></span>
        <span><strong>${r.name}</strong><small>${r.english}</small></span><i class="radio" aria-hidden="true"></i>
      </button>`).join('')}</div>
    <div class="panel-actions">${action(nearCase?'查看配方':'请走到展示柜前','inspect',{disabled:!nearCase})}</div>`;
  const list=shoppingList(recipe);
  if(phase==='gather') {
    const all=collected.size===list.length;
    return `
      ${head('准备食材',recipe.name,'从后厨材料架取下这一炉需要的食材。','basket')}
      <div class="stage-summary"><span>配方清单</span><b>${collected.size} / ${list.length} 已收集</b></div>
      <div class="material-grid">${list.map((item)=>ingredientCard(item,collected.has(item.id)?'is-done':'')).join('')}</div>
      <div class="callout">${all?'材料齐了，可以去操作台。':'点击架子上的食材。配方需要的食材会亮起标签。'}</div>
`;
  }
  if(phase==='mix') return `
    ${head('操作台',recipe.name,'按配方顺序，将食材加进搅拌碗。')}
    <div class="stage-summary"><span>配料进度</span><b>${next} / ${recipe.mix.length} 已加入</b></div>
    <div class="material-grid">${recipe.mix.map((item,i)=>ingredientCard(item,i<next?'is-done':i===next?'is-next':'')).join('')}</div>
    <div class="callout">${busy?'正在拌入食材…':`下一步 · 加入${recipe.mix[next]?.name ?? '食材'}`}</div>
`;
  if(phase==='complete') return `
    ${head('出炉完成','叮！面包烤好啦！',`${recipe.name}已经放在冷却架上。`,'check')}
    <img class="bread-reference" src="${recipe.photos[3]}" alt="${recipe.name}成品参考">
    <p class="photo-label">配方成品参考</p>
    <div class="stage-details"><span>本炉面包<b>${recipe.name}</b></span><span>游戏烤温<b>${recipe.temp} °C</b></span></div>
    <div class="panel-actions">${action('再烤一炉','reset')}</div>`;
  const information={
    dough:['面团成形','点击操作台上的烤盘，拿起这一炉面团。',0],
    carry:['送入烤箱','将烤盘送入烤箱，点击炉门开烤。',1],
    bake:['烘烤中','从炉门观察面团慢慢膨胀、上色。',bakeStep],
    ready:['可以出炉了','点击炉门取出面包。',3],
    cool:['移至冷却架','带着烤盘走到冷却架，把面包放下。',3],
    dust:['糖粉装饰','点一下冷却架旁的糖粉罐，为甜甜圈撒糖粉。',3],
  }[phase];
  const [label,intro,photo]=information;
  const stageNames=['操作台生面团','烤箱初始状态','烤箱膨胀状态','金黄色成品'];
  return `
    ${head(label,recipe.name,intro,phase==='dough'?'basket':'flame')}
    <img class="bread-reference" src="${recipe.photos[photo]}" alt="${stageNames[photo]}参考">
    <p class="photo-label">状态参考 · ${stageNames[photo]}</p>
    <div class="stage-details"><span>游戏烤温<b>${recipe.temp} °C</b></span><span>游戏烘烤时间<b>${recipe.duration} 秒</b></span></div>
    ${busy?'<div class="callout">烤盘移动中…</div>':''}
`;
}

export function drawProgress(step,complete) {
  return ['选择面包','收集食材','操作台配料','烘烤出炉'].map((name,i)=>{
    const done=i<step||complete;
    return `<li ${i===step&&!complete?'aria-current="step"':''} class="${done?'completed':''}"><i>${done?icon('check'):`0${i+1}`}</i><span>${name}</span></li>`;
  }).join('');
}

export function createSound() {
  let context=null;
  let active=false;
  return {
    get active() { return active; },
    toggle() {
      active=!active;
      if(active) {
        try { context ??= new AudioContext(); void context.resume().catch(()=>{}); }
        catch { active=false; }
      }
      return active;
    },
    play(type) {
      if(!active||!context) return;
      const notes={select:[440,587],gather:[523,659],pour:[315,420],oven:[261,330],done:[523,659,784,1047]};
      const now=context.currentTime;
      notes[type].forEach((note,i)=>{
        const gain=context.createGain(), wave=context.createOscillator(), t=now+i*0.08;
        wave.type='sine'; wave.frequency.value=note;
        gain.gain.setValueAtTime(0.001,t);
        gain.gain.exponentialRampToValueAtTime(0.09,t+0.014);
        gain.gain.exponentialRampToValueAtTime(0.001,t+(type==='done'?0.44:0.17));
        wave.connect(gain); gain.connect(context.destination);
        wave.start(t); wave.stop(t+0.48);
      });
    },
  };
}
