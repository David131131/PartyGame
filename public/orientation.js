// One rotation gate for the home screen and every stage of party setup/play.
(() => {
  const portrait = matchMedia('(orientation: portrait) and (max-width: 760px), (orientation: portrait) and (pointer: coarse) and (max-width: 1100px)');
  const gate = document.createElement('section');
  gate.className = 'rotation-gate';
  gate.hidden = true;
  gate.tabIndex = -1;
  gate.setAttribute('role', 'dialog');
  gate.setAttribute('aria-modal', 'true');
  gate.setAttribute('aria-labelledby', 'rotation-title');
  gate.innerHTML = `<div class="rotation-card"><img src="/title.webp" alt="Party Game" width="815" height="508"><div class="rotate-phone" aria-hidden="true">↻</div><h1 id="rotation-title">Turn your phone<br>sideways.</h1><p>A little more room for a big party.<br>Rotate to landscape to play.</p><small>If a round has started, it keeps running while you rotate.</small></div>`;
  document.body.append(gate);
  let previousFocus;
  const blocked = new Map();
  function update() {
    const locked = portrait.matches;
    document.body.classList.toggle('portrait-blocked', locked);
    gate.hidden = !locked;
    if (locked) {
      previousFocus = document.activeElement;
      for (const element of document.body.children) {
        if (element === gate || ['SCRIPT', 'LINK', 'STYLE'].includes(element.tagName)) continue;
        blocked.set(element, element.inert);
        element.inert = true;
      }
      gate.focus({preventScroll: true});
    } else {
      for (const [element, inert] of blocked) element.inert = inert;
      blocked.clear();
      if (previousFocus?.isConnected) previousFocus.focus({preventScroll: true});
    }
    window.dispatchEvent(new Event('party-orientation-change'));
  }
  portrait.addEventListener('change', update);
  update();
})();
