// The stick chooses direction only. All nonzero inputs have unit length,
// so keyboard and touch both use the engine's unchanged movement speed.
export function stickDirection(dx, dy, deadZone = 12) {
  const distance = Math.hypot(dx, dy);
  if (!Number.isFinite(distance) || distance <= deadZone) return {x: 0, y: 0};
  return {x: dx / distance, y: dy / distance};
}

export function createJoystick(element) {
  let pointer = null;
  let direction = {x: 0, y: 0};
  function reset() {
    const previous = pointer;
    pointer = null;
    direction = {x: 0, y: 0};
    element.style.setProperty('--stick-x', '0px');
    element.style.setProperty('--stick-y', '0px');
    element.classList.remove('engaged');
    if (previous !== null && element.hasPointerCapture(previous)) element.releasePointerCapture(previous);
  }
  function move(event) {
    if (event.pointerId !== pointer) return;
    event.preventDefault();
    const box = element.getBoundingClientRect();
    const dx = event.clientX - box.left - box.width / 2;
    const dy = event.clientY - box.top - box.height / 2;
    direction = stickDirection(dx, dy);
    const distance = Math.hypot(dx, dy);
    const travel = Math.min(distance, box.width * .29);
    element.style.setProperty('--stick-x', distance ? `${dx / distance * travel}px` : '0px');
    element.style.setProperty('--stick-y', distance ? `${dy / distance * travel}px` : '0px');
    element.classList.toggle('engaged', Boolean(direction.x || direction.y));
  }
  element.addEventListener('pointerdown', event => {
    // Accept a second finger when the first one is already on Jump.
    if (pointer !== null || event.button !== 0) return;
    pointer = event.pointerId;
    element.setPointerCapture(pointer);
    move(event);
  });
  element.addEventListener('pointermove', move);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    element.addEventListener(type, event => { if (event.pointerId === pointer) reset(); });
  }
  element.addEventListener('contextmenu', event => event.preventDefault());
  return {read: () => ({...direction}), reset};
}
