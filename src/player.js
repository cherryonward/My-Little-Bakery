import * as T from '../vendor/three.module.min.js';

const WALK_SPEED = 2.25;
const MOUSE_SENSITIVITY = 0.003;
const bindings = {
  KeyW: 'forward', ArrowUp: 'forward',
  KeyS: 'back', ArrowDown: 'back',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export function makePlayer({ viewport, camera, canStand, spawn, interact, hover }) {
  const canvas = viewport.querySelector('.game-canvas');
  const keys = new Set();
  const position = new T.Vector3(...spawn);
  const euler = new T.Euler(0, 0, 0, 'YXZ');
  const center = new T.Vector2();
  const pointer = new T.Vector2();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let pitch = -0.09;
  let yaw = 0;
  let stride = 0;
  let bob = 0;
  let mouseInView = false;
  let press = null;
  const locked = () => document.pointerLockElement === canvas;
  const covered = () => Boolean(document.querySelector('dialog[open]'));

  function updateCamera() {
    camera.position.copy(position);
    camera.position.y += bob;
    camera.quaternion.setFromEuler(euler.set(pitch, yaw, 0));
    camera.updateMatrixWorld();
  }

  function look(dx, dy) {
    yaw -= dx * MOUSE_SENSITIVITY;
    pitch = T.MathUtils.clamp(pitch - dy * MOUSE_SENSITIVITY, -1.27, 1.27);
    updateCamera();
  }

  function updatePointer(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) * 2 / rect.width - 1,
      1 - (event.clientY - rect.top) * 2 / rect.height);
    mouseInView = true;
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || covered()) return;
    if (locked()) { interact(center); return; }
    viewport.focus({preventScroll:true});
    canvas.setPointerCapture(event.pointerId);
    updatePointer(event);
    press = { x:event.clientX, y:event.clientY, travel:0 };
  });
  canvas.addEventListener('pointermove', (event) => {
    if (locked()) return;
    updatePointer(event);
    if (!press || covered()) return;
    const dx = event.clientX - press.x;
    const dy = event.clientY - press.y;
    press.travel += Math.hypot(dx, dy);
    if (press.travel > 4) look(dx, dy);
    press.x = event.clientX;
    press.y = event.clientY;
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!press) return;
    const click = press.travel <= 4;
    press = null;
    updatePointer(event);
    if (click && !covered()) interact(pointer);
  });
  canvas.addEventListener('lostpointercapture', () => { press = null; });
  canvas.addEventListener('pointerleave', () => { mouseInView = false; });
  document.addEventListener('mousemove', (event) => {
    if (locked() && !covered()) look(event.movementX, event.movementY);
  });
  document.addEventListener('pointerlockchange', () => {
    mouseInView = false;
    viewport.classList.toggle('locked', locked());
    document.querySelector('#look > span:last-child').textContent = locked() ? '退出鼠标环视' : '鼠标环视';
  });
  document.addEventListener('keydown', (event) => {
    if (covered() || event.ctrlKey || event.metaKey || event.altKey) return;
    if (bindings[event.code]) {
      event.preventDefault();
      keys.add(event.code);
    } else if (event.code === 'KeyE' && !event.repeat) {
      event.preventDefault();
      interact(locked() || !mouseInView ? center : pointer);
    }
  });
  document.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => { keys.clear(); press = null; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) keys.clear(); });
  updateCamera();

  function walk(dt) {
    const directions = new Set([...keys].map((code) => bindings[code]));
    const lateral = Number(directions.has('right')) - Number(directions.has('left'));
    const forward = Number(directions.has('forward')) - Number(directions.has('back'));
    if (!lateral && !forward) return 0;
    const speed = WALK_SPEED / Math.hypot(lateral, forward);
    const dx = (lateral * Math.cos(yaw) - forward * Math.sin(yaw)) * speed * dt;
    const dz = (-lateral * Math.sin(yaw) - forward * Math.cos(yaw)) * speed * dt;
    const startX = position.x, startZ = position.z;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.06));
    for (let i = 0; i < steps; i++) {
      if (canStand(position.x + dx / steps, position.z)) position.x += dx / steps;
      if (canStand(position.x, position.z + dz / steps)) position.z += dz / steps;
    }
    return Math.hypot(position.x - startX, position.z - startZ);
  }

  return {
    position,
    async toggleLock() {
      if (locked()) { document.exitPointerLock(); return; }
      if (!canvas.requestPointerLock) throw new Error('Pointer lock unavailable');
      viewport.focus({preventScroll:true});
      await canvas.requestPointerLock();
    },
    tick(dt) {
      if (covered()) keys.clear();
      const distance = walk(dt);
      stride += distance * 9.8;
      const targetBob = distance && !reducedMotion.matches ? Math.sin(stride) * 0.017 : 0;
      bob = T.MathUtils.damp(bob, targetBob, 23, dt);
      updateCamera();
      hover(covered() || press ? null : locked() ? center : mouseInView ? pointer : null);
    },
  };
}
