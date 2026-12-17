import * as T from '../vendor/three.module.min.js';
import { box, canvasTexture, cylinder, group, lathe, makeBread, makeIngredient, mat, mesh, random, sphere, tube } from './models.js';
import { ingredients, recipes } from './recipes.js';
import { photoSurface } from './surfaces.js';

const rng = random(823);
const oakTexture = canvasTexture(512,256,(c) => {
  c.fillStyle='#d9a67a'; c.fillRect(0,0,512,256);
  for(let i=0;i<1850;i++) {
    const y=rng()*256, x=rng()*512, l=20+rng()*245;
    c.strokeStyle=i%3?'#68351e10':'#fff1ca25';
    c.lineWidth=0.2+rng()*1.2;
    c.beginPath(); c.moveTo(x-l,y);
    c.bezierCurveTo(x,y+rng()*5,x+l*0.4,y-rng()*4,x+l,y); c.stroke();
  }
});
oakTexture.wrapS=oakTexture.wrapT=T.RepeatWrapping;
const plasterTexture = canvasTexture(256,256,(c) => {
  c.fillStyle='#f5e8d3'; c.fillRect(0,0,256,256);
  for(let i=0;i<12500;i++) {
    c.fillStyle=i%2?'#a6886712':'#ffffff42';
    c.fillRect(rng()*256,rng()*256,1+rng()*2,1+rng());
  }
});
const marbleTexture = canvasTexture(512,256,(c) => {
  c.fillStyle='#fff0dc'; c.fillRect(0,0,512,256);
  for (let i=0;i<40;i++) {
    const x=rng()*580-30;
    c.strokeStyle=i%3?'#a78c751e':'#a78c7540';
    c.lineWidth=0.2+rng()*1.3;
    c.beginPath(); c.moveTo(x-50,-20); c.bezierCurveTo(x+60,66,x+23,155,x+142,280); c.stroke();
  }
});
const floorTex = canvasTexture(512,512,(ctx) => {
  ctx.fillStyle='#c5ae96';
  ctx.fillRect(0,0,512,512);
});
const grain = (texture,source,crop,options) => photoSurface(texture,source,crop,options);
grain(oakTexture,'shelf',[.497,.407,.315,.039],{mirror:true,saturation:.60,brightness:1.16,opacity:.9});
grain(plasterTexture,'passage',[.702,.24,.099,.28],{mirror:true,saturation:.47,brightness:1.17,opacity:.6});
grain(marbleTexture,'bench',[.205,.704,.45,.198],{mirror:true,saturation:.48,brightness:1.07,opacity:.82});
grain(floorTex,'kitchen',[.642,.862,.172,.118],{mirror:true,saturation:.46,opacity:.56});
floorTex.wrapS=floorTex.wrapT=T.RepeatWrapping;
floorTex.repeat.set(7,12);

const panelOak = canvasTexture(512,512,(ctx)=>{
  ctx.fillStyle='#aa7955';
  ctx.fillRect(0,0,512,512);
});
grain(panelOak,'entrance',[.403,.662,.152,.171],{saturation:.60,brightness:.93,opacity:.82});
const panelPicture=mat(0xe7d0bb,{map:panelOak,roughness:.62});
const stainless = canvasTexture(512,256,(ctx)=>{
  const metal=ctx.createLinearGradient(0,0,512,256);
  metal.addColorStop(0,'#78726d'); metal.addColorStop(.45,'#b8b6ae'); metal.addColorStop(1,'#716c65');
  ctx.fillStyle=metal; ctx.fillRect(0,0,512,256);
});
grain(stainless,'oven',[.391,.065,.047,.167],{mirror:true,saturation:.25,brightness:1.21,opacity:.86});
const cabinetGlassArt=canvasTexture(512,256,(ctx)=>ctx.clearRect(0,0,512,256));
grain(cabinetGlassArt,'cabinet',[.024,.319,.195,.077],{saturation:.45,opacity:.51});
const street=canvasTexture(512,1024,(ctx)=>{
  ctx.fillStyle='#ddded3'; ctx.fillRect(0,0,512,1024);
});
grain(street,'entrance',[.007,.016,.057,.65],{saturation:.38,brightness:1.12});

const wood=mat(0xd8baa1,{map:oakTexture});
const darkWood=mat(0xab907c,{map:oakTexture});
const honeyWood=mat(0xf0cbaa,{map:oakTexture});
const walnut=mat(0x766153,{map:oakTexture});
const plaster=mat(0xffffff,{map:plasterTexture});
const ivory=mat(0xe4d4b8);
const warmWhite=mat(0xf4e4ce);
const creamStone=mat(0xf7f5ed,{map:marbleTexture,roughness:0.42});
const sage=mat(0x465847);
const sageLight=mat(0x66705a);
const brass=mat(0xbb8947,{metalness:0.48,roughness:0.36});
const copper=mat(0xbe7240,{metalness:0.48,roughness:0.44});
const steel=mat(0xe0d9d0,{map:stainless,metalness:0.32,roughness:0.29});
const black=mat(0x242523,{roughness:0.69});
const ceramic=mat(0xf4d9b3,{roughness:0.43});
const glass=mat(0xeefafb,{transparent:true,opacity:0.075,side:T.DoubleSide,depthWrite:false,roughness:0.23});
const sunPane=new T.MeshBasicMaterial({color:0xfff5dc,transparent:true,opacity:0.52,depthWrite:false,side:T.DoubleSide});
const coolPane=new T.MeshBasicMaterial({color:0xd9ead9,transparent:true,opacity:0.55,depthWrite:false,side:T.DoubleSide});
const bulb=new T.MeshBasicMaterial({color:0xffe6a3});
const flooring=mat(0xffffff,{map:floorTex,roughness:0.67});
const terra=[0xad775d,0xb98668,0xb37d61,0xc08c6e,0xaf7a60].map((c)=>mat(c));
const greens=[0x4b6344,0x65784d,0x87905a,0x3f5940,0x757746].map((c)=>mat(c,{side:T.DoubleSide}));
const linen=mat(0xb35b41);
const paleLinen=mat(0xe3c299);

function lettering(parent, text, x,y,z,w,h,{size=88, ink='#f8ddb0', bg, serif=true}={}) {
  const map=canvasTexture(1024,256,(ctx)=>{
    if (bg) { ctx.fillStyle=bg; ctx.fillRect(0,0,1024,256); }
    ctx.font=`${size}px ${serif ? 'Georgia, Songti SC, serif' : 'Arial, PingFang SC, sans-serif'}`;
    ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillStyle=ink;
    ctx.fillText(text,512,132,995);
  });
  const node=mesh(parent,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide}),x,y,z);
  node.castShadow=false;
  return node;
}

function trimFrame(parent,x,y,z,w,h,frame=wood, thickness=0.075) {
  for (const sign of [-1,1]) {
    box(parent,thickness,h,0.075,x+sign*w/2,y,z,frame);
    box(parent,w+thickness,thickness,0.075,x,y+sign*h/2,z,frame);
  }
}

function cabinet(parent,x,z,w,d,h,color=sage, doors=3) {
  const c=group(parent,x,0,z);
  box(c,w,h-0.10,d,0,(h-0.10)/2,0,color);
  box(c,w+0.06,0.11,d+0.065,0,0.10,0,walnut);
  box(c,w+0.12,0.09,d+0.12,0,h-0.045,0,creamStone);
  for(let i=0;i<doors;i++) {
    const center=(i-(doors-1)/2)*w/doors;
    box(c,w/doors-0.06,h-0.25,0.04,center,h/2,d/2,color);
    trimFrame(c,center,h/2,d/2+0.024,w/doors-0.17,h-0.33,color,0.034);
    box(c,0.13,0.034,0.06,center,h-0.21,d/2+0.06,brass);
  }
  return c;
}

function plant(parent,x,y,z,s=1) {
  const p=group(parent,x,y,z);
  p.scale.setScalar(s);
  lathe(p,[[0,0],[0.13,0],[0.16,0.035],[0.22,0.28],[0.23,0.31],[0.195,0.31],[0.184,0.27]],0,0,0,terra[1]);
  cylinder(p,0.186,0.157,0.03,0,0.275,0,walnut);
  for (let i=0;i<14;i++) {
    const angle=i*2.39, reach=0.17+rng()*0.27, height=0.4+rng()*0.53;
    const x=Math.sin(angle)*reach,z=Math.cos(angle)*reach;
    tube(p,[[0,0.25,0],[x*0.42,(height+0.23)*0.5,z*0.42],[x,height-0.06,z]],0.008,greens[0],5);
    const leaf=sphere(p,0.065+rng()*0.035,0.016,0.13+rng()*0.09,x,height,z,greens[i%greens.length],9);
    leaf.rotation.y=angle;
    leaf.rotation.x=0.5-rng();
  }
  return p;
}

function pendant(parent,x,y,z,height=0.75) {
  cylinder(parent,0.09,0.09,0.05,x,y,z,walnut);
  cylinder(parent,0.014,0.014,height,x,y-height/2,z,brass,10);
  lathe(parent,[[0.04,0.16],[0.082,0.12],[0.10,0.05],[0.18,-0.025],[0.245,-0.075],[0.244,-0.105],[0.227,-0.105],[0.218,-0.078]],x,y-height,z,copper);
  sphere(parent,0.075,0.047,0.075,x,y-height-.09,z,bulb,12).castShadow=false;
}

function windowSide(scene,z) {
  const w=2.1,h=2.64,x=-5.53,y=2.47;
  const frame=group(scene,x,y,z); frame.rotation.y=Math.PI/2;
  const outside=mesh(frame,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:street,color:0xe9e8e0}),0,0,-0.097);
  outside.castShadow=false;
  const pane=mesh(frame,new T.PlaneGeometry(w,h),coolPane,0,0,-0.075); pane.castShadow=false;
  const sky=mesh(frame,new T.PlaneGeometry(w,1.5),sunPane,0,0.58,-0.06); sky.castShadow=false;
  trimFrame(frame,0,0,0,w,h,darkWood,0.10);
  trimFrame(frame,0,0,0.036,w-0.20,h-0.22,ivory,0.035);
  box(frame,0.065,h,0.080,0,0,0,wood);
  box(frame,w,0.075,0.08,0,0.15,0,wood);
  box(frame,w+0.31,0.10,0.37,0,-h/2-0.058,0.13,wood);
  box(frame,w+0.12,0.07,0.14,0,h/2+0.11,0.045,walnut);
}

function shelf(parent, x,z,w,h, heights, base=0.85) {
  const root=group(parent,x,0,z);
  box(root,w,h-base,0.14,0,(base+h)/2,-0.25,darkWood);
  for (const end of [-1,1]) box(root,0.12,h-base+0.05,0.56,end*w/2,(base+h)/2,0,wood);
  for (const y of [...heights,h]) {
    box(root,w+0.09,0.078,0.62,0,y,0.022,wood);
    box(root,w+0.13,0.036,0.036,0,y+0.019,0.35,honeyWood);
  }
  return root;
}

function crock(parent,x,y,z,color=ceramic,s=1) {
  const p=group(parent,x,y,z);
  p.scale.setScalar(s);
  lathe(p,[[0,0],[0.12,0],[0.15,0.025],[0.175,0.105],[0.15,0.25],[0.102,0.29],[0.103,0.34],[0.083,0.34],[0.08,0.28]],0,0,0,color);
  return p;
}

function tray(parent,x,y,z,w=1,d=0.6,finish=walnut) {
  const root=group(parent,x,y,z);
  box(root,w,0.039,d,0,0.021,0,finish);
  for(const side of [-1,1]) {
    box(root,w,0.045,0.027,0,0.049,side*d/2,finish);
    box(root,0.027,0.045,d,side*w/2,0.049,0,finish);
  }
  return root;
}

function displayCase(scene) {
  const g=group(scene,-0.47,0,0.75);
  box(g,5.87,0.94,1.34,0,0.49,0,wood);
  box(g,5.98,0.10,1.42,0,0.07,0,darkWood);
  box(g,5.97,0.09,1.44,0,0.95,0,creamStone);
  box(g,5.87,0.062,1.31,0,1.025,0,wood);
  for (let i=0;i<4;i++) {
    const x=(i-1.5)*1.43;
    trimFrame(g,x,0.49,0.69,1.30,0.62,wood,0.041);
    box(g,1.22,0.55,0.018,x,0.49,0.686,panelPicture);
  }
  for (const x of [-2.91,0,2.91]) {
    for (const z of [-0.64,0.64]) box(g,0.036,1.03,0.040,x,1.565,z,brass);
  }
  for (const x of [-2.91,2.91]) {
    box(g,0.036,0.037,1.29,x,2.08,0,brass);
    box(g,0.018,1.01,1.27,x,1.565,0,glass).castShadow=false;
  }
  for (const y of [1.06,1.57,2.08]) box(g,5.85,0.036,0.039,0,y,0.645,brass);
  box(g,5.85,0.036,0.039,0,2.08,-0.645,brass);
  box(g,5.86,0.018,1.29,0,2.08,0,glass).castShadow=false;
  box(g,5.86,0.032,1.28,0,1.554,0,glass).castShadow=false;
  box(g,5.86,1.01,0.016,0,1.57,0.646,glass).castShadow=false;
  const reflections=mesh(g,new T.PlaneGeometry(5.84,.14),new T.MeshBasicMaterial({
    color:0xf9e6ce,map:cabinetGlassArt,transparent:true,opacity:.18,depthWrite:false,
  }),0,2.013,.657);
  reflections.castShadow=false;
  return recipes.map((recipe,i)=>{
    const display=group(g,i%2===0?-1.43:1.43,i<2?1.575:1.065,0.035);
    const board=tray(display,0,0,-0.025,2.48,0.95,honeyWood);
    box(board,2.38,0.013,0.84,0,0.052,0,warmWhite);
    const count=recipe.id==='baguette'?3:4;
    for(let n=0;n<count;n++) {
      const bread=makeBread(recipe,1,true);
      bread.scale.multiplyScalar(recipe.id==='baguette' ? .47 : .57);
      bread.position.set((n-(count-1)/2)*.53,0.062,(n%2)*.16-.10);
      bread.rotation.y=recipe.id==='baguette' ? -0.85 : (n-1.4)*0.20;
      display.add(bread);
    }
    const plaque=group(display,0,0.06,0.47);
    plaque.rotation.x=-0.24;
    box(plaque,0.61,0.129,0.045,0,0,0,walnut);
    lettering(plaque,['Croissant','Campagne','Baguette','Donut'][i],0,0.008,0.025,0.58,0.12,{size:140});
    return {root:display,label:recipe.name,type:'bread',id:recipe.id,hit:[2.47,.39,1.10],offset:[0,.23,.09],tag:[0,.19,.51]};
  });
}

function arch(scene) {
  const back=-3.10, openingX=3.59, radius=1.39, crown=2.43, wallH=4.40;
  box(scene,7.78,wallH,0.24,-1.72,wallH/2,back,plaster);
  box(scene,0.625,wallH,0.24,5.30,wallH/2,back,plaster);
  const shape=new T.Shape();
  shape.moveTo(-radius,wallH);
  shape.lineTo(-radius,crown);
  for(let i=0;i<=32;i++) {
    const a=Math.PI-i*Math.PI/32;
    shape.lineTo(radius*Math.cos(a),crown+radius*Math.sin(a));
  }
  shape.lineTo(radius,wallH); shape.closePath();
  mesh(scene,new T.ExtrudeGeometry(shape,{depth:0.24,bevelEnabled:false}),plaster,openingX,0,back-0.12);
  for(const s of [-1,1]) {
    box(scene,0.16,crown,0.31,openingX+s*radius,crown/2,back,wood);
    box(scene,0.25,0.32,0.36,openingX+s*radius,0.16,back,walnut);
  }
  const points=Array.from({length:29},(_,i)=>{
    const a=Math.PI-i*Math.PI/28; return [openingX+radius*Math.cos(a),crown+radius*Math.sin(a),back+0.135];
  });
  tube(scene,points,0.075,wood,10);
  box(scene,1.18,0.28,0.06,openingX,2.90,back+0.16,walnut);
  lettering(scene,'L’ATELIER',openingX,2.90,back+0.20,1.15,0.26,{size:152});
}

function wallDecor(scene) {
  const x=-1.35,z=-2.92;
  box(scene,3.32,0.68,0.085,x,3.43,z,sage);
  trimFrame(scene,x,3.43,z+0.04,3.30,0.67,walnut,0.057);
  lettering(scene,'BOULANGERIE',x,3.48,z+0.087,3.23,0.50,{size:122});
  lettering(scene,'P A I N   &   V I E N N O I S E R I E',x,3.23,z+0.088,2.1,0.16,{size:62,serif:false});
  const shelfUnit=shelf(scene,-1.26,-2.63,4.46,2.90,[1.11,1.82,2.38]);
  cabinet(scene,-1.26,-2.59,4.55,0.66,1.06,wood,5);
  for(let i=0;i<16;i++) {
    const recipe=recipes[i%recipes.length];
    const row=i<6?0:i<11?1:2;
    const y=[1.18,1.89,2.46][row], k=i-[0,6,11][row];
    const x=(k-2.25)*0.75;
    if ((row===2 && k%2===0) || (row===1 && k===3)) {
      crock(shelfUnit,x,y,0, k%2? ceramic : sageLight,1.05);
      continue;
    }
    const loaf=makeBread(recipe,1,true);
    loaf.scale.multiplyScalar(row===0?0.83:0.56);
    loaf.rotation.y=0.27+(i%4)*0.18;
    loaf.position.set(x,y,0.03);
    shelfUnit.add(loaf);
  }
  const menu=group(scene,-4.25,2.54,-2.90);
  box(menu,0.85,1.04,0.075,0,0,0,darkWood);
  box(menu,0.75,0.94,0.08,0,0,0.022,sage);
  ['CARTE','Croissant','Pain de campagne','Baguette','Donut au sucre'].forEach((name,i)=>{
    lettering(menu,name,0,0.34-i*0.16,0.066,0.71,0.16,{size:i===0?145:110});
  });
}

function cafe(scene) {
  const chairTop=mat(0x995535,{map:oakTexture});
  const seat=(x,z,turn)=>{
    const s=group(scene,x,0,z); s.rotation.y=turn;
    cylinder(s,0.25,0.24,0.075,0,0.52,0,chairTop);
    for(const i of [-1,1]) for(const j of [-1,1])
      box(s,0.045,0.49,0.045,i*0.14,0.25,j*0.14,walnut);
    tube(s,[[-0.17,0.51,-0.13],[-0.19,0.87,-0.16],[-0.09,0.99,-0.18],[0.09,0.99,-0.18],[0.19,0.87,-0.16],[0.17,0.51,-0.13]],0.026,chairTop);
  };
  const table=group(scene,4.24,0,4.08);
  cylinder(table,0.59,0.56,0.069,0,0.79,0,honeyWood);
  cylinder(table,0.055,0.088,0.74,0,0.37,0,walnut);
  cylinder(table,0.32,0.33,0.042,0,0.04,0,walnut);
  crock(table,0.14,0.82,0.06,ceramic,0.51);
  plant(table,-0.18,0.82,-0.08,0.37);
  seat(4.37,3.11,0.2);
  seat(4.06,5.05,3.05);
  plant(scene,4.78,0,-1.40,1.8);
}

function makeOven(scene) {
  const o=group(scene,3.90,0,-10.16);
  box(o,1.86,0.73,1.14,0,0.39,0,steel);
  box(o,1.69,0.60,0.045,0,0.40,0.598,black);
  box(o,1.48,0.039,0.085,0,0.65,0.65,steel);
  box(o,1.90,0.18,1.24,0,0.91,0,steel);
  box(o,1.90,0.21,1.24,0,1.84,0,steel);
  box(o,1.90,0.75,0.12,0,1.36,-0.55,black);
  for(const s of [-1,1]) {
    box(o,0.18,0.82,1.20,s*0.86,1.34,0,steel);
    box(o,0.056,0.78,1.07,s*0.752,1.36,-0.01,black);
    for(const y of [1.06,1.24,1.42]) box(o,0.10,0.026,1.01,s*0.70,y,0,brass);
  }
  box(o,1.62,0.034,1.06,0,1.005,0,black);
  box(o,1.62,0.034,1.06,0,1.73,0,black);
  box(o,0.44,0.112,0.035,0,1.86,0.632,black);
  const dial=lettering(o,'– – –',0,1.865,0.655,0.44,0.12,{size:130,ink:'#ffcf89',serif:false});
  const setTemperature=(value)=>{
    const texture=dial.material.map;
    const ctx=texture.image.getContext('2d');
    ctx.clearRect(0,0,1024,256);
    ctx.fillText(value ? `${value} °C` : '– – –',512,132,995);
    texture.needsUpdate=true;
  };
  for(const x of [-0.65,0.66]) {
    const knob=cylinder(o,0.061,0.061,0.054,x,1.856,0.646,brass);
    knob.rotation.x=Math.PI/2;
  }
  const door=group(o,0,1.002,0.627);
  for(const s of [-1,1]) box(door,0.105,0.74,0.084,s*0.82,0.365,0,black);
  for(const y of [0.025,0.734]) box(door,1.74,0.085,0.085,0,y,0,black);
  const doorGlass=box(door,1.55,0.659,0.024,0,0.374,0,mat(0x73654d,{transparent:true,opacity:0.30,depthWrite:false,metalness:0.15,roughness:0.22}));
  doorGlass.castShadow=false;
  for(const s of [-1,1]) box(door,0.048,0.048,0.09,s*0.65,0.66,0.07,brass);
  box(door,1.37,0.043,0.052,0,0.66,0.117,brass);
  sphere(o,0.051,0.038,0.046,0.67,1.59,-0.27,bulb).castShadow=false;
  const light=new T.PointLight(0xffab53,3.4,3.5,2);
  light.position.set(0.31,1.56,0.24); o.add(light);
  return {root:o,door,light,setTemperature};
}

function kitchen(scene) {
  const k=group(scene);
  box(k,11.05,4.4,0.23,0,2.2,-10.85,plaster);
  cabinet(k,-2.79,-10.14,4.73,0.95,0.94,wood,5);
  const shelving=shelf(k,-2.79,-10.19,4.77,2.89,[1.02,1.77,2.34]);
  box(shelving,4.86,0.19,0.08,0,2.99,0.30,walnut);
  lettering(shelving,'F A R I N E S     ·     É P I C E R I E',0,2.99,0.351,4.71,0.18,{size:94});
  for(let i=0;i<7;i++) {
    const x=(i-3)*0.62;
    if(i===6) plant(shelving,x,2.40,0.04,0.72);
    else crock(shelving,x,2.39,0.013,i%3===0?sageLight:ceramic,0.82+i%3*0.14);
  }
  const itemIds=[['flour','butter','egg','milk','water'],['sugar','salt','yeast','icing']];
  const items=itemIds.flatMap((row,j)=>row.map((id,i)=>{
    const x=(i-(row.length-1)/2)*0.81;
    const root=makeIngredient(id);
    root.position.set(x,j?1.811:1.064,0.10);
    root.scale.setScalar(1.19);
    shelving.add(root);
    const tag=group(shelving,x,j?1.79:1.04,0.369);
    box(tag,0.53,0.105,0.027,0,0,0,walnut);
    lettering(tag,ingredients[id].name,0,0,0.017,0.53,0.11,{size:150});
    return {root,type:'ingredient',id,label:ingredients[id].name,hit:[0.56,0.51,0.44],offset:[0,0.19,0]};
  }));
  const island=cabinet(k,-0.25,-6.7,3.86,1.82,1.02,wood,4);
  box(island,3.88,.91,.028,0,.467,.927,creamStone);
  for(const side of [-1,1]) box(island,.028,.91,1.82,side*1.96,.467,0,creamStone);
  for(const x of [-1.84,1.84]) for(const z of [-0.84,0.84]) box(island,0.15,0.94,0.15,x,0.50,z,walnut);
  box(island,1.17,0.03,0.53,-1.05,1.035,-0.35,linen).rotation.y=-0.08;
  const pin=cylinder(island,0.055,0.055,0.51,-1.12,1.103,-0.35,honeyWood);
  pin.rotation.z=1.47; pin.rotation.x=0.20;
  const bench=group(k,-0.25,1.054,-6.53);
  const bowl=lathe(bench,[[0,0],[0.15,0],[0.235,0.035],[0.32,0.13],[0.35,0.22],[0.366,0.235],[0.356,0.255],[0.332,0.25],[0.305,0.17],[0.245,0.09],[0.12,0.027],[0,0.027]],0,0,0,steel,48);
  bowl.visible=false;
  const mixFill=sphere(bench,0.08,0.030,0.075,0,0.04,0,mat(0xe7c89c));
  mixFill.visible=false;
  const pan=tray(bench,0,0,0,1.62,0.79,steel);
  pan.visible=false;
  const paper=box(pan,1.53,0.01,0.72,0,0.046,0,paleLinen);
  paper.rotation.y=0.014;
  const oven=makeOven(k);
  const rack=group(k,2.10,0,-10.05);
  for (const x of [-.78,.78]) for (const z of [-.42,.42]) box(rack,.075,1.88,.075,x,.94,z,wood);
  for (const y of [.17,.41,.65,.89,1.13,1.37,1.61,1.84]) {
    for (const x of [-.73,.73]) box(rack,.09,.045,.87,x,y,0,darkWood);
    if (y!==1.13) tray(rack,0,y,-.02,1.39,.77,steel);
  }
  const finish=group(rack,0,1.14,0);
  const finishSupport=tray(rack,0,1.10,-.02,1.46,.78,steel);
  finishSupport.scale.y=.70;
  cabinet(k,0.27,-10.12,1.63,.83,.93,wood,2);
  const window=group(k,.34,0,-10.67);
  mesh(window,new T.PlaneGeometry(1.72,1.58),sunPane,0,2.33,.015).castShadow=false;
  trimFrame(window,0,2.33,.07,1.74,1.60,ivory,.074);
  box(window,1.75,.055,.08,0,2.27,.08,ivory);
  box(window,.056,1.61,.08,0,2.33,.08,ivory);
  box(window,1.9,.08,.25,0,1.49,.13,creamStone);
  tube(k,[[.25,.94,-10.24],[.25,1.20,-10.24],[.25,1.29,-10.12],[.25,1.24,-9.99]],.026,steel);
  for(const [x,z] of [[-2.0,-6.5],[1.62,-6.5],[3.1,-9.55]]) pendant(k,x,4.35,z,1.0);
  for(const [x,y,z] of [[-2.7,3.1,-8.4],[2.7,3.1,-8.7]]) {
    const warm=new T.PointLight(0xffdbad,17,9,2);
    warm.position.set(x,y,z); k.add(warm);
  }
  return {items,bench,bowl,mixFill,pan,oven,finish};
}

function architecture(scene) {
  const floor=mesh(scene,new T.PlaneGeometry(11.08,19.1),flooring,0,0,-1.63);
  floor.rotation.x=-Math.PI/2;
  box(scene,11.1,0.16,19.1,0,4.43,-1.63,plaster).castShadow=false;
  const storefront=group(scene,0,0,7.88);
  for(const x of [-4.35,-2.13,0,2.13,4.35]) {
    box(storefront,.108,4.40,.18,x,2.2,0,wood);
  }
  box(storefront,11.05,.36,.21,0,4.22,0,plaster);
  box(storefront,11.05,.64,.21,0,.32,0,wood);
  box(storefront,11.05,.105,.21,0,3.44,0,darkWood);
  const frontGlass=box(storefront,11.03,3.32,.045,0,2.27,.09,sunPane);
  frontGlass.castShadow=false;
  const outdoors=mesh(scene,new T.PlaneGeometry(18,7),new T.MeshBasicMaterial({map:street,color:0xe9e0d3}),0,2.6,10.04);
  outdoors.rotation.y=Math.PI;
  outdoors.castShadow=false;
  for (const x of [-.19,.19]) box(storefront,.036,.45,.16,x,1.37,-.11,brass);
  box(scene,0.21,4.42,19.1,5.62,2.2,-1.63,plaster);
  const wallX=-5.65;
  for (const [z,d] of [[-7.23,7.23],[-2.03,0.70],[0.45,0.39],[3.17,0.60],[6.35,3.10]]) {
    box(scene,0.21,4.41,d,wallX,2.2,z,plaster);
  }
  for (const z of [-0.78,1.96,4.57]) {
    box(scene,0.21,1.16,2.13,wallX,0.58,z,plaster);
    box(scene,0.21,0.62,2.13,wallX,4.12,z,plaster);
    windowSide(scene,z);
  }
  for (const side of [-1,1]) {
    box(scene,0.19,0.84,18.45,side*5.51,0.42,-1.48,wood);
    box(scene,0.25,0.086,18.50,side*5.49,0.87,-1.48,wood);
    box(scene,0.27,0.12,18.50,side*5.49,0.06,-1.48,walnut);
    for(let i=0;i<31;i++) box(scene,0.042,0.75,0.03,side*5.40,0.44,-10.5+i*0.59,darkWood);
  }
  for (const z of [-9.57,-6.83,-3.24,-0.38,2.22,5.08,7.73]) box(scene,11.1,0.26,0.21,0,4.25,z,darkWood);
  for (const x of [-4.85,-1.73,1.39,4.49]) box(scene,0.17,0.11,18.95,x,4.34,-1.60,wood);
  arch(scene);
  wallDecor(scene);
  cafe(scene);
  for(const [x,z,s] of [[-4.84,2.64,1.48],[-4.91,-1.94,1.5],[-4.92,5.77,1.65]]) plant(scene,x,0,z,s);
  for(const [x,z] of [[-2.68,0.14],[-0.1,0.14],[2.54,0.14],[3.9,4.25],[-3.25,4.1]]) pendant(scene,x,4.24,z,1.04);
}

export const spawn = [0,1.69,6.63];

export function roomSection(x,z) {
  if(z>4.2) return 'entrance';
  if(z<-1.78 && z>-3.85 && x>2.32) return 'passage';
  if(z>-3.10) return 'display';
  if(z<-8.25 && x>2.96) return 'oven';
  if(z<-8.25 && x>1.18) return 'cooling';
  if(z<-7.65 && x<-.50) return 'ingredients';
  if(Math.abs(x+.25)<2.8 && z<-4.2) return 'bench';
  return 'kitchen';
}

const CAMERA_RADIUS = .25;
const bounds = [-5.40,5.39,-10.73,7.72];
// x min, x max, z min, z max, and the height of the solid surface.
const obstacles = [
  [-3.47,2.53,.024,1.48,1.99,'display'],
  [-5.50,2.29,-3.28,-2.93,4.4,'wall'],
  [4.89,5.51,-3.28,-2.93,4.4,'wall'],
  [-3.64,1.08,-2.99,-2.20,2.93,'furniture'],
  [-4.72,-3.79,-2.98,-2.74,3.0,'furniture'],
  [-2.25,1.75,-7.68,-5.72,1.03,'bench'],
  [-5.23,-.35,-10.61,-9.59,2.95,'ingredients'],
  [-.62,1.16,-10.62,-9.64,.94,'furniture'],
  [1.28,2.92,-10.55,-9.58,1.89,'cooling'],
  [2.92,4.89,-10.78,-9.41,1.96,'oven'],
  [3.65,4.83,3.49,4.67,.84,'table'],
  [4.07,4.65,2.82,3.41,1.0,'chair'],
  [3.76,4.36,4.76,5.34,1.0,'chair'],
  [-5.28,-4.40,2.21,3.08,1.66,'plant'],
  [-5.35,-4.47,-2.40,-1.49,1.70,'plant'],
  [-5.39,-4.46,5.31,6.23,1.83,'plant'],
  [4.30,5.27,-1.89,-.91,1.98,'plant'],
];
const doorArea = [3.02,4.78,-9.51,-8.79,1.17,'door'];

function hits(x,z,[minX,maxX,minZ,maxZ]) {
  const nearX=T.MathUtils.clamp(x,minX,maxX);
  const nearZ=T.MathUtils.clamp(z,minZ,maxZ);
  return (x-nearX)**2+(z-nearZ)**2<CAMERA_RADIUS**2;
}

export function canStand(x,z,openDoor=false) {
  const [minX,maxX,minZ,maxZ]=bounds;
  return x>=minX+CAMERA_RADIUS && x<=maxX-CAMERA_RADIUS && z>=minZ+CAMERA_RADIUS && z<=maxZ-CAMERA_RADIUS
    && !obstacles.some((obstacle)=>hits(x,z,obstacle)) && !(openDoor&&hits(x,z,doorArea));
}
export const doorClear=(x,z)=>!hits(x,z,doorArea);

const visibilityBoxes=obstacles.map(([xmin,xmax,zmin,zmax,h,id])=>({
  id, box:new T.Box3(new T.Vector3(xmin,0,zmin),new T.Vector3(xmax,h,zmax)),
}));
const sightHit=new T.Vector3();
export function clearSight(ray,length,fixture) {
  return !visibilityBoxes.some(({id,box})=>id!==fixture && ray.intersectBox(box,sightHit)
    && ray.origin.distanceTo(sightHit)<length-.045);
}

export function createShop() {
  const scene=new T.Scene();
  scene.background=new T.Color(0xf8e8cf);
  scene.fog=new T.Fog(0xe6cdb0,16,32);
  const sky=new T.HemisphereLight(0xfff4e5,0xc8ab92,1.78);
  scene.add(sky);
  const sun=new T.DirectionalLight(0xffead2,2.12);
  sun.position.set(-4.72,4.12,4.65); sun.target.position.set(1.35,0.5,-1.25);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-12,right:12,top:11,bottom:-11,near:0.25,far:31});
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.bias=-0.00045; sun.shadow.normalBias=0.035; sun.shadow.radius=2.5;
  scene.add(sun,sun.target);
  const fill=new T.PointLight(0xffefdd,22,13,2);
  fill.position.set(0.2,3.1,2.3);
  scene.add(fill);
  architecture(scene);
  const displays=displayCase(scene);
  return {scene,displays,...kitchen(scene)};
}
