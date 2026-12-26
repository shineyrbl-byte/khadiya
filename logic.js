// A drawing becomes a level. The colour of the chalk says what a doodle is.
export const W = 1000, H = 600, G = 1900, SPEED = 250, JUMP = 720, LIVES = 3;
export const PENS = { white: 'ground', blue: 'hero', green: 'goal', yellow: 'coin', red: 'danger', pink: 'spring' };
const box = (strokes) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const s of strokes) for (const [x, y] of s.pts) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return { x: a, y: b, w: c - a, h: d - b }; };
const near = (p, q, gap = 14) => p.x - gap < q.x + q.w && q.x - gap < p.x + p.w && p.y - gap < q.y + q.h && q.y - gap < p.y + p.h;
// Strokes of one colour that touch or nearly touch are one doodle.
export function group(strokes) {
  const out = []; for (const s of strokes) { let mine = { c: s.c, strokes: [s], ...box([s]) }; for (;;) { const i = out.findIndex((o) => o.c === s.c && near(o, mine)); if (i < 0) break; const o = out.splice(i, 1)[0], all = [...o.strokes, ...mine.strokes]; mine = { c: s.c, strokes: all, ...box(all) }; } out.push(mine); } return out;
}
export function simplify(pts, e = 2.5) {
  if (pts.length < 3) return pts; const [a, b] = [pts[0], pts.at(-1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let k = 0, far = 0;
  for (let i = 1; i < pts.length - 1; i++) { const p = pts[i], d = L < 1e-6 ? Math.hypot(p[0] - a[0], p[1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / L; if (d > far) { far = d; k = i; } }
  return far <= e ? [a, b] : [...simplify(pts.slice(0, k + 1), e).slice(0, -1), ...simplify(pts.slice(k), e)];
}
export function build(strokes) {
  const segs = [], objs = []; for (const s of strokes) if (s.c === 'white') { const p = simplify(s.pts); if (p.length === 1) p.push([p[0][0] + 1, p[0][1]]); for (let i = 1; i < p.length; i++) segs.push([...p[i - 1], ...p[i]]); }
  for (const o of group(strokes.filter((s) => s.c !== 'white'))) { let role = PENS[o.c]; if (role === 'danger') role = o.w > 90 && o.w > o.h * 1.8 ? 'spikes' : 'enemy'; objs.push({ ...o, role, cx: o.x + o.w / 2, cy: o.y + o.h / 2 }); }
  return { segs, objs };
}
export function problem(strokes) { const o = build(strokes).objs; if (!o.some((x) => x.role === 'hero')) return 'Draw a hero in blue.'; if (!o.some((x) => x.role === 'goal')) return 'Draw a finish in green.'; if (!strokes.some((s) => s.c === 'white')) return 'Draw some ground in white, or your hero will fall.'; return null; }
const body = (o) => { const r = Math.max(13, Math.min(26, Math.max(o.h, o.w) / 2)); return { o, x: o.cx, y: o.y + o.h - r, r, vx: 0, vy: 0, on: false, face: 1 }; };
export function start(strokes) {
  const { segs, objs } = build(strokes), h = objs.filter((o) => o.role === 'hero').sort((a, b) => b.w * b.h - a.w * a.h)[0], hero = body(h);
  return { segs, hero, home: [hero.x, hero.y], coyote: 0, press: 0, foes: objs.filter((o) => o.role === 'enemy').map((o) => ({ ...body(o), vx: -70, dead: 0 })), coins: objs.filter((o) => o.role === 'coin').map((o) => ({ o, got: false })), goals: objs.filter((o) => o.role === 'goal'), springs: objs.filter((o) => o.role === 'spring').map((o) => ({ o, t: 0 })), spikes: objs.filter((o) => o.role === 'spikes'), lives: LIVES, safe: 0, time: 0, end: null, events: [] };
}
function collide(b, segs) {
  b.on = false; b.wall = 0;
  for (let k = 0; k < 3; k++) for (const [x1, y1, x2, y2] of segs) {
    const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((b.x - x1) * dx + (b.y - y1) * dy) / L)) : 0, px = x1 + dx * t, py = y1 + dy * t; let nx = b.x - px, ny = b.y - py; const d = Math.hypot(nx, ny); if (d >= b.r || d < 1e-9) continue; nx /= d; ny /= d;
    if (ny < -0.55) { if (b.vy >= 0) { b.y = py - Math.sqrt(Math.max(0, b.r * b.r - (b.x - px) ** 2)); b.vy = 0; b.on = true; } } // walkable: stand, never slide
    else { b.x += nx * (b.r - d); b.y += ny * (b.r - d); const v = b.vx * nx + b.vy * ny; if (v < 0) { b.vx -= v * nx; b.vy -= v * ny; } if (Math.abs(nx) > 0.7) b.wall = Math.sign(nx); }
  }
}
function advance(b, dt, segs) { b.vy = Math.min(1100, b.vy + G * dt); const n = Math.max(1, Math.ceil((Math.hypot(b.vx, b.vy) * dt) / (b.r * 0.4))); let on = false, wall = 0; for (let i = 0; i < n; i++) { b.x += (b.vx * dt) / n; b.y += (b.vy * dt) / n; collide(b, segs); on ||= b.on; wall ||= b.wall; } b.on = on; b.wall = wall; }
const hits = (b, o, pad = 0) => { const x = Math.max(o.x + pad, Math.min(b.x, o.x + o.w - pad)), y = Math.max(o.y + pad, Math.min(b.y, o.y + o.h - pad)); return (b.x - x) ** 2 + (b.y - y) ** 2 < b.r * b.r; };
const floorAt = (segs, x, y, deep) => segs.some(([a, b, c, d]) => { if (Math.abs(c - a) < 1e-6 || x < Math.min(a, c) || x > Math.max(a, c)) return false; const f = b + ((d - b) * (x - a)) / (c - a); return f > y && f < y + deep; });
function hurt(s) { if (s.safe > 0) return; s.lives--; s.events.push('hurt'); if (s.lives <= 0) { s.end = 'lost'; return; } const h = s.hero; [h.x, h.y] = s.home; h.vx = h.vy = 0; s.safe = 1.2; }
export function step(s, dt, input) {
  s.events = []; if (s.end) return s; const h = s.hero; s.time += dt; s.safe = Math.max(0, s.safe - dt);
  const want = ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * SPEED, a = (h.on ? 2600 : 1700) * dt; h.vx += Math.max(-a, Math.min(a, want - h.vx)); if (want) h.face = Math.sign(want);
  s.press = input.jump && !s.held ? 0.12 : Math.max(0, s.press - dt); s.held = !!input.jump; s.coyote = h.on ? 0.1 : Math.max(0, s.coyote - dt);
  if (s.press > 0 && s.coyote > 0) { h.vy = -JUMP; s.press = s.coyote = 0; h.on = false; s.events.push('jump'); } if (!input.jump && h.vy < -300 && !s.boost) h.vy = -300; if (h.vy >= 0) s.boost = false;
  advance(h, dt, s.segs); h.x = Math.max(h.r, Math.min(W - h.r, h.x)); if (h.y > H + 60) hurt(s);
  for (const f of s.foes) { if (f.dead) { f.dead += dt; continue; } const dir = Math.sign(f.vx) || -1; advance(f, dt, s.segs); f.vx = dir * 70; if (f.wall && f.wall !== dir) f.vx = f.wall * 70; else if (f.on && !floorAt(s.segs, f.x + dir * (f.r + 4), f.y, f.r + 26)) f.vx = -dir * 70; if (f.x < f.r) f.vx = 70; if (f.x > W - f.r) f.vx = -70; f.face = Math.sign(f.vx); if (f.y > H + 80) f.dead = 9;
    if (Math.hypot(f.x - h.x, f.y - h.y) < f.r + h.r - 3) { if (h.vy > 60 && h.y < f.y - f.r * 0.35) { f.dead = 0.01; h.vy = -480; s.events.push('stomp'); } else hurt(s); } }
  for (const c of s.coins) if (!c.got && hits(h, c.o)) { c.got = true; s.events.push('coin'); }
  for (const p of s.springs) { p.t = Math.max(0, p.t - dt); if (h.vy > 0 && hits(h, p.o)) { h.vy = -1080; s.boost = true; p.t = 0.25; s.events.push('spring'); } }
  if (s.spikes.some((o) => hits(h, o, Math.min(8, o.h / 3)))) hurt(s);
  if (!s.end && s.goals.some((o) => hits(h, o))) { s.end = 'won'; s.events.push('won'); } return s;
}
// A level fits in a link: colour letter, then points in base 36.
const KEYS = { white: 'w', blue: 'b', green: 'g', yellow: 'y', red: 'r', pink: 'p' }, BACK = Object.fromEntries(Object.entries(KEYS).map(([k, v]) => [v, k])), two = (n, m) => Math.round(Math.max(0, Math.min(m, n))).toString(36).padStart(2, '0');
export const encode = (strokes) => strokes.map((s) => KEYS[s.c] + simplify(s.pts, 1.2).map(([x, y]) => two(x, W) + two(y, H)).join('')).join('.');
export function decode(text) { return String(text).slice(0, 60000).split('.').slice(0, 400).flatMap((t) => { const c = BACK[t[0]], n = t.slice(1).match(/[0-9a-z]{4}/g); if (!c || !n) return []; return [{ c, pts: n.map((q) => [Math.min(W, parseInt(q.slice(0, 2), 36)), Math.min(H, parseInt(q.slice(2), 36))]) }]; }); }
// Ready-made levels, drawn with small helpers.
const line = (c, ...p) => ({ c, pts: p }), ring = (c, x, y, r) => ({ c, pts: Array.from({ length: 13 }, (_, i) => [x + Math.cos((i / 12) * 6.283) * r, y + Math.sin((i / 12) * 6.283) * r]) });
const kid = (x, y) => [ring('blue', x, y - 33, 9), line('blue', [x, y - 24], [x, y - 10], [x - 8, y]), line('blue', [x, y - 10], [x + 8, y]), line('blue', [x - 10, y - 20], [x + 10, y - 20])];
const flag = (x, y) => [line('green', [x, y], [x, y - 62], [x + 34, y - 50], [x, y - 38])], bug = (x, y) => [ring('red', x, y - 15, 14), line('red', [x - 10, y - 32], [x - 5, y - 26]), line('red', [x + 10, y - 32], [x + 5, y - 26])], coin = (x, y) => ring('yellow', x, y, 10), spikes = (x, y, w) => line('red', ...Array.from({ length: Math.round(w / 12) + 1 }, (_, i) => [x + i * 12, y - (i % 2 ? 20 : 0)])), coil = (x, y) => line('pink', [x - 16, y], [x + 16, y - 6], [x - 16, y - 12], [x + 16, y - 18], [x - 16, y - 24], [x + 16, y - 24]);
export const LEVELS = [
  { name: 'First day', strokes: [line('white', [20, 500], [420, 500]), line('white', [520, 470], [980, 470]), ...kid(80, 498), coin(250, 460), coin(470, 400), coin(620, 430), ...bug(720, 468), ...flag(920, 468)] },
  { name: 'Ink mountain', strokes: [line('white', [20, 540], [250, 540], [420, 430], [520, 430]), spikes(526, 540, 132), line('white', [500, 542], [690, 542]), line('white', [660, 420], [800, 420]), line('white', [860, 340], [985, 340]), ...kid(70, 538), coin(335, 440), coin(590, 340), coin(730, 385), ...flag(930, 338)] },
  { name: 'Boing', strokes: [line('white', [20, 550], [560, 550]), coil(430, 548), line('white', [540, 300], [760, 300]), line('white', [820, 420], [980, 420]), ...bug(660, 298), ...bug(280, 548), ...kid(70, 548), coin(430, 380), coin(430, 300), coin(590, 262), ...flag(930, 418)] },
];
