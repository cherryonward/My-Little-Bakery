const start = [0, .05];
const doorway = [1.30, 7.44];
const speed = 1.64;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function smooth(value, min, max) {
  const t = clamp((value-min)/(max-min), 0, 1);
  return t*t*(3-2*t);
}

function canStand(x, z) {
  if (z < -.06 || z > 7.82) return false;
  if (z < 1.95 && (x < -.37 || x > .41)) return false;
  if (x < -.74 || x > 1.57) return false;
  return z < 3.62 || x > .78;
}

function zoneAt(x, z) {
  if (z >= 6.75 && x >= .85) return 'passage';
  if (z >= 2.65 && x <= .60) return 'display';
  return 'entrance';
}

function shotAt(x, z, current) {
  // A small overlap keeps the photographed angle stable when the player stops on a boundary.
  const alongAisle = current === 'passage' ? x >= .75 && z >= 2.58 : x >= .83 && z >= 2.76;
  if (alongAisle || z >= 3.62) return 'passage';
  const atCase = current === 'display' ? z >= 2.48 : z >= 2.65;
  return atCase ? 'display' : 'entrance';
}

const shotFraming = {
  entrance(x, z) {
    const approach = smooth(z, .05, 2.6);
    return [1 + .39*approach, .50 - .074*approach + x*.047, .50 + .012*approach];
  },
  display(x, z) {
    const approach = smooth(z, 2.48, 3.62);
    return [1.03 + .125*approach, .50 + (x+.18)*.090, .50 + .012*approach];
  },
  passage(x, z) {
    const approach = smooth(z, 4.15, 7.82);
    return [1.03 + .175*approach, .50 + (x-doorway[0])*.09, .50 + .018*approach];
  },
};

export function createFrontHall(stage, onZone, onPhoto) {
  const frame = document.createElement('div');
  frame.className = 'photo-frame front-hall';
  const photos = document.createElement('div');
  photos.className = 'front-hall-photos';
  const objects = document.createElement('div');
  objects.className = 'shot-objects';
  frame.append(photos, objects);

  const shots = new Map();
  const buttons = new Map();
  const movement = new Map();
  let x, z, yaw, pitch, zone, shotId, lastTime = 0, animation = 0, dirty = true, active = false;
  let lastShot = null;
  const observer = new ResizeObserver(()=>{ dirty = true; });

  function swapShot(nextId) {
    if (shotId === nextId) return;
    shots.get(lastShot)?.classList.remove('front-photo-previous');
    const previous = shots.get(shotId);
    const next = shots.get(nextId);
    previous?.classList.replace('front-photo-current', 'front-photo-previous');
    next.classList.remove('front-photo-previous');
    next.classList.add('front-photo-current');
    lastShot = shotId;
    shotId = nextId;
    frame.dataset.photo = shotId;
    onPhoto(next);
  }

  function compose(id, width, height, viewX, viewZ, turn, tilt) {
    const image = shots.get(id);
    const [zoom, centerX, centerY] = shotFraming[id](viewX,viewZ);
    const look = Math.max(Math.abs(turn)*.54, Math.abs(tilt)*.69);
    // Cover the frame at the photograph's native aspect ratio. Camera motion changes only
    // the crop and a single scale for both axes, so shelves and wall edges stay straight.
    const cover = Math.max(width/image.naturalWidth, height/image.naturalHeight);
    const scale = cover*Math.max(zoom, 1+look);
    const photoWidth = image.naturalWidth*scale, photoHeight = image.naturalHeight*scale;
    const left = clamp(width/2 - (centerX-turn*.23)*photoWidth, width-photoWidth, 0);
    const top = clamp(height/2 - (centerY-tilt*.27)*photoHeight, height-photoHeight, 0);
    image.style.width = `${photoWidth}px`;
    image.style.transform = `translate3d(${left}px,${top}px,0)`;
    return {left, top, width:photoWidth, height:photoHeight};
  }

  function projectButtons(crop) {
    const sizeX = objects.clientWidth, sizeY = objects.clientHeight;
    for (const [button,[u,v,w,h]] of buttons) {
      const left = crop.left + (u-w/2)*crop.width;
      const top = crop.top + (v-h/2)*crop.height;
      const width = w*crop.width, height = h*crop.height;
      button.hidden = left >= sizeX || left+width <= 0 || top >= sizeY || top+height <= 0;
      button.style.left = `${left+width/2}px`;
      button.style.top = `${top+height/2}px`;
      button.style.width = `${width}px`;
      button.style.height = `${height}px`;
    }
  }

  function render() {
    const width = frame.clientWidth, height = frame.clientHeight;
    if (!width || !height) return;
    swapShot(shotAt(x,z,shotId));
    if (lastShot) compose(lastShot,width,height,x,z,yaw,pitch);
    const crop = compose(shotId,width,height,x,z,yaw,pitch);
    if (shotId === 'display') projectButtons(crop);
  }

  function tick(now) {
    if (!active) return;
    const dt = Math.min(.05, (now-lastTime)/1000);
    lastTime = now;
    if (document.querySelector('dialog[open]')) movement.clear();
    const directions = new Set(movement.values());
    const forward = Number(directions.has('forward'))-Number(directions.has('back'));
    const side = Number(directions.has('right'))-Number(directions.has('left'));
    if (forward || side) {
      const pace = speed*dt/Math.hypot(forward,side);
      const nextX = x + (side*Math.cos(yaw)-forward*Math.sin(yaw))*pace;
      const nextZ = z + (forward*Math.cos(yaw)+side*Math.sin(yaw))*pace;
      if (canStand(nextX,z)) x = nextX;
      if (canStand(x,nextZ)) z = nextZ;
      const nextZone = zoneAt(x,z);
      if (zone !== nextZone) {
        zone = nextZone;
        onZone(zone);
      }
      dirty = true;
    }
    if (dirty) {
      dirty = false;
      render();
    }
    animation = requestAnimationFrame(tick);
  }

  return {
    frame, objects,
    prepare(widePhoto,displayPhoto,archPhoto) {
      for (const [id, image] of [['entrance',widePhoto],['display',displayPhoto],['passage',archPhoto]]) {
        image.className = 'front-photo';
        photos.append(image);
        shots.set(id,image);
      }
    },
    show(atDoor) {
      [x,z] = atDoor ? doorway : start;
      yaw = pitch = 0;
      zone = zoneAt(x,z);
      movement.clear();
      stage.append(frame);
      observer.observe(stage);
      active = true;
      render();
      lastTime = performance.now();
      animation = requestAnimationFrame(tick);
      return zone;
    },
    hide() {
      active = false;
      cancelAnimationFrame(animation);
      observer.disconnect();
      movement.clear();
      buttons.clear();
      shots.get(shotId)?.classList.remove('front-photo-current');
      shots.get(lastShot)?.classList.remove('front-photo-previous');
      shotId = lastShot = null;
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
    projectBread(button,bounds) {
      buttons.set(button,bounds);
      dirty = true;
    },
    clearBread() { buttons.clear(); },
  };
}
