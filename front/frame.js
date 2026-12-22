// 취향에 따라 달라지는 액자를 캔버스에 그린다.
// 말투는 틀의 모양과 재료, 직역·의역은 모서리 장식, 단위는 안쪽 눈금, 고어 느낌은 색과 낡기를 정한다.
// (호칭을 맡은 명패는 글자가 읽혀야 하므로 HTML로, 대명사를 맡은 두 가닥 줄은 CSS로 만든다.)

const PAD = 44; // 그림자와 튀어나온 장식 자리
const OVAL = 2.6; // 초타원 지수. 2면 타원, 커질수록 네모에 가깝다
const LIGHT = [-0.5, -0.866]; // 왼쪽 위에서 드는 빛

const RAMP = {
  gilt: { modern: ['#5f3a0c', '#c9962f', '#fff1bd'], antique: ['#3d3120', '#8f7a4c', '#d3c496'] },
  oval: { modern: ['#6a3d14', '#d6a546', '#fff4cf'], antique: ['#43331f', '#9a804c', '#d9c795'] },
  wood: { modern: ['#4a2814', '#94592f', '#d6a272'], antique: ['#2c2119', '#655040', '#9c876d'] },
};
const PAPER = { modern: ['#fdfcf7', '#efece1'], antique: ['#ead9ae', '#c9b17c'] };

// 틀의 단면: [너비 비율, 기울기]. 기울기가 +면 바깥을, -면 안쪽을 본다.
const PROFILE = {
  gilt: [[.05, 1], [.05, -.6], [.1, .9], [.1, .45], [.08, 0], [.08, -.5], [.05, -1], [.04, .9], [.22, -.28], [.05, .8], [.04, -.9], [.09, -.5], [.05, -1]],
  oval: [[.07, .9], [.13, .8], [.13, .4], [.13, 0], [.13, -.4], [.13, -.8], [.05, .7], [.13, -.35], [.1, -.9]],
  wood: [[.15, .8], [.55, .05], [.12, -.7], [.18, -.2]],
};

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function shade([dark, mid, light], v) { // v: -1(어둠) ~ 1(빛)
  const [a, b, t] = v < 0 ? [mid, dark, -v] : [mid, light, v];
  const A = hex(a), B = hex(b);
  return `rgb(${A.map((x, i) => Math.round(x + (B[i] - x) * Math.min(1, t))).join()})`;
}

function random(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}

/** 바깥에서 inset만큼 들어간 둘레의 점들 */
function ring(shape, W, H, inset) {
  if (shape !== 'oval') return [[inset, inset], [W - inset, inset], [W - inset, H - inset], [inset, H - inset]];
  const a = W / 2 - inset, b = H / 2 - inset, pts = [];
  for (let i = 0; i < 360; i++) {
    const t = (i / 360) * Math.PI * 2 - Math.PI * 0.75; // 왼쪽 위에서 출발
    const c = Math.cos(t), s = Math.sin(t);
    pts.push([W / 2 + a * Math.sign(c) * Math.abs(c) ** (2 / OVAL), H / 2 + b * Math.sign(s) * Math.abs(s) ** (2 / OVAL)]);
  }
  return pts;
}

function trace(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

/** 둘레를 따라 걷는 자. at(s)는 위치와 바깥쪽 법선을 돌려준다. */
function walker(pts) {
  const segs = []; let total = 0;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (len > 0) segs.push({ p, len, from: total, t: [(q[0] - p[0]) / len, (q[1] - p[1]) / len] });
    total += len;
  });
  return {
    total, segs,
    at(s) {
      s = ((s % total) + total) % total;
      const g = segs.find((k) => s <= k.from + k.len) ?? segs[segs.length - 1];
      const d = s - g.from;
      return { x: g.p[0] + g.t[0] * d, y: g.p[1] + g.t[1] * d, n: [g.t[1], -g.t[0]] };
    },
  };
}

function relief(ctx, ramp, width, draw, fill = false) {
  for (const [dx, dy, v] of [[1.3, 1.6, -0.95], [-0.9, -1, 0.95], [0, 0, 0.3]]) {
    ctx.save();
    ctx.translate(dx, dy);
    ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = ctx.fillStyle = shade(ramp, v);
    draw();
    if (fill) ctx.fill(); else ctx.stroke();
    ctx.restore();
  }
}

export function frameWidth(tone, W) {
  const small = W < 480;
  return { hasipsio: small ? 30 : 56, haeyo: small ? 24 : 46, banmal: small ? 13 : 20 }[tone];
}

/** 글이 잘리지 않고 들어갈 자리(액자 바깥 기준 여백) */
export function textInsets(taste, W, H) {
  const edge = frameWidth(taste.tone, W) + (W < 480 ? 16 : 24);
  if (taste.tone !== 'haeyo') return { x: edge + (W < 480 ? 12 : 30), y: edge + 8 };
  const lip = W < 480 ? 6 : 10, a = W / 2 - edge + lip, b = H / 2 - edge + lip, k = 0.8;
  return { x: W / 2 - a * k + 4, y: H / 2 - b * (1 - k ** OVAL) ** (1 / OVAL) };
}

export function drawFrame(canvas, taste, W, H) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = (W + PAD * 2) * dpr; canvas.height = (H + PAD * 2) * dpr;
  Object.assign(canvas.style, { width: `${W + PAD * 2}px`, height: `${H + PAD * 2}px`, left: `${-PAD}px`, top: `${-PAD}px` });
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr); ctx.translate(PAD, PAD);

  const kind = { hasipsio: 'gilt', haeyo: 'oval', banmal: 'wood' }[taste.tone];
  const shape = kind === 'oval' ? 'oval' : 'rect';
  const old = taste.era === 'antique';
  const ramp = RAMP[kind][taste.era];
  const fw = frameWidth(taste.tone, W);
  const lip = W < 480 ? 12 : 18;
  const rnd = random(1813);

  // 벽에 지는 그림자
  ctx.save();
  ctx.shadowColor = 'rgba(8,16,14,.55)'; ctx.shadowBlur = 26 * dpr; ctx.shadowOffsetX = 7 * dpr; ctx.shadowOffsetY = 14 * dpr;
  ctx.fillStyle = ramp[0]; trace(ctx, ring(shape, W, H, 1)); ctx.fill();
  ctx.restore();

  // 종이
  const [paper, paperEdge] = PAPER[taste.era];
  const inner = ring(shape, W, H, fw);
  const g = ctx.createRadialGradient(W / 2, H * .45, Math.min(W, H) * .25, W / 2, H / 2, Math.max(W, H) * .68);
  g.addColorStop(0, paper); g.addColorStop(1, paperEdge);
  ctx.save(); trace(ctx, inner); ctx.fillStyle = g; ctx.fill(); ctx.clip();
  if (old) {
    for (let i = 0; i < 46; i++) { // 습기 얼룩
      const x = rnd() * W, y = rnd() * H, r = 1 + rnd() ** 4 * 26;
      const s = ctx.createRadialGradient(x, y, 0, x, y, r);
      s.addColorStop(0, `rgba(120,78,28,${.06 + rnd() * .12})`); s.addColorStop(1, 'rgba(120,78,28,0)');
      ctx.fillStyle = s; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  ctx.restore();

  // 틀: 단면을 따라 띠를 쌓고, 면마다 빛을 받는 정도로 칠한다
  let at = 0;
  for (const [ratio, slope] of PROFILE[kind]) {
    const next = at + ratio * fw;
    const A = ring(shape, W, H, at), B = ring(shape, W, H, next);
    for (let i = 0; i < A.length; i++) {
      const j = (i + 1) % A.length;
      const len = Math.hypot(A[j][0] - A[i][0], A[j][1] - A[i][1]) || 1;
      const n = [(A[j][1] - A[i][1]) / len, -(A[j][0] - A[i][0]) / len];
      const lit = (n[0] * LIGHT[0] + n[1] * LIGHT[1]) * slope;
      ctx.fillStyle = ctx.strokeStyle = shade(ramp, lit * .95 + (1 - Math.abs(slope)) * .12);
      trace(ctx, [A[i], A[j], B[j], B[i]]);
      ctx.fill(); ctx.lineWidth = .6; ctx.stroke();
    }
    at = next;
  }

  // 표면: 나뭇결 또는 금박의 미세한 얼룩, 고풍이면 벗겨진 자리
  ctx.save();
  ctx.beginPath();
  for (const pts of [ring(shape, W, H, 0), inner]) { pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }
  ctx.clip('evenodd');
  if (kind === 'wood') {
    ctx.lineWidth = .7;
    for (const [w, h, flip] of [[W, H, false], [H, W, true]]) {
      for (const base of [0, h - fw]) for (let k = 0; k < fw * 1.1; k++) {
        ctx.strokeStyle = `rgba(35,16,6,${.08 + rnd() * .22})`;
        ctx.beginPath();
        const y0 = base + rnd() * fw, amp = rnd() * 1.6, phase = rnd() * 9, x0 = rnd() * w * .6, x1 = x0 + w * (.15 + rnd() * .5);
        for (let x = x0; x < x1; x += 14) { const y = y0 + Math.sin(x / 60 + phase) * amp; flip ? ctx.lineTo(y, x) : ctx.lineTo(x, y); }
        ctx.stroke();
      }
    }
  }
  if (old) {
    const walk = walker(ring(shape, W, H, fw / 2));
    for (let i = 0; i < 420; i++) {
      const p = walk.at(rnd() * walk.total), v = (rnd() - .5) * fw, r = .4 + rnd() ** 6 * 3.4;
      ctx.fillStyle = rnd() < .8 ? `rgba(40,24,14,${.12 + rnd() * .35})` : `rgba(112,62,38,${.15 + rnd() * .25})`;
      ctx.beginPath(); ctx.ellipse(p.x + p.n[0] * v, p.y + p.n[1] * v, r * (1 + rnd()), r, rnd() * 3, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(30,18,10,.4)'; ctx.lineWidth = .6;
    for (let i = 0; i < 70; i++) { // 마른 금
      const p = walk.at(rnd() * walk.total); let v = fw / 2;
      ctx.beginPath(); ctx.moveTo(p.x + p.n[0] * v, p.y + p.n[1] * v);
      const stop = v - fw * (.2 + rnd() * .8);
      while (v > stop) { v -= 3; ctx.lineTo(p.x + p.n[0] * v + (rnd() - .5) * 3, p.y + p.n[1] * v + (rnd() - .5) * 3); }
      ctx.stroke();
    }
  }
  ctx.restore();

  // 틀이 종이에 드리우는 그림자
  ctx.save(); trace(ctx, inner); ctx.clip();
  ctx.shadowColor = 'rgba(30,18,6,.6)'; ctx.shadowBlur = 12 * dpr; ctx.shadowOffsetX = 2 * dpr; ctx.shadowOffsetY = 4 * dpr;
  ctx.strokeStyle = ramp[0]; ctx.lineWidth = 2; trace(ctx, inner); ctx.stroke();
  ctx.restore();

  drawRuler(ctx, ring(shape, W, H, fw + 1), lip, taste.unit, old, shape);
  drawCorners(ctx, { shape, W, H, fw, ramp, style: taste.style });
}

// CSS에서 1인치는 96px, 1센티미터는 37.8px이다. 눈금도 그 길이를 따른다.
function drawRuler(ctx, pts, lip, unit, old, shape) {
  const metric = unit === 'metric';
  const step = metric ? 96 / 25.4 : 12, major = metric ? 10 : 8, half = major / 2;
  const walk = walker(pts);
  ctx.strokeStyle = ctx.fillStyle = old ? 'rgba(84,54,20,.75)' : 'rgba(74,66,48,.7)';
  ctx.font = `${lip * .5}px "Libre Caslon Text", serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const sides = shape === 'oval' ? [{ from: 0, len: walk.total }] : walk.segs;
  for (const side of sides) {
    const count = Math.floor((side.len - (shape === 'oval' ? step : lip)) / step);
    for (let i = shape === 'oval' ? 0 : Math.ceil(lip / step); i <= count; i++) {
      const { x, y, n } = walk.at(side.from + i * step);
      const long = i % major === 0, mid = i % half === 0;
      const len = lip * (long ? .5 : mid ? .36 : !metric && i % 2 === 0 ? .26 : .17);
      ctx.lineWidth = long ? 1 : .65;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - n[0] * len, y - n[1] * len); ctx.stroke();
      if (long && i) ctx.fillText(i / major, x - n[0] * lip * .82, y - n[1] * lip * .82);
    }
  }
}

function drawCorners(ctx, { shape, W, H, fw, ramp, style }) {
  const amp = Math.max(fw * .33, 7), arm = Math.min(W, H) * .2;
  const centre = ring(shape, W, H, fw * .5), walk = walker(centre);
  const starts = shape === 'oval' ? [0, 90, 180, 270].map((i) => walk.segs[i].from) : walk.segs.map((g) => g.from);
  const line = Math.max(1.6, fw * .06);
  // u: 모서리에서 둘레를 따라간 거리, v: 바깥쪽으로 나간 거리
  const pos = (s0, u, v) => { const p = walk.at(s0 + u); return [p.x + p.n[0] * v, p.y + p.n[1] * v]; };
  const path = (pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); };

  starts.forEach((s0, k) => {
    const [cx, cy] = shape === 'oval' ? pos(s0, 0, 0) : centre[k];
    const out = Math.atan2(cy - H / 2, cx - W / 2);
    const diag = shape === 'oval' ? out : [-2.356, -.785, .785, 2.356][k];
    for (const dir of [-1, 1]) {
      if (style === 'literal') { // 곧은 뇌문
        const p = amp * 2.3, n = Math.max(2, Math.floor(arm / p)), pts = [];
        for (let i = 0; i < n; i++) {
          const u = amp * 1.5 + i * p;
          for (const [du, v] of [[0, -1], [0, 1], [.74, 1], [.74, -.35], [.37, -.35], [.37, .3]]) pts.push(pos(s0, dir * (u + du * p), v * amp));
          pts.push(null, pos(s0, dir * u, -amp), pos(s0, dir * (u + p), -amp));
          if (i < n - 1) pts.push(null);
        }
        const runs = []; let run = [];
        for (const q of [...pts, null]) if (q) run.push(q); else { runs.push(run); run = []; }
        relief(ctx, ramp, line, () => { ctx.beginPath(); runs.forEach((r) => r.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))); });
      } else { // 덩굴
        const wave = amp * 4.6, taper = (u) => 1 - (u / arm) * .45;
        const stem = (u) => Math.sin((u / wave) * Math.PI * 2) * amp * .62 * taper(u);
        const pts = []; for (let u = amp * .8; u <= arm; u += 2) pts.push(pos(s0, dir * u, stem(u)));
        for (let a = 0; a < 8; a += .3) { const r = amp * .5 * (1 - a / 9); pts.push(pos(s0, dir * (arm + Math.sin(a) * r), stem(arm) + amp * .5 - Math.cos(a) * r)); }
        relief(ctx, ramp, line, () => path(pts));
        for (let q = 0, u = amp * 1.7; u < arm * .97; u += wave / 4, q++) {
          const s = q % 2 ? -1 : 1, size = amp * 1.15 * taper(u), v0 = stem(u), leaf = [];
          for (let t = 0; t <= 1; t += .1) leaf.push([t, Math.sin(t * Math.PI) ** .8 * .3]);
          const outline = [...leaf, ...leaf.slice().reverse().map(([t, w]) => [t, -w])]
            .map(([t, w]) => pos(s0, dir * (u + size * (t * .75 + w * .6 * s)), Math.max(-fw * .62, Math.min(fw * .62, v0 + s * size * (t * .8 - w * .6 * s)))));
          relief(ctx, ramp, 0, () => { path(outline); ctx.closePath(); }, true);
        }
      }
    }
    if (style === 'literal') { // 네모 매듭
      const r = amp * 1.25;
      for (const [q, w] of [[r, 0], [r * .62, line]]) relief(ctx, ramp, w, () => {
        ctx.beginPath();
        for (let i = 0; i < 4; i++) { const a = diag + Math.PI / 4 + (i * Math.PI) / 2; ctx.lineTo(cx + Math.cos(a) * q * 1.3, cy + Math.sin(a) * q * 1.3); }
        ctx.closePath();
      }, w === 0);
    } else { // 부채꼴 잎
      for (const da of [-1.25, 1.25, -.84, .84, -.42, .42, 0]) {
        const a = diag + da, len = amp * (2.1 - Math.abs(da) * .55), bx = cx - Math.cos(diag) * amp * .7, by = cy - Math.sin(diag) * amp * .7;
        relief(ctx, ramp, 0, () => {
          const x = bx + Math.cos(a) * len, y = by + Math.sin(a) * len, nx = -Math.sin(a) * amp * .42, ny = Math.cos(a) * amp * .42;
          ctx.beginPath(); ctx.moveTo(bx, by);
          ctx.quadraticCurveTo(bx + (x - bx) * .7 + nx, by + (y - by) * .7 + ny, x, y);
          ctx.quadraticCurveTo(bx + (x - bx) * .7 - nx, by + (y - by) * .7 - ny, bx, by);
        }, true);
      }
    }
  });
}
