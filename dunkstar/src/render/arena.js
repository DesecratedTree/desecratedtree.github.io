import { ARENA } from '../config.js';

const TAU = Math.PI * 2;

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Supplied Milky Way photo used as the arena backdrop. It is drawn cover-fit
// over the arena; the painted nebula below stays as the fallback for the
// frames before the image has decoded.
const backdrop = new Image();
let backdropReady = false;
backdrop.decoding = 'async';
backdrop.addEventListener('load', () => {
  backdropReady = true;
});
backdrop.src = './assets/background.jpg';

function drawBackdrop(ctx) {
  const iw = backdrop.naturalWidth;
  const ih = backdrop.naturalHeight;
  if (!backdropReady || !iw || !ih) return false;
  const scale = Math.max(ARENA.W / iw, ARENA.H / ih);
  const w = iw * scale;
  const h = ih * scale;
  ctx.drawImage(backdrop, (ARENA.W - w) / 2, (ARENA.H - h) / 2, w, h);
  return true;
}

function offscreen(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function makeStars(seed, count) {
  const c = offscreen(ARENA.W, ARENA.H);
  const g = c.getContext('2d');
  const rnd = mulberry32(seed);
  const colors = ['#ffffff', '#dff2ff', '#bfe4ff', '#ffeccd', '#a8ccff'];

  for (let i = 0; i < count; i++) {
    const x = rnd() * ARENA.W;
    const y = rnd() * ARENA.H;
    const r = 0.5 + Math.pow(rnd(), 2.4) * 1.9;
    const a = 0.32 + rnd() * 0.68;
    g.globalAlpha = a;
    g.fillStyle = colors[Math.floor(rnd() * colors.length)];
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();

    if (r > 1.25 && rnd() > 0.55) {
      g.globalAlpha = a * 0.28;
      g.strokeStyle = g.fillStyle;
      g.lineWidth = 0.7;
      g.beginPath();
      g.moveTo(x - r * 5, y);
      g.lineTo(x + r * 5, y);
      g.moveTo(x, y - r * 5);
      g.lineTo(x, y + r * 5);
      g.stroke();
    }
  }
  g.globalAlpha = 1;
  return c;
}

function makeNebula() {
  const c = offscreen(ARENA.W, ARENA.H);
  const g = c.getContext('2d');
  g.globalCompositeOperation = 'lighter';

  const blobs = [
    { x: ARENA.W * 0.12, y: ARENA.H * 0.3, r: ARENA.H * 0.58, color: 'rgba(58, 122, 220, 0.3)' },
    { x: ARENA.W * 0.55, y: ARENA.H * 0.22, r: ARENA.H * 0.5, color: 'rgba(140, 48, 168, 0.24)' },
    { x: ARENA.W * 0.86, y: ARENA.H * 0.14, r: ARENA.H * 0.45, color: 'rgba(26, 140, 190, 0.2)' },
    { x: ARENA.W * 0.72, y: ARENA.H * 0.82, r: ARENA.H * 0.52, color: 'rgba(180, 58, 118, 0.17)' },
    { x: ARENA.W * 0.3, y: ARENA.H * 0.58, r: ARENA.H * 0.68, color: 'rgba(44, 96, 178, 0.2)' },
  ];

  for (const b of blobs) {
    const grad = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    grad.addColorStop(0, b.color);
    grad.addColorStop(0.55, b.color.replace(/[\d.]+\)$/, '0.09)'));
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
  }

  g.globalCompositeOperation = 'source-over';
  return c;
}

function makeAsteroids() {
  const rnd = mulberry32(77);
  const list = [];
  for (let i = 0; i < 7; i++) {
    const points = [];
    const n = 8 + Math.floor(rnd() * 4);
    for (let p = 0; p < n; p++) {
      const a = (p / n) * TAU;
      const r = 0.6 + rnd() * 0.45;
      points.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
    list.push({
      // Stored as fractions so the belt still spans the arena after a resize.
      fx: rnd(),
      fy: 0.16 + rnd() * 0.66,
      scale: 12 + rnd() * 26,
      rot: rnd() * TAU,
      spin: (rnd() * 2 - 1) * 0.06,
      speed: (rnd() * 2 - 1) * 4.2,
      near: i % 3 === 0,
      points,
      crater: rnd(),
    });
  }
  return list;
}

function drawAsteroids(ctx, asteroids, time, near) {
  for (const a of asteroids) {
    if (a.near !== near) continue;
    let x = a.fx * ARENA.W + (time * a.speed) % (ARENA.W + 280);
    x = ((x + 140) % (ARENA.W + 280)) - 140;
    const y = a.fy * ARENA.H + Math.sin(time * 0.18 + a.rot) * 14;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a.rot + time * a.spin);
    ctx.scale(a.scale, a.scale);
    ctx.beginPath();
    a.points.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.fillStyle = near ? 'rgba(18, 34, 56, 0.95)' : 'rgba(12, 24, 42, 0.97)';
    ctx.fill();
    ctx.strokeStyle = near ? 'rgba(120, 200, 245, 0.4)' : 'rgba(105, 180, 230, 0.26)';
    ctx.lineWidth = 0.11;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-0.18, -0.1, 0.22 + a.crater * 0.15, 0, TAU);
    ctx.fillStyle = 'rgba(16, 32, 50, 0.9)';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-0.55, -0.35);
    ctx.lineTo(-0.2, -0.6);
    ctx.strokeStyle = 'rgba(150, 220, 255, 0.2)';
    ctx.lineWidth = 0.06;
    ctx.stroke();
    ctx.restore();
  }
}

export function createArenaRenderer() {
  const far = makeStars(3, 240);
  const near = makeStars(11, 110);
  const nebula = makeNebula();
  const asteroids = makeAsteroids();

  function draw(ctx, { time = 0, pointer = { x: 0, y: 0 } } = {}) {
    const px = pointer.x || 0;
    const py = pointer.y || 0;

    if (!drawBackdrop(ctx)) {
      ctx.fillStyle = '#060b19';
      ctx.fillRect(0, 0, ARENA.W, ARENA.H);

      // The nebula plate is painted once at the arena size it was built for;
      // stretching it keeps the fallback backdrop seamless after the arena is
      // re-sized to a new viewport shape.
      ctx.drawImage(nebula, 0, 0, ARENA.W, ARENA.H);
    }

    ctx.save();
    ctx.globalAlpha = 0.95;
    ctx.drawImage(far, px * 3 - 8, py * 2 - 8, ARENA.W + 16, ARENA.H + 16);
    ctx.restore();

    drawAsteroids(ctx, asteroids, time, false);

    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.drawImage(near, -px * 4 - 8, -py * 3 - 8, ARENA.W + 16, ARENA.H + 16);
    ctx.restore();

    drawAsteroids(ctx, asteroids, time, true);

    // distant orbital arc
    ctx.save();
    ctx.globalAlpha = 0.09;
    ctx.strokeStyle = '#6fdcff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(ARENA.W * 0.55, ARENA.H * 0.95, ARENA.W * 0.45, ARENA.H * 0.55, -0.12, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  return { draw };
}


