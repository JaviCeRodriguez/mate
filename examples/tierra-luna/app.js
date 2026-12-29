const toggle = document.querySelector('#toggle');
const speed = document.querySelector('#speed');
const speedValue = document.querySelector('#speed-value');
const orbit = document.querySelector('.orbit');
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function setPaused(paused) {
  document.querySelector('.scene').classList.toggle('paused', paused);
  toggle.setAttribute('aria-pressed', String(paused));
  toggle.textContent = paused ? 'Reanudar órbita' : 'Pausar órbita';
}

function setSpeed(value) {
  const multiplier = Number(value);
  orbit.style.setProperty('--orbit-duration', `${24 / multiplier}s`);
  speedValue.value = `${multiplier}×`;
}

toggle.addEventListener('click', () => setPaused(toggle.getAttribute('aria-pressed') !== 'true'));
speed.addEventListener('input', () => setSpeed(speed.value));
setPaused(prefersReducedMotion);
setSpeed(speed.value);
