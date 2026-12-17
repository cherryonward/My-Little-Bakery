const doorway = [-.35, .12];
const speed = 1.64;
const shelfEntry = { x:-1.30, z:1.97 };
const benchApproach = { left:-.50, right:1.10, z:2.40 };

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function canStand(x, z) {
  if (x < -2.35 || x > 1.55 || z < 0 || z > 3.05) return false;
  // The island projects farther into the aisle than the shelves beside it.
  return x < -1.1 || z < 2.88;
}

function stationAt(x, z, current) {
  if (x < (current === 'ingredients' ? -1.12 : shelfEntry.x) && z > (current === 'ingredients' ? 1.75 : shelfEntry.z)) return 'ingredients';
  if (x > (current === 'bench' ? -.84 : -.66) && x < 1.26 && z > (current === 'bench' ? 2.23 : 2.46)) return 'bench';
  return 'kitchen';
}

function stepTowardBench(x, z, pace) {
  const aisleX = clamp(x, benchApproach.left, benchApproach.right);
  if (x === aisleX) return [0, pace];
  // Clear the shelves before advancing up the island's central approach.
  const aisleZ = x < shelfEntry.x ? Math.max(z, shelfEntry.z-.06) : benchApproach.z;
  const dx = aisleX-x, dz = aisleZ-z;
  const fraction = Math.min(1, pace/Math.hypot(dx,dz));
  return [dx*fraction, dz*fraction];
}

const framing = {
  kitchen(x, z) { return [1 + .18*z/3.05, .5 + .045*x, .5 + .012*z]; },
  ingredients(x, z) { return [1.01 + .035*(z-1.75), .5 + .023*(x+1.72), .5]; },
  bench(x, z) { return [1.01 + .035*(z-2.23), .5 + .029*x, .5]; },
};

// Cover the milk bottles baked into these photos without editing the originals.
const milkRemoval = {
  kitchen: ['island-milk-overlay.png', 926, 710, 89],
  ingredients: ['shelf-milk-overlay.png', 2415, 643, 262],
};

export function createKitchen(stage, images, { onStation, canLeaveStation, onPhoto, readyForBench }) {
  const frame = document.createElement('div');
  frame.className = 'photo-frame kitchen-walk';
  const shots = new Map();
  for (const [id, source] of images) {
    const angle = document.createElement('div');
    angle.className = 'kitchen-angle';
    const photo = source.cloneNode();
    photo.className = 'kitchen-photo';
    const objects = document.createElement('div');
    objects.className = 'shot-objects';
    angle.append(photo);
    if (milkRemoval[id]) {
      const [file, left, top, width] = milkRemoval[id];
      const patch = new Image();
      patch.alt = '';
      patch.className = 'kitchen-photo-patch';
      patch.style.left = `${left/source.naturalWidth*100}%`;
      patch.style.top = `${top/source.naturalHeight*100}%`;
      patch.style.width = `${width/source.naturalWidth*100}%`;
      patch.src = `assets/kitchen/${file}`;
      angle.append(patch);
    }
    angle.append(objects);
    frame.append(angle);
    shots.set(id, { angle, photo, objects, source });
  }

  const movement = new Map();
  let [x, z] = doorway;
  let yaw = 0, pitch = 0, station, previous;
  let animation, lastTime, dirty = true;
  let blend;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const observer = new ResizeObserver(()=>{ dirty = true; });

  function compose(id, width, height) {
    const { angle, source } = shots.get(id);
    const [zoom, centerX, centerY] = framing[id](x,z);
    const look = Math.max(Math.abs(yaw)*.54, Math.abs(pitch)*.69);
    const cover = Math.max(width/source.naturalWidth, height/source.naturalHeight);
    const scale = cover*Math.max(zoom, 1+look);
    const photoWidth = source.naturalWidth*scale, photoHeight = source.naturalHeight*scale;
    const left = clamp(width/2 - (centerX-yaw*.23)*photoWidth, width-photoWidth, 0);
    const top = clamp(height/2 - (centerY-pitch*.27)*photoHeight, height-photoHeight, 0);
    angle.style.width = `${photoWidth}px`;
    angle.style.height = `${photoHeight}px`;
    angle.style.transform = `translate3d(${left}px,${top}px,0)`;
  }

  function render() {
    const width = frame.clientWidth, height = frame.clientHeight;
    if (!width || !height) return;
    if (previous) compose(previous,width,height);
    compose(station,width,height);
  }

  function showStation(next) {
    blend?.cancel();
    shots.get(previous)?.angle.classList.remove('kitchen-angle-previous');
    if (station) {
      const outgoing = shots.get(station).angle;
      outgoing.inert = true;
      outgoing.classList.replace('kitchen-angle-current','kitchen-angle-previous');
    }
    previous = station;
    station = next;
    const { angle, photo } = shots.get(station);
    angle.inert = false;
    angle.classList.add('kitchen-angle-current');
    if (previous && !reduced.matches) {
      blend = angle.animate([{ opacity:0 },{ opacity:1 }],{ duration:210, easing:'ease-out' });
    }
    frame.dataset.photo = station;
    onPhoto(photo);
  }

  function tick(now) {
    const dt = Math.min(.05, (now-lastTime)/1000);
    lastTime = now;
    if (document.querySelector('dialog[open]')) movement.clear();
    const directions = new Set(movement.values());
    const forward = Number(directions.has('forward'))-Number(directions.has('back'));
    const side = Number(directions.has('right'))-Number(directions.has('left'));
    if (forward || side) {
      const pace = speed*dt/Math.hypot(forward,side);
      const towardBench = station === 'kitchen' && forward === 1 && side === 0 && readyForBench();
      const [dx, dz] = towardBench ? stepTowardBench(x,z,pace) : [
        (side*Math.cos(yaw)-forward*Math.sin(yaw))*pace,
        (forward*Math.cos(yaw)+side*Math.sin(yaw))*pace,
      ];
      let nextX = x + dx;
      let nextZ = z + dz;
      if (!canStand(nextX,z)) nextX = x;
      if (!canStand(nextX,nextZ)) nextZ = z;
      const next = stationAt(nextX,nextZ,station);
      if (next === station || canLeaveStation()) {
        x = nextX;
        z = nextZ;
        if (next !== station) {
          showStation(next);
          onStation(next);
        }
        dirty = true;
      }
    }
    if (dirty) {
      dirty = false;
      render();
    }
    animation = requestAnimationFrame(tick);
  }

  return {
    frame,
    get objects() { return shots.get(station).objects; },
    enterBench() {
      movement.clear();
      x = 0;
      z = 2.50;
      yaw = pitch = 0;
      showStation('bench');
      render();
      onStation('bench');
    },
    setBenchPhoto(image) {
      const { photo, source } = shots.get('bench');
      const src = (image ?? source).src;
      if (photo.src === src) return;
      photo.src = src;
      if (station === 'bench') onPhoto(photo);
    },
    show(atDoor) {
      if (atDoor) {
        [x,z] = doorway;
        yaw = pitch = 0;
      }
      stage.append(frame);
      showStation(stationAt(x,z));
      render();
      observer.observe(stage);
      lastTime = performance.now();
      animation = requestAnimationFrame(tick);
      return station;
    },
    hide() {
      cancelAnimationFrame(animation);
      blend?.cancel();
      observer.disconnect();
      movement.clear();
      for (const { angle, objects } of shots.values()) {
        angle.classList.remove('kitchen-angle-current','kitchen-angle-previous');
        angle.inert = true;
        objects.replaceChildren();
      }
      station = previous = null;
      frame.remove();
    },
    press(key,direction) { movement.set(key,direction); },
    release(key) { movement.delete(key); },
    stop() { movement.clear(); },
    look(dx,dy) {
      yaw = clamp(yaw-dx*.0017,-.21,.21);
      pitch = clamp(pitch-dy*.0017,-.17,.13);
      dirty = true;
    },
  };
}
