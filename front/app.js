import { SWITCHES, normalizeTaste, transmute, diffWords } from './engine.js';
import { SCENES } from './data/scenes.js';
import { drawFrame, textInsets } from './frame.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

const query = new URLSearchParams(location.search);
let taste = normalizeTaste(Object.fromEntries(query));
let scene = SCENES.find((s) => s.id === query.get('scene')) ?? SCENES[0];
let shown = null; // 지금 액자에 걸린 문단들
let request = 0;

// ── 스위치 ──
for (const s of SWITCHES) {
  const choices = el('div', { className: 'choices' }, ...s.options.map((o) => el('label', {},
    el('input', { type: 'radio', name: s.id, value: o.id, checked: taste[s.id] === o.id }),
    el('span', { textContent: o.label }))));
  $('switches').append(el('fieldset', {}, el('legend', {}, s.name, el('small', { textContent: s.part })), choices));
}
$('switches').addEventListener('change', (e) => {
  taste = { ...taste, [e.target.name]: e.target.value };
  update();
  if (e.target.name === 'unit' && !scene.hasUnits) say('이 장면에는 길이 단위가 나오지 않아 액자의 눈금만 바뀌었어요. 8장 진흙길 장면에서 글도 바뀌는 걸 볼 수 있어요.');
});

for (const s of SCENES) {
  const b = el('button', { type: 'button', textContent: s.label });
  b.dataset.scene = s.id;
  b.addEventListener('click', () => { if (scene !== s) { scene = s; shown = null; update(); } });
  $('scenes').append(b);
}

$('chance').addEventListener('click', () => {
  const before = JSON.stringify(taste);
  do for (const s of SWITCHES) taste[s.id] = s.options[Math.floor(Math.random() * s.options.length)].id;
  while (JSON.stringify(taste) === before);
  for (const s of SWITCHES) $('switches').elements[s.id].value = taste[s.id];
  update();
});

$('share').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(location.href); say('링크를 복사했어요. 받은 사람도 같은 취향, 같은 액자를 보게 돼요.'); }
  catch { say('복사하지 못했어요. 주소창의 주소를 복사해 주세요.'); }
});
$('both').addEventListener('change', (e) => document.body.classList.toggle('show-original', e.target.checked));

function say(message) { $('notice').textContent = message; }

// ── 그리기 ──
function update() {
  request++; // 기다리던 주문이 있으면 버린다
  setBusy(false);
  say('');
  history.replaceState(null, '', `?${new URLSearchParams({ scene: scene.id, ...taste })}`);
  for (const b of $('scenes').children) b.setAttribute('aria-pressed', b.dataset.scene === scene.id);
  hang(transmute(scene, taste));
}

/** 문단을 액자에 건다. 같은 장면에서 바뀐 말은 잠깐 물든다. */
function hang(lines) {
  const box = $('translation');
  const fresh = !shown;
  const keep = fresh ? null : anchor;
  box.replaceChildren(...lines.map((line, i) => {
    const p = el('p');
    const pieces = fresh || shown[i] === line ? [[line, false]] : diffWords(shown[i], line);
    pieces.forEach(([text, changed], k) => {
      if (k) p.append(' ');
      p.append(changed ? el('mark', { textContent: text }) : text);
    });
    p.append(el('span', { className: 'en', lang: 'en', textContent: scene.en[i] }));
    return p;
  }));
  shown = lines;
  if (fresh) {
    $('original').replaceChildren(el('h2', {}, 'PRIDE AND PREJUDICE.', el('br'), scene.chapter), ...scene.en.map((t) => el('p', { textContent: t })));
    $('original').scrollTop = 0;
  }
  document.body.classList.toggle('antique', taste.era === 'antique');
  const plaque = $('plaque');
  plaque.className = `plaque ${taste.honor === 'title' ? 'brass' : 'note'}`;
  plaque.textContent = scene.plaque[taste.honor];
  frame();
  anchor = keep ?? { i: 0, part: 0, start: true, end: false };
  goTo(box, anchor);
  if ($('original').offsetParent) goTo($('original'), anchor);
}

let drawn = '';
function frame() {
  const { clientWidth: W, clientHeight: H } = $('picture');
  const inset = textInsets(taste, W, H);
  Object.assign($('translation').style, { left: `${inset.x}px`, right: `${inset.x}px`, top: `${inset.y}px`, bottom: `${inset.y}px` });
  const key = [taste.tone, taste.style, taste.unit, taste.era, W, H].join();
  if (key === drawn) return;
  drawn = key;
  const next = el('canvas');
  drawFrame(next, taste, W, H);
  for (const old of $('canvases').children) { old.classList.add('leaving'); setTimeout(() => old.remove(), 520); }
  $('canvases').append(next);
}

// ── 원문과 번역을 같은 문단에 맞춘다 ──
function place(box) {
  const ps = [...box.querySelectorAll('p')], top = box.scrollTop + 30;
  let i = ps.findIndex((p) => p.offsetTop + p.offsetHeight > top);
  if (i < 0) i = ps.length - 1;
  return { i, part: Math.max(0, (top - ps[i].offsetTop) / ps[i].offsetHeight), start: box.scrollTop < 2, end: box.scrollTop + box.clientHeight >= box.scrollHeight - 2 };
}
function goTo(box, { i, part, start, end }) {
  const p = box.querySelectorAll('p')[i];
  box.scrollTop = start ? 0 : end ? box.scrollHeight : p.offsetTop + p.offsetHeight * part - 30;
}
let leader = $('translation');
let anchor = { i: 0, part: 0, start: true, end: false }; // 지금 읽는 자리
for (const [box, other] of [[$('translation'), $('original')], [$('original'), $('translation')]]) {
  for (const type of ['pointerenter', 'touchstart', 'wheel', 'focus']) box.addEventListener(type, () => { leader = box; }, { passive: true });
  box.addEventListener('scroll', () => {
    if (leader !== box) return;
    anchor = place(box);
    if (other.offsetParent) goTo(other, anchor);
  }, { passive: true });
}

// 창 크기가 바뀌거나 글꼴이 늦게 도착하면 줄이 밀리므로, 액자를 다시 그리고 읽던 자리로 돌아간다
function settle() {
  const at = anchor;
  frame();
  goTo($('translation'), at);
  if ($('original').offsetParent) goTo($('original'), at);
}
update();
new ResizeObserver(settle).observe($('picture'));
document.fonts?.addEventListener('loadingdone', () => { drawn = ''; settle(); });

// ── 한 줄 주문: 서버에 AI 열쇠가 있을 때만 열린다 ──
function setBusy(on) {
  $('order').querySelector('button').disabled = on;
  $('translation').classList.toggle('busy', on);
}
$('order').addEventListener('submit', async (e) => {
  e.preventDefault();
  const order = $('orderText').value.trim();
  if (!order) return say('어떤 느낌으로 바꿀지 한 줄로 적어 주세요.');
  const mine = ++request;
  setBusy(true);
  say('연성하는 중이에요. 1분쯤 걸릴 수 있어요.');
  try {
    const res = await fetch('api/transmute', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ scene: scene.id, taste, order }) });
    const data = await res.json();
    if (mine !== request) return;
    if (!res.ok) throw new Error(data.error);
    hang(data.lines);
    say(`“${order}” 주문대로 방금 연성했어요. 스위치를 바꾸면 미리 연성해 둔 판으로 돌아가요.`);
  } catch (err) {
    if (mine === request) say(err.message || '연성하지 못했어요. 잠시 뒤 다시 해 주세요.');
  } finally {
    if (mine === request) setBusy(false);
  }
});
fetch('api/status').then((r) => (r.ok ? r.json() : null)).then((s) => { $('order').hidden = !s?.live; }).catch(() => {});

