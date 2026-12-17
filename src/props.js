import { ingredients } from './recipes.js';

const motionReduced=matchMedia('(prefers-reduced-motion: reduce)');
const pace=(time)=>motionReduced.matches?60:time;

export function element(className, parent) {
  const node=document.createElement('div');
  node.className=className;
  parent?.append(node);
  return node;
}

export function ingredientArt(id) {
  const { image, propImage }=ingredients[id];
  const art=new Image();
  art.alt='';
  art.draggable=false;
  art.src=`assets/ingredients/${propImage??image}`;
  return art;
}

export function spot(parent,id,label,[x,y,w,h],options={}) {
  const control=document.createElement('button');
  control.type='button';
  control.dataset.target=id;
  control.className=`photo-spot ${options.look??''}`;
  control.style.left=`${x*100}%`;
  control.style.top=`${y*100}%`;
  control.style.width=`${w*100}%`;
  control.style.height=`${h*100}%`;
  control.setAttribute('aria-label',label);
  if(options.art) control.append(options.art);
  if(options.done) control.classList.add('spot-done');
  const tag=document.createElement('span');
  tag.className='spot-tag';
  tag.textContent=label;
  control.append(tag);
  parent.append(control);
  return control;
}

function relativeBox(node,parent) {
  const a=node.getBoundingClientRect(), b=parent.getBoundingClientRect();
  return {x:(a.x+a.width/2-b.x)/b.width, y:(a.y+a.height/2-b.y)/b.height};
}

export async function animateIngredient(parent,source,id) {
  const {x,y}=relativeBox(source,parent);
  const prop=element('moving-ingredient',parent);
  prop.append(ingredientArt(id));
  prop.style.left=`${x*100}%`;
  prop.style.top=`${y*100}%`;
  const animation=prop.animate([
    {transform:'translate(-50%, -50%) scale(.78)',opacity:0.08},
    {transform:'translate(-50%, -62%) scale(1.22)',opacity:1,offset:.43},
    {transform:'translate(-19%, 90%) scale(.40)',opacity:0},
  ],{duration:pace(405),easing:'ease-in-out'});
  await animation.finished;
  prop.remove();
}
