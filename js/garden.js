// Background garden for Blümchen: a flower meadow swaying in the wind, kawaii faces, bows,
// drifting cherry blossom petals, butterflies by day and fireflies at night.
// Pure decoration (aria-hidden). Every task ticked off today grows one extra flower.
// The layout stays the same all day and changes every new day.

export const FLOWER_LEVELS = [['few', 'Dezent'], ['meadow', 'Wiese 🌷'], ['lots', 'Blumenmeer 🌸']];

const CFG = {
  // v: visible meadow height as share of the screen, min and max in px (above the tab bar)
  meadow: { v: [0.19, 125, 165], far: 17, mid: 22, near: 34, grass: 18, carpet: 26, grown: 16, face: 0.25, bows: 2, wall: false, drift: 5, bfly: 1, flies: 6, twinkle: 0 },
  lots: { v: [0.34, 200, 330], far: 10, mid: 14, near: 21, grass: 16, carpet: 16, grown: 28, face: 0.35, bows: 5, wall: true, drift: 14, bfly: 2, flies: 16, twinkle: 7 },
};

// Petal gradients: light at the base, colour at the tip
const PAL = {
  pink: ['#ffe0ee', '#ff6fae'],
  rose: ['#fff0f6', '#ffa3cb'],
  deep: ['#ffc9e0', '#e8458f'],
  lilac: ['#f4ecff', '#b48cff'],
  peach: ['#fff0e6', '#ff9f73'],
  coral: ['#ffe5ea', '#ff6f8f'],
  yellow: ['#fff8d6', '#ffc93c'],
  white: ['#ffffff', '#ffe3f0'],
  sky: ['#eef5ff', '#8fb6ff'],
};
const PALS = ['pink', 'pink', 'pink', 'rose', 'rose', 'deep', 'deep', 'lilac', 'lilac', 'peach', 'coral', 'yellow', 'white', 'sky'];
const BOWS = [['#ff7eb6', '#ffc2dc'], ['#e8458f', '#ff9cc6'], ['#b48cff', '#e3d4ff'], ['#ff8fa3', '#ffd0d8']];
const SUN = '#ffcf5a';
const FAR = ['blossom', 'blossom', 'daisy', 'daisy', 'daisy', 'star', 'star', 'pom', 'bud', 'lavender', 'tulip'];
const MID = ['blossom', 'blossom', 'blossom', 'daisy', 'daisy', 'tulip', 'tulip', 'star', 'pom', 'bud', 'lavender', 'heart'];
const NEAR = ['blossom', 'blossom', 'blossom', 'daisy', 'daisy', 'tulip', 'tulip', 'tulip', 'heart', 'star', 'pom', 'lavender', 'bud'];
const SHOWY = ['blossom', 'blossom', 'tulip', 'daisy', 'heart', 'star'];
const CARPET = ['daisy', 'daisy', 'blossom', 'blossom', 'star', 'pom', 'heart'];
const FACES = new Set(['blossom', 'daisy', 'heart', 'star']);

const f = (v) => Math.round(v * 10) / 10;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash(s) {
  let h = 2166136261;
  for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const any = (R, arr) => arr[Math.floor(R() * arr.length)];

function defsSVG() {
  let g = '';
  for (const [k, [a, b]] of Object.entries(PAL)) {
    g += `<linearGradient id="gp-${k}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
    g += `<linearGradient id="gt-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${b}"/><stop offset=".65" stop-color="${b}"/><stop offset="1" stop-color="${a}"/></linearGradient>`;
  }
  for (let i = 1; i <= 3; i += 1) {
    g += `<linearGradient id="gh-${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--hill-${i}a)"/><stop offset="1" style="stop-color:var(--hill-${i}b)"/></linearGradient>`;
  }
  g += '<linearGradient id="gw" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffc2dc"/><stop offset=".55" stop-color="#ff8cc0"/><stop offset="1" stop-color="#c9a7ff"/></linearGradient>';
  g += '<linearGradient id="gsak" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9cc6"/><stop offset="1" stop-color="#fff0f6"/></linearGradient>';
  return `<svg class="g-defs" width="0" height="0" aria-hidden="true" focusable="false"><defs>${g}</defs></svg>`;
}

// ---- Shapes ---------------------------------------------------------------------------------

function ring(n, rx, ry, d, fill, rot) {
  let s = '';
  for (let i = 0; i < n; i += 1) s += `<ellipse rx="${f(rx)}" ry="${f(ry)}" cy="${f(-d)}" transform="rotate(${f(rot + (360 / n) * i)})" fill="${fill}"/>`;
  return s;
}

function heartD(s) {
  return `M0 0C${f(-0.55 * s)} ${f(-0.3 * s)} ${f(-0.6 * s)} ${f(-0.85 * s)} ${f(-0.28 * s)} ${f(-0.97 * s)}`
    + `C${f(-0.12 * s)} ${f(-1.03 * s)} 0 ${f(-0.92 * s)} 0 ${f(-0.8 * s)}`
    + `C0 ${f(-0.92 * s)} ${f(0.12 * s)} ${f(-1.03 * s)} ${f(0.28 * s)} ${f(-0.97 * s)}`
    + `C${f(0.6 * s)} ${f(-0.85 * s)} ${f(0.55 * s)} ${f(-0.3 * s)} 0 0Z`;
}

/** Kawaii face for a flower core of radius c: shiny eyes (or happy arcs), smile, blush. */
function face(c, happy = false) {
  const ink = '#5a2148';
  const eyes = happy
    ? `<path d="M${f(-0.5 * c)} ${f(-0.02 * c)}q${f(0.16 * c)} ${f(-0.22 * c)} ${f(0.32 * c)} 0M${f(0.18 * c)} ${f(-0.02 * c)}q${f(0.16 * c)} ${f(-0.22 * c)} ${f(0.32 * c)} 0" stroke="${ink}" stroke-width="${f(0.09 * c)}" stroke-linecap="round" fill="none"/>`
    : `<circle cx="${f(-0.34 * c)}" cy="${f(-0.06 * c)}" r="${f(0.13 * c)}" fill="${ink}"/><circle cx="${f(0.34 * c)}" cy="${f(-0.06 * c)}" r="${f(0.13 * c)}" fill="${ink}"/>`
      + `<circle cx="${f(-0.3 * c)}" cy="${f(-0.11 * c)}" r="${f(0.05 * c)}" fill="#fff"/><circle cx="${f(0.38 * c)}" cy="${f(-0.11 * c)}" r="${f(0.05 * c)}" fill="#fff"/>`;
  return `${eyes}<path d="M${f(-0.14 * c)} ${f(0.2 * c)}q${f(0.14 * c)} ${f(0.16 * c)} ${f(0.28 * c)} 0" stroke="${ink}" stroke-width="${f(0.08 * c)}" stroke-linecap="round" fill="none"/>`
    + `<ellipse cx="${f(-0.6 * c)}" cy="${f(0.22 * c)}" rx="${f(0.2 * c)}" ry="${f(0.12 * c)}" fill="#ff7fae" opacity=".55"/>`
    + `<ellipse cx="${f(0.6 * c)}" cy="${f(0.22 * c)}" rx="${f(0.2 * c)}" ry="${f(0.12 * c)}" fill="#ff7fae" opacity=".55"/>`;
}

function core(r, withFace, colour = SUN) {
  if (withFace) return `<circle r="${f(r)}" fill="${colour}"/>${face(r)}`;
  return `<circle r="${f(r)}" fill="${colour}"/><circle r="${f(r * 0.4)}" cx="${f(-r * 0.28)}" cy="${f(-r * 0.28)}" fill="#fff" opacity=".6"/>`;
}

/** A ribbon bow, knot at 0,0, about 2s wide. */
export function bowShape(s, [ribbon, shine] = BOWS[0]) {
  const loop = `M0 0C${f(-0.35 * s)} ${f(-0.62 * s)} ${f(-1.08 * s)} ${f(-0.6 * s)} ${f(-1 * s)} ${f(0.02 * s)}C${f(-0.95 * s)} ${f(0.55 * s)} ${f(-0.35 * s)} ${f(0.5 * s)} 0 0Z`;
  const tail = `M${f(-0.06 * s)} ${f(0.1 * s)}L${f(-0.5 * s)} ${f(0.98 * s)}L${f(-0.26 * s)} ${f(0.86 * s)}L${f(-0.12 * s)} ${f(1.06 * s)}L${f(0.1 * s)} ${f(0.14 * s)}Z`;
  const gleam = `M${f(-0.28 * s)} ${f(-0.18 * s)}C${f(-0.5 * s)} ${f(-0.4 * s)} ${f(-0.8 * s)} ${f(-0.36 * s)} ${f(-0.82 * s)} ${f(-0.12 * s)}`;
  return `<path d="${tail}" fill="${ribbon}"/><path d="${tail}" fill="${ribbon}" transform="scale(-1 1)"/>`
    + `<path d="${loop}" fill="${ribbon}"/><path d="${loop}" fill="${ribbon}" transform="scale(-1 1)"/>`
    + `<path d="${gleam}" stroke="${shine}" stroke-width="${f(0.13 * s)}" stroke-linecap="round" fill="none"/>`
    + `<path d="${gleam}" stroke="${shine}" stroke-width="${f(0.13 * s)}" stroke-linecap="round" fill="none" transform="scale(-1 1)"/>`
    + `<ellipse rx="${f(0.24 * s)}" ry="${f(0.27 * s)}" fill="${ribbon}" stroke="${shine}" stroke-width="${f(0.06 * s)}"/>`;
}

/** Standalone bow icon for the UI (bloom card, pinned notes). */
export function bowSVG(cls = '') {
  return `<svg class="${cls}" viewBox="-12 -8 24 20" aria-hidden="true" focusable="false">${bowShape(10)}</svg>`;
}

const HEAD = {
  blossom: (r, p, R, fc) => ring(5, r * 0.5, r * 0.62, r * 0.56, `url(#gp-${p})`, R() * 72) + core(r * (fc ? 0.44 : 0.3), fc),
  daisy: (r, p, R, fc) => ring(14, r * 0.14, r * 0.5, r * 0.54, 'url(#gp-white)', R() * 25) + core(r * (fc ? 0.42 : 0.32), fc),
  star: (r, p, R, fc) => ring(6, r * 0.2, r * 0.52, r * 0.48, `url(#gp-${p})`, R() * 60) + core(r * (fc ? 0.4 : 0.2), fc, fc ? SUN : '#fff6d8'),
  heart: (r, p, R, fc) => {
    const rot = R() * 72;
    let s = '';
    for (let i = 0; i < 5; i += 1) s += `<path d="${heartD(r * 0.95)}" transform="rotate(${f(rot + i * 72)})" fill="url(#gp-${p})"/>`;
    return s + core(r * (fc ? 0.4 : 0.24), fc);
  },
  tulip: (r, p) => `<path d="M${f(-0.6 * r)} ${f(-0.95 * r)}C${f(-0.72 * r)} ${f(-0.38 * r)} ${f(-0.45 * r)} ${f(0.04 * r)} 0 ${f(0.04 * r)}`
    + `C${f(0.45 * r)} ${f(0.04 * r)} ${f(0.72 * r)} ${f(-0.38 * r)} ${f(0.6 * r)} ${f(-0.95 * r)}L${f(0.3 * r)} ${f(-0.66 * r)}L0 ${f(-1.08 * r)}L${f(-0.3 * r)} ${f(-0.66 * r)}Z" fill="url(#gt-${p})"/>`
    + `<path d="M${f(-0.28 * r)} ${f(-0.18 * r)}C${f(-0.32 * r)} ${f(-0.6 * r)} ${f(-0.1 * r)} ${f(-0.9 * r)} 0 ${f(-1.04 * r)}C${f(0.1 * r)} ${f(-0.9 * r)} ${f(0.32 * r)} ${f(-0.6 * r)} ${f(0.28 * r)} ${f(-0.18 * r)}Z" fill="#fff" opacity=".28"/>`,
  pom: (r, p, R) => {
    let s = `<circle r="${f(r * 0.62)}" fill="url(#gp-${p})"/>`;
    for (let i = 0; i < 7; i += 1) {
      const a = R() * Math.PI * 2;
      const d = R() * r * 0.42;
      s += `<circle r="${f(r * 0.11)}" cx="${f(Math.cos(a) * d)}" cy="${f(Math.sin(a) * d)}" fill="#fff" opacity=".7"/>`;
    }
    return s;
  },
  bud: (r, p) => {
    const sepal = `M0 ${f(0.1 * r)}C${f(-0.4 * r)} 0 ${f(-0.42 * r)} ${f(-0.4 * r)} ${f(-0.24 * r)} ${f(-0.56 * r)}C${f(-0.18 * r)} ${f(-0.28 * r)} ${f(-0.06 * r)} ${f(-0.08 * r)} 0 ${f(0.1 * r)}Z`;
    return `<path d="M0 ${f(0.1 * r)}C${f(-0.42 * r)} ${f(-0.12 * r)} ${f(-0.38 * r)} ${f(-0.78 * r)} 0 ${f(-1.1 * r)}C${f(0.38 * r)} ${f(-0.78 * r)} ${f(0.42 * r)} ${f(-0.12 * r)} 0 ${f(0.1 * r)}Z" fill="url(#gt-${p})"/>`
      + `<path class="leaf" d="${sepal}"/><path class="leaf" d="${sepal}" transform="scale(-1 1)"/>`;
  },
  lavender: (r) => {
    let s = '';
    for (let k = 0; k < 8; k += 1) {
      s += `<ellipse rx="${f(r * (0.2 - k * 0.012))}" ry="${f(r * 0.24)}" cx="${f((k % 2 ? 1 : -1) * r * 0.16)}" cy="${f(-k * r * 0.3)}" fill="url(#gp-lilac)"/>`;
    }
    return s;
  },
};

/** One flower: stem from 0,0 up to the head, leaves, optional bow on the stem. */
function plant(R, x, y, h, r, type, pal, { faceChance = 0, bow = false } = {}) {
  const hx = (R() - 0.5) * h * 0.3;
  const cy = -h * 0.55;
  const cx = hx * 0.15 + (R() - 0.5) * h * 0.22;
  let s = `<g transform="translate(${f(x)} ${f(y)})"><path class="stem" stroke-width="${f(Math.max(1.1, r * 0.15))}" d="M0 0Q${f(cx)} ${f(cy)} ${f(hx)} ${f(-h)}"/>`;
  const at = (t) => [2 * (1 - t) * t * cx + t * t * hx, 2 * (1 - t) * t * cy - t * t * h];
  const leaves = h > r * 3 ? (R() < 0.55 ? 2 : 1) : 0;
  const first = R() < 0.5 ? 1 : -1;
  for (let i = 0; i < leaves; i += 1) {
    const [px, py] = at(0.22 + R() * 0.3);
    const L = r * 0.9 + h * 0.1;
    s += `<path class="leaf" transform="translate(${f(px)} ${f(py)}) scale(${i ? -first : first} 1) rotate(${f(-20 - R() * 25)})" d="M0 0C${f(L * 0.3)} ${f(-L * 0.36)} ${f(L * 0.78)} ${f(-L * 0.3)} ${f(L)} 0C${f(L * 0.7)} ${f(L * 0.13)} ${f(L * 0.28)} ${f(L * 0.16)} 0 0Z"/>`;
  }
  if (bow) {
    const [px, py] = at(0.6);
    s += `<g transform="translate(${f(px)} ${f(py)}) rotate(${f((R() - 0.5) * 24)})">${bowShape(r * 0.85, any(R, BOWS))}</g>`;
  }
  const colour = type === 'daisy' ? 'white' : type === 'lavender' ? 'lilac' : pal;
  const withFace = FACES.has(type) && r >= 8 && R() < faceChance;
  return `${s}<g transform="translate(${f(hx)} ${f(-h)})">${HEAD[type](r, colour, R, withFace)}</g></g>`;
}

function tuft(R, x, y, h) {
  let d = '';
  for (let i = 0; i < 3; i += 1) {
    const lean = (i - 1) * h * 0.35 + (R() - 0.5) * h * 0.2;
    const bh = h * (0.7 + R() * 0.4);
    d += `M${f(x + (i - 1) * 2.2)} ${f(y)}q${f(lean * 0.2)} ${f(-bh * 0.6)} ${f(lean)} ${f(-bh)}`;
  }
  return `<path class="grass" d="${d}"/>`;
}

const sparkleD = (s) => `M0 ${f(-s)}Q0 0 ${f(s)} 0Q0 0 0 ${f(s)}Q0 0 ${f(-s)} 0Q0 0 0 ${f(-s)}Z`;
const sakuraD = 'M0 -10C5 -10 8 -4 6 2C4 7 1 9 0 10C-1 9 -4 7 -6 2C-8 -4 -5 -10 -1.2 -10L0 -7Z';

/** Small flowers, hearts, bows and sparkles scattered across the background (Blumenmeer). */
function wallHTML(R, W, top, bottom) {
  const n = clamp(Math.round((W * (bottom - top)) / 5200), 10, 130);
  let s = '';
  for (let i = 0; i < n; i += 1) {
    const x = f(R() * W);
    const y = f(top + R() * (bottom - top));
    const k = R();
    const c = PAL[any(R, PALS)][1];
    if (k < 0.45) {
      const r = 3 + R() * 5;
      s += `<g transform="translate(${x} ${y})" opacity="${f(0.5 + R() * 0.4)}">${ring(5, r * 0.5, r * 0.62, r * 0.56, c, R() * 72)}<circle r="${f(r * 0.28)}" fill="${SUN}"/></g>`;
    } else if (k < 0.62) {
      s += `<path transform="translate(${x} ${y}) rotate(${f((R() - 0.5) * 50)})" d="${heartD(4 + R() * 4)}" fill="${c}" opacity=".55"/>`;
    } else if (k < 0.72) {
      s += `<g transform="translate(${x} ${y}) rotate(${f((R() - 0.5) * 30)})" opacity=".7">${bowShape(4 + R() * 3, any(R, BOWS))}</g>`;
    } else if (k < 0.86) {
      s += `<path transform="translate(${x} ${y})" d="${sparkleD(3 + R() * 4)}" fill="${R() < 0.5 ? SUN : '#ff8cc0'}" opacity=".75"/>`;
    } else {
      s += `<path transform="translate(${x} ${y}) rotate(${f(R() * 360)}) scale(${f(0.35 + R() * 0.3)})" d="${sakuraD}" fill="url(#gsak)" opacity=".7"/>`;
    }
  }
  return s;
}

const BUTTERFLY = (() => {
  const upper = 'M0 -1C-4 -12 -17 -16 -18 -7C-19 -1 -10 2 0 0Z';
  const lower = 'M0 0C-7 2 -14 6 -12 11C-10 15 -3 10 0 2Z';
  const wing = `<g class="wing"><path d="${upper}" fill="url(#gw)"/><path d="${lower}" fill="url(#gw)"/><circle cx="-11" cy="-7" r="2.2" fill="#fff" opacity=".85"/><circle cx="-8" cy="8" r="1.4" fill="#fff" opacity=".8"/></g>`;
  return `<svg viewBox="-20 -16 40 32" aria-hidden="true" focusable="false">${wing}<g transform="scale(-1 1)">${wing}</g>`
    + '<ellipse rx="1.6" ry="7" cy="1" fill="#7a3a64"/><path d="M-.5 -6Q-3 -12 -5.5 -13M.5 -6Q3 -12 5.5 -13" stroke="#7a3a64" stroke-width="1" stroke-linecap="round" fill="none"/></svg>';
})();

// ---- Garden -----------------------------------------------------------------------------------

/**
 * root: the fixed #garden element. tabbar: covers the bottom of the meadow on phones.
 * wide: media query for the desktop layout (floating tab bar).
 */
export function createGarden(root, { tabbar, wide }) {
  document.body.insertAdjacentHTML('afterbegin', defsSVG());
  let level = '';
  let day = '';
  let target = 0;
  let shown = 0;
  let specs = [];
  let gw = null;
  let covered = 0;
  let built = { key: '', w: 0, h: 0 };

  function measureCovered() {
    if (wide.matches) covered = 0;
    else if (tabbar && tabbar.offsetHeight) covered = tabbar.offsetHeight;
    else if (!covered) covered = 84;
    return covered;
  }

  function paint(animate) {
    if (!gw) return;
    const n = Math.min(target, specs.length);
    while (shown > n) { gw.lastElementChild.remove(); shown -= 1; }
    let add = '';
    for (; shown < n; shown += 1) add += specs[shown](animate);
    if (add) gw.insertAdjacentHTML('beforeend', add);
  }

  function build() {
    const cfg = CFG[level];
    gw = null;
    if (!cfg) { root.innerHTML = ''; root.hidden = true; built = { key: '', w: 0, h: 0 }; return; }
    root.hidden = false;
    const W = Math.max(300, Math.round(root.clientWidth || window.innerWidth));
    const VH = Math.max(400, Math.round(root.clientHeight || window.innerHeight));
    const V = Math.round(clamp(VH * cfg.v[0], cfg.v[1], cfg.v[2]));
    const H = V + measureCovered();
    const R = rng(hash(`${day}|${level}`));
    const p = Array.from({ length: 6 }, () => R() * Math.PI * 2);
    const back = (x) => V * 0.3 + Math.sin(x / 170 + p[0]) * V * 0.07 + Math.sin(x / 63 + p[1]) * V * 0.02;
    const mid = (x) => V * 0.56 + Math.sin(x / 130 + p[2]) * V * 0.05 + Math.sin(x / 47 + p[3]) * V * 0.015;
    const front = (x) => V * 0.8 + Math.sin(x / 110 + p[4]) * V * 0.035 + Math.sin(x / 41 + p[5]) * V * 0.01;
    const hill = (fn, i) => {
      let d = `M-8 ${H}L-8 ${f(fn(-8))}`;
      for (let x = 0; x <= W + 8; x += 8) d += `L${x} ${f(fn(x))}`;
      return `<path d="${d}L${W + 8} ${H}Z" fill="url(#gh-${i})"/>`;
    };
    const scatter = (spacing, make) => {
      const groups = [[], []];
      let i = 0;
      for (let x = R() * spacing; x < W + spacing * 0.5; x += spacing * (0.5 + R())) { groups[i % 2].push(make(x)); i += 1; }
      return groups;
    };
    let bowsLeft = cfg.bows;
    const far = scatter(cfg.far, (x) => plant(R, x, back(x) + R() * V * 0.12, V * (0.09 + R() * 0.1), 3.6 + R() * 2.8, any(R, FAR), any(R, PALS)));
    const middle = scatter(cfg.mid, (x) => plant(R, x, mid(x) + R() * V * 0.12, V * (0.15 + R() * 0.14), 6 + R() * 4, any(R, MID), any(R, PALS), { faceChance: cfg.face * 0.5 }));
    const near = scatter(cfg.near, (x) => {
      const bow = bowsLeft > 0 && R() < 0.16;
      if (bow) bowsLeft -= 1;
      return plant(R, x, front(x) + R() * V * 0.2, V * (0.26 + R() * 0.24), 8.5 + R() * 5.5, any(R, NEAR), any(R, PALS), { faceChance: cfg.face, bow });
    });
    const grass = scatter(cfg.grass, (x) => tuft(R, x, front(x) + V * 0.08 + R() * V * 0.14, V * (0.08 + R() * 0.12)));
    // Low carpet of round flowers right in front, so the bottom is not only stems and grass
    const carpet = scatter(cfg.carpet, (x) => plant(R, x, V * (0.86 + R() * 0.16), V * (0.04 + R() * 0.1), 6 + R() * 4.5, any(R, CARPET), any(R, PALS), { faceChance: cfg.face * 0.6 }));

    // Flowers that grow for ticked-off tasks: fixed spots for the day, filled in random order
    const slots = Array.from({ length: cfg.grown }, (_, i) => i);
    for (let i = slots.length - 1; i > 0; i -= 1) { const j = Math.floor(R() * (i + 1)); [slots[i], slots[j]] = [slots[j], slots[i]]; }
    specs = slots.map((slot) => {
      const x = ((slot + 0.2 + R() * 0.6) / cfg.grown) * W;
      const y = front(x) + R() * V * 0.18;
      const body = plant(R, 0, 0, V * (0.3 + R() * 0.26), 10 + R() * 5, any(R, SHOWY), any(R, PALS), { faceChance: 0.5, bow: R() < 0.2 });
      return (isNew) => `<g transform="translate(${f(x)} ${f(y)})"><g class="gpop${isNew ? ' new' : ''}">${body}</g></g>`;
    });

    const svg = (cls, body, style = '') => `<svg class="${cls}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"${style ? ` style="${style}"` : ''}>${body}</svg>`;
    const sway = (cls, body, pivot, amp, dur, delay) => svg(`g-sway ${cls}`, body, `--pivot:${f(pivot)}px;--amp:${amp}deg;--wd:${dur}s;--wdl:${delay}s`);
    const top = VH - H;
    let html = '';
    if (cfg.wall) html += `<svg class="g-wall" viewBox="0 0 ${W} ${VH}" preserveAspectRatio="none">${wallHTML(R, W, 70, top + V * 0.3)}</svg>`;
    for (let i = 0; i < cfg.twinkle; i += 1) {
      html += `<span class="g-twinkle" style="left:${f(R() * 96)}%;top:${f(80 + R() * (top - 60))}px;--td:${f(2 + R() * 2.5)}s;--tdl:${f(-R() * 4)}s;--tc:${R() < 0.5 ? SUN : '#ff8cc0'}">✦</span>`;
    }
    html += `<div class="g-meadow" style="height:${H}px">`
      + svg('g-still', hill(back, 1))
      + sway('g-far', far[0].join('') + far[1].join(''), V * 0.36, 1.1, 7, -1)
      + svg('g-still', hill(mid, 2))
      + sway('', middle[0].join(''), V * 0.62, 1.6, 6, -2)
      + sway('', middle[1].join(''), V * 0.62, 1.4, 7.6, -5)
      + svg('g-still', hill(front, 3))
      + sway('', near[0].join('') + grass[0].join('') + carpet[0].join(''), V * 0.92, 2.2, 5.4, -1.5)
      + sway('', near[1].join('') + grass[1].join('') + carpet[1].join(''), V * 0.92, 2, 6.8, -4)
      + sway('g-grown', '<g class="gw"></g>', V * 0.92, 2.1, 5.8, -3)
      + '</div>';
    for (let i = 0; i < cfg.drift; i += 1) {
      const dur = 15 + R() * 14;
      html += `<span class="g-drift" style="--x0:${f(R() * 100 - 20)}vw;--dx:${f(12 + R() * 30)}vw;--dur:${f(dur)}s;--dl:${f(-R() * dur)}s">`
        + `<i style="--s:${f(9 + R() * 7)}px;--fd:${f(2.4 + R() * 2.2)}s"><svg viewBox="-8 -11 16 22"><path d="${sakuraD}" fill="url(#gsak)"/></svg></i></span>`;
    }
    for (let i = 0; i < cfg.bfly; i += 1) html += `<div class="g-bfly b${i + 1}">${BUTTERFLY}</div>`;
    for (let i = 0; i < cfg.flies; i += 1) {
      html += `<span class="g-fly" style="left:${f(R() * 100)}%;top:${f(top + V * (R() * 0.9 - 0.25))}px;--fd:${f(5 + R() * 6)}s;--fdl:${f(-R() * 9)}s;--mx:${f((R() - 0.5) * 70)}px;--my:${f(-12 - R() * 40)}px"></span>`;
    }
    root.style.setProperty('--mt', `${top}px`);
    root.innerHTML = html;
    gw = root.querySelector('.gw');
    shown = 0;
    built = { key: `${level}|${day}`, w: W, h: VH };
    paint(false);
  }

  /** level: few | meadow | lots; day: YYYY-MM-DD (new layout each day); grown: tasks done today. */
  function update(o) {
    const lv = CFG[o.level] ? o.level : 'few';
    const changed = lv !== level || o.day !== day;
    const animate = !changed && built.key !== '' && o.grown > target && document.visibilityState === 'visible';
    level = lv;
    day = o.day;
    target = Math.max(0, o.grown | 0);
    if (changed) build(); else paint(animate);
  }

  let timer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!built.key || document.body.classList.contains('typing')) return;
      const w = Math.round(root.clientWidth);
      const h = Math.round(root.clientHeight);
      if (Math.abs(w - built.w) > 4 || Math.abs(h - built.h) > 140) build();
    }, 250);
  });
  wide.addEventListener('change', () => { if (built.key) build(); });

  return { update };
}
