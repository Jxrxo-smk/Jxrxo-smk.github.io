const themeSwitch = document.querySelector(".theme-switch");
function syncTheme() {
  themeSwitch.setAttribute("aria-pressed", String(document.documentElement.dataset.theme === "dark"));
}
themeSwitch.addEventListener("click", () => {
  document.documentElement.dataset.theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  syncTheme();
});
syncTheme();
const prefersReducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const heroObject = document.querySelector(".hero-drone");
const heroVisual = document.querySelector(".hero-visual");
document.documentElement.classList.add("js-details");
document.querySelectorAll(".project-toggle").forEach((button) => {
  button.addEventListener("click", () => {
    const isOpen = button.getAttribute("aria-expanded") === "true";
    const details = document.getElementById(button.getAttribute("aria-controls"));
    button.setAttribute("aria-expanded", String(!isOpen));
    button.querySelector(".toggle-label").textContent = isOpen ? "Details anzeigen" : "Details schließen";
    button.querySelector("[aria-hidden]").textContent = isOpen ? "+" : "−";
    details.classList.toggle("open", !isOpen);
  });
});

// Both sequences use a fixed camera so motion stays legible while scrolling.
const serviceImage = document.querySelector(".aero-detail");
const serviceToggle = document.querySelector('[aria-controls="vtol-details"]');
function sequence(image, view, last, stride = 1) {
  const cache = new Map();
  let visible = 0;
  function prepare(index) {
    if (index < 0 || index > last || cache.has(index)) return;
    const next = new Image();
    next.src = `assets/aerofold-r16-satin/${view}-${index}.webp`;
    const entry = { image: next, ready: false };
    cache.set(index, entry);
    next.decode().then(() => {
      entry.ready = true;
    }).catch(() => { if (cache.get(index) === entry) cache.delete(index); });
  }
  function display(index) {
    if (visible !== index && cache.get(index)?.ready) {
      image.src = cache.get(index).image.src;
      visible = index;
    }
  }
  return (index, direction) => {
    for (const key of cache.keys()) {
      if (Math.abs(key - index) > 5 * stride) cache.delete(key);
    }
    prepare(index);
    display(index);
    for (let ahead = 1; ahead <= 4; ahead++) prepare(index + ahead * direction * stride);
    return visible === index;
  };
}
// Follow the scroll target between wheel events, presenting each decoded pose
// before advancing. A wheel notch can span the entire folding distance.
const flightStride = 3;
const showHero = sequence(heroObject, "hero", 96, flightStride);
const serviceStride = 3;
const showService = sequence(serviceImage, "detail", 144, serviceStride);
let flightFrame = 0;
let flightAnimation = 0;
let flightTarget = 0;
let lastFlightStep = 0;
function advanceFlight(now) {
  flightAnimation = 0;
  const direction = Math.sign(flightTarget - flightFrame);
  if (!direction) return;
  const next = flightFrame + direction * flightStride;
  if (now - lastFlightStep >= 12) {
    if (showHero(next, direction)) {
      flightFrame = next;
      lastFlightStep = now;
    }
  }
  if (flightFrame !== flightTarget) flightAnimation = requestAnimationFrame(advanceFlight);
}
function syncFlight() {
  if (!heroVisual || !heroObject || prefersReducedMotion) return;
  const visual = heroVisual.getBoundingClientRect();
  const center = window.scrollY + visual.top + visual.height / 2;
  const start = Math.max(0, center - window.innerHeight * .75);
  const distance = Math.min(120, window.innerHeight * .18);
  const travel = Math.min(1, Math.max(0, (window.scrollY - start) / distance));
  flightTarget = Math.round(travel * 96 / flightStride) * flightStride;
  if (!flightAnimation && flightFrame !== flightTarget) flightAnimation = requestAnimationFrame(advanceFlight);
}
if (heroObject && !prefersReducedMotion) showHero(0, 1);
window.addEventListener("scroll", syncFlight, { passive: true });
window.addEventListener("resize", syncFlight);
syncFlight();

let serviceFrame = 0;
let serviceAnimation = 0;
let serviceTarget = 0;
let serviceInView = true;
let lastServiceStep = 0;
function scheduleService() {
  if (!serviceAnimation && serviceFrame !== serviceTarget && (serviceInView || prefersReducedMotion))
    serviceAnimation = requestAnimationFrame(advanceService);
}
function advanceService(now) {
  serviceAnimation = 0;
  const direction = Math.sign(serviceTarget - serviceFrame);
  if (!direction || (!serviceInView && !prefersReducedMotion)) return;
  const next = prefersReducedMotion ? serviceTarget : serviceFrame + direction * serviceStride;
  if (now - lastServiceStep >= 14 && showService(next, direction)) {
    serviceFrame = next;
    lastServiceStep = now;
  }
  scheduleService();
}
if (serviceImage && "IntersectionObserver" in window) {
  new IntersectionObserver(([entry]) => {
    serviceInView = entry.isIntersecting;
    scheduleService();
  }).observe(serviceImage);
}
serviceToggle?.addEventListener("click", () => {
  const open = serviceToggle.getAttribute("aria-expanded") === "true";
  serviceTarget = open ? 144 : 0;
  serviceImage.alt = open ? "Taube R16 in Serviceansicht mit geöffneten Abdeckungen" : "Taube R16 im Reiseflug";
  scheduleService();
});

// Extract contours from each CAD frame, keeping the original image as a fallback.
function drawBlueprint(image) {
  const drawing = document.createElement('canvas');
  const ctx = drawing.getContext('2d', {willReadFrequently: true});
  if (!ctx) return;
  drawing.className = 'linework';
  drawing.setAttribute('aria-hidden', 'true');
  image.after(drawing);
  function trace() {
    const w = drawing.width = 1100;
    const h = drawing.height = Math.round(w * image.naturalHeight / image.naturalWidth);
    ctx.drawImage(image, 0, 0, w, h);
    const frame = ctx.getImageData(0, 0, w, h);
    const data = frame.data;
    const gray = new Uint8Array(w * h);
    for (let i = 0; i < gray.length; i++) gray[i] = data[4*i+1] * data[4*i+3] / 255;
    for (let i = w+1; i < gray.length-w-1; i++) {
      const edge = Math.abs(gray[i-1]-gray[i+1]) + Math.abs(gray[i-w]-gray[i+w]);
      data[4*i] = 220;
      data[4*i+1] = 249;
      data[4*i+2] = 255;
      data[4*i+3] = Math.min(255, edge * 8);
    }
    ctx.putImageData(frame, 0, 0);
    image.parentElement.classList.add('traced');
  }
  image.addEventListener('load',trace);
  if (image.complete && image.naturalWidth) trace();
}
if (heroObject) drawBlueprint(heroObject);
