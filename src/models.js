import * as T from '../vendor/three.module.min.js';
import { ingredients } from './recipes.js';

export const mat = (color, options = {}) => new T.MeshStandardMaterial({ color, roughness: 0.7, ...options });
export const group = (parent, x = 0, y = 0, z = 0) => {
  const node = new T.Group();
  node.position.set(x,y,z);
  parent?.add(node);
  return node;
};

const boxes = new Map();
export function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const node = new T.Mesh(geometry, material);
  node.position.set(x, y, z);
  node.castShadow = true;
  node.receiveShadow = true;
  parent?.add(node);
  return node;
}
export function box(parent, w, h, d, x, y, z, material) {
  const key = [w,h,d].join(',');
  if (!boxes.has(key)) boxes.set(key,new T.BoxGeometry(w,h,d));
  return mesh(parent,boxes.get(key),material,x,y,z);
}
export function sphere(parent, rx, ry, rz, x, y, z, material, segments = 16) {
  const node = mesh(parent,new T.SphereGeometry(1,segments,12),material,x,y,z);
  node.scale.set(rx,ry,rz);
  return node;
}
export function lathe(parent, points, x,y,z, material, segments = 32) {
  return mesh(parent,new T.LatheGeometry(points.map(([r,h]) => new T.Vector2(r,h)),segments),material,x,y,z);
}
export function cylinder(parent, r1,r2,h,x,y,z,material,segments = 24) {
  return mesh(parent,new T.CylinderGeometry(r1,r2,h,segments),material,x,y,z);
}
export function tube(parent, points, radius, material, sides = 8) {
  const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  return mesh(parent,new T.TubeGeometry(path, Math.max(10,points.length * 4),radius,sides,false),material);
}
export function random(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function canvasTexture(w,h,draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'));
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const pores = canvasTexture(256,256,(ctx) => {
  const rng = random(11);
  ctx.fillStyle = '#aaa';
  ctx.fillRect(0,0,256,256);
  for (let i=0;i<7000;i++) {
    const light = Math.round(105+rng()*130);
    ctx.fillStyle = `rgb(${light},${light},${light})`;
    const r=rng()**3*2.3+0.2;
    ctx.beginPath();
    ctx.ellipse(rng()*256,rng()*256,r,r*0.65,rng()*6,0,Math.PI*2);
    ctx.fill();
  }
});
pores.colorSpace = T.NoColorSpace;
pores.wrapS = T.RepeatWrapping;

const TAU = Math.PI * 2;
const gaussian = (x,s) => Math.exp(-(x*x)/(s*s));

function breadSurface(id,u,v) {
  const t = 2*u-1, a = TAU*v;
  const top = Math.max(0,Math.sin(a));
  const wobble = Math.sin(t*25 + a*7) * Math.sin(a*9 - t*29);
  if (id === 'donut') {
    const b = TAU*u;
    const r = (0.187+0.010*Math.sin(5*b)+0.006*wobble)*(1+0.055*Math.sin(3*a+b));
    const ring = 0.305 + 0.009*Math.sin(3*b);
    return [(ring+r*Math.cos(a))*Math.cos(b),0.155+r*0.80*Math.sin(a),
      (ring+r*Math.cos(a))*Math.sin(b), 0.78+0.32*top-0.11*gaussian(Math.sin(a),0.18)+0.07*wobble];
  }
  if (id === 'croissant') {
    const bend = t * 1.22;
    const heart = Math.pow(Math.max(0,1-t*t),0.73);
    const folds = Math.sin((Math.abs(t)+0.027*Math.sin(a*2))*25+0.6*Math.cos(a));
    const flake = Math.sin(t*106 + Math.cos(a)*2.4);
    const ridge = 1+0.082*Math.tanh(folds*2.1)*Math.pow(Math.abs(t)+0.32,0.5)+0.022*wobble;
    const r = (0.25*heart+0.004)*ridge;
    const x = 0.62*Math.sin(bend);
    const z = 0.13-0.43*Math.cos(bend);
    return [x+Math.sin(bend)*r*Math.cos(a),0.005+r+0.98*r*Math.sin(a),
      z-Math.cos(bend)*r*Math.cos(a),0.76+top*0.24+folds*0.11+0.04*flake+0.045*wobble];
  }
  const loaf = id === 'sourdough';
  const envelope = Math.pow(Math.max(0,1-t*t),loaf ? 0.52 : 0.29);
  const scores = loaf ? [-0.15,0.19] : [-0.59,-0.29,0.01,0.31,0.61];
  const across = a-Math.PI/2;
  const shallow = scores.reduce((sum,s,i) => {
    const cut = t-s-across*(loaf ? (i===0 ? 0.38 : -0.30) : 0.12);
    return sum + gaussian(cut,loaf ? 0.048 : 0.046)*gaussian(across,loaf ? 0.63 : 0.60);
  },0);
  const flour = loaf ? Math.max(0, Math.sin(t*17+a*9)*Math.sin(a*16-t*9))*top : 0;
  const r = envelope*(1+0.011*wobble)+0.001;
  return [t*(loaf ? 0.54 : 0.97),r*((loaf ? 0.25 : 0.116)+(loaf ? 0.26 : 0.119)*Math.sin(a))
      -shallow*(loaf ? 0.061 : 0.041),r*Math.cos(a)*(loaf ? 0.46 : 0.15),
    0.65+top*0.19+0.22*flour+0.39*shallow+0.035*wobble,
    shallow*(loaf ? 0.041 : 0.030), flour];
}

const breadGeometry = new Map();
function geometryFor(id) {
  if (breadGeometry.has(id)) return breadGeometry.get(id);
  const world = [], opening = [], baked = [], raw = [], uv = [], indices = [];
  const columns = id === 'croissant' ? 108 : 92;
  const rows = 38;
  for (let i=0;i<=columns;i++) {
    for (let j=0;j<=rows;j++) {
      const u=i/columns, v=j/rows;
      const [x,y,z,shade,cut=0,flour=0] = breadSurface(id,u,v);
      world.push(x, y, z);
      opening.push(cut);
      const factor = 0.90+0.10*shade;
      raw.push(factor,factor,factor);
      baked.push(shade*1.1+flour*.1,shade*0.97+flour*.21,shade*0.87+flour*.34);
      uv.push(u*2,v);
      if (i<columns && j<rows) {
        const k=i*(rows+1)+j;
        if (id==='donut') indices.push(k,k+1,k+rows+1,k+1,k+rows+2,k+rows+1);
        else if (id==='croissant') indices.push(k,k+rows+1,k+1,k+1,k+rows+1,k+rows+2);
        else indices.push(k,k+1,k+rows+1,k+1,k+rows+2,k+rows+1);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position',new T.Float32BufferAttribute(world,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.computeVertexNormals();
  // The radial profiles are authored independently, so orient all surfaces outward.
  const middle = (Math.floor(columns*0.6)*(rows+1)+Math.round(rows/4));
  if (geometry.attributes.normal.getY(middle)<0) {
    for (let i=0;i<indices.length;i+=3) [indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
  }
  weldNormals(geometry,columns,rows,id==='donut');
  breadGeometry.set(id,{ geometry,raw,baked,opening,columns,rows });
  return breadGeometry.get(id);
}

function weldNormals(geometry,columns,rows,closed) {
  const normals=geometry.attributes.normal;
  const normal=new T.Vector3();
  const other=new T.Vector3();
  const join=(a,b)=>{
    normal.fromBufferAttribute(normals,a).add(other.fromBufferAttribute(normals,b)).normalize();
    normals.setXYZ(a,normal.x,normal.y,normal.z);
    normals.setXYZ(b,normal.x,normal.y,normal.z);
  };
  for(let i=0;i<=columns;i++) join(i*(rows+1),i*(rows+1)+rows);
  if(closed) for(let j=0;j<=rows;j++) join(j,columns*(rows+1)+j);
  normals.needsUpdate=true;
}

export function makeBread(recipe, progress = 1, isDisplay = false) {
  const base = geometryFor(recipe.id);
  const geometry = base.geometry.clone();
  const color = new T.Float32BufferAttribute(base.raw.slice(),3);
  geometry.setAttribute('color',color);
  const material = mat(0xffffff,{ vertexColors: true, bumpMap: pores, bumpScale: 0.013, roughness: 0.53 });
  const bread = mesh(null,geometry,material);
  const rawTone = new T.Color(0xf5dfad);
  const bakedTone = new T.Color(recipe.crust);
  let previous = -1;
  let lastOpening=-1;
  const sculpted=recipe.id==='sourdough'||recipe.id==='baguette';
  bread.userData.bake = (p) => {
    if (p === previous) return;
    previous = p;
    const rise = T.MathUtils.smoothstep(p,0,0.67);
    const toast = T.MathUtils.smoothstep(p,0.19,1);
    const baseSize = isDisplay ? 0.84 : 0.74;
    bread.scale.set(...recipe.size.map((value) => baseSize*(1+(value-1)*rise)));
    material.color.copy(rawTone).lerp(bakedTone,toast);
    material.roughness = 0.73 - 0.13*toast;
    if(sculpted && (Math.abs(rise-lastOpening)>0.045 || (rise===1&&lastOpening!==1))) {
      lastOpening=rise;
      const points=geometry.attributes.position;
      for(let i=0;i<points.count;i++) points.setY(i,base.geometry.attributes.position.getY(i)+base.opening[i]*(1-rise));
      points.needsUpdate=true;
      geometry.computeVertexNormals();
      weldNormals(geometry,base.columns,base.rows,false);
    }
    for (let i=0;i<color.array.length;i++) color.array[i] = T.MathUtils.lerp(base.raw[i],base.baked[i],toast);
    color.needsUpdate = true;
  };
  bread.userData.bake(progress);
  return bread;
}

const ivory = mat(0xf5e6d1);
const brass = mat(0xb7874e,{metalness:0.43,roughness:0.32});
const ceramic = mat(0xe9d6b9,{roughness:0.44});
const paleGlass = mat(0xe9f3eb,{transparent:true,opacity:0.24,roughness:0.16,depthWrite:false,side:T.DoubleSide});
const wicker = mat(0x9d6437);

export function makeIngredient(id) {
  const item = ingredients[id];
  const root = group(null);
  const contents = mat(item.color);
  switch (item.shape) {
    case 'bag': {
      lathe(root,[[0,0],[0.15,0],[0.182,0.04],[0.177,0.16],[0.154,0.29],[0.143,0.35],[0.166,0.37],[0.16,0.39],[0.126,0.39],[0.116,0.35]],0,0,0,ivory,13);
      sphere(root,0.133,0.038,0.133,0,0.365,0,contents);
      box(root,0.17,0.1,0.019,0,0.196,0.165,mat(0xa76942));
      break;
    }
    case 'brick':
      box(root,0.31,0.025,0.275,0,0.018,0,ceramic);
      box(root,0.24,0.09,0.15,0,0.076,0,contents).rotation.y = -0.13;
      box(root,0.19,0.014,0.145,0.01,0.13,0,mat(0xffdfa0)).rotation.y = -0.13;
      break;
    case 'eggs':
      lathe(root,[[0.06,0],[0.135,0.018],[0.17,0.082],[0.19,0.12]],0,0,0,wicker);
      for (let i=0;i<4;i++) {
        const egg=sphere(root,0.065,0.088,0.063,Math.cos(i*1.57)*0.086,0.127+0.014*(i%2),Math.sin(i*1.57)*0.086,contents);
        egg.rotation.z=(i-1.5)*0.23;
      }
      break;
    case 'bottle':
      lathe(root,[[0,0],[0.104,0],[0.119,0.024],[0.119,0.25],[0.087,0.31],[0.053,0.35],[0.053,0.415]],0,0,0,contents);
      cylinder(root,0.063,0.063,0.025,0,0.421,0,brass);
      break;
    case 'cup':
      lathe(root,[[0,0],[0.095,0],[0.123,0.25],[0.115,0.25],[0.09,0.018],[0,0.018]],0,0,0,paleGlass);
      cylinder(root,0.106,0.091,0.16,0,0.091,0,mat(item.color,{transparent:true,opacity:0.64}));
      tube(root,[[0.112,0.216,0],[0.19,0.212,0],[0.196,0.137,0],[0.11,0.075,0]],0.014,paleGlass);
      break;
    default:
      cylinder(root,0.123,0.135,0.177,0,0.097,0,contents);
      lathe(root,[[0.12,0],[0.141,0.021],[0.141,0.186],[0.12,0.222],[0.12,0.259]],0,0,0,paleGlass);
      cylinder(root,0.129,0.129,0.037,0,0.259,0,brass);
      box(root,0.16,0.082,0.009,0,0.111,0.139,ivory);
  }
  return root;
}
