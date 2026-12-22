import { SWITCHES, normalizeTaste, transmute, diffWords } from './engine.js';
import { SCENES } from './data/scenes.js';
import { createPicture, el } from './picture.js';
import { createWorkshop } from './workshop.js';
import { createExhibit } from './exhibit.js';
import { decodeWork } from './share.js';
import { openHall } from './hall.js';
import { createRefusal } from './refusal.js';
import { API_BASE } from './config.js';
import { FULL_URL, isTrial, isOpen, secondsToOpen, countdown } from './edition.js';
import { server, ready } from './api.js';

const $ = (id) => document.getElementById(id);
const say = (message) => { $('notice').textContent = message; };

const query = new URLSearchParams(location.search);
let taste = normalizeTaste(Object.fromEntries(query));
let scene = SCENES.find((s) => s.id === query.get('scene')) ?? SCENES[0];
let mode = ['work', 'hall'].includes(query.get('mode')) ? query.get('mode') : 'look';
let shown = null; // 지금 액자에 걸린 문단들

const picture = createPicture($('picture'));
const exhibit = createExhibit({ onBack: () => setMode('work'), onMine: () => { history.replaceState(null, '', location.pathname); setMode('work'); }, onHall: () => setMode('hall') });
const workshop = createWorkshop({ say, onDone: (work) => { setMode('exhibit'); exhibit.open(work, true); }, onRefused: (attempt) => { refusal.refuse(attempt); setMode('refusal'); } });
const refusal = createRefusal({ onReturn: (id) => {
  scene = SCENES.find((s) => s.id === id) ?? scene; shown = null;
  setMode('work');
  say('편지를 두 번 읽고 마음을 조금 고쳐먹었다고 합니다. 하던 폭부터 천천히 이어 가세요.');
} });

// ── 스위치: 구경할 때와 연성할 때 함께 쓴다 ──
for (const s of SWITCHES) {
  const choices = el('div', { className: 'choices' }, ...s.options.map((o) => el('label', {},
    el('input', { type: 'radio', name: s.id, value: o.id }), el('span', { textContent: o.label }))));
  $('switches').append(el('fieldset', {}, el('legend', {}, s.name, el('small', { textContent: s.part })), choices));
}
function showSwitches(values) {
  for (const input of $('switches').querySelectorAll('input')) input.checked = values[input.name] === input.value;
}
$('switches').addEventListener('change', (e) => {
  if (mode === 'work') return workshop.choose(e.target.name, e.target.value);
  taste = { ...taste, [e.target.name]: e.target.value };
  look();
  if (e.target.name === 'unit' && !scene.hasUnits) say('이 장면에는 길이 단위가 나오지 않아 액자의 눈금만 바뀌었어요. 8장 진흙길 장면에서 글도 바뀌는 걸 볼 수 있어요.');
});

for (const s of SCENES) {
  const b = el('button', { type: 'button', textContent: s.label });
  b.dataset.scene = s.id;
  b.addEventListener('click', () => { if (scene !== s) { scene = s; shown = null; setMode(mode); } });
  $('scenes').append(b);
}

function setMode(next) {
  mode = refusal.active() && next !== 'exhibit' ? 'refusal' : next; // 추방된 동안에는 남이 보낸 전시만 볼 수 있다
  const tasting = isTrial() && mode === 'work';
  if (tasting && !scene.trial) { scene = SCENES.find((s) => s.trial); shown = null; }
  document.body.dataset.mode = mode;
  $('look').hidden = mode !== 'look';
  $('work').hidden = mode !== 'work';
  $('exhibit').hidden = mode !== 'exhibit';
  $('hall').hidden = mode !== 'hall';
  $('refusal').hidden = mode !== 'refusal';
  for (const b of document.querySelectorAll('.tabs button')) b.setAttribute('aria-pressed', b.dataset.mode === mode);
  for (const b of $('scenes').children) {
    b.setAttribute('aria-pressed', b.dataset.scene === scene.id);
    b.hidden = tasting && b.dataset.scene !== scene.id;
  }
  $('fullNote').hidden = !tasting;
  say('');
  workshop.pause();
  if (mode === 'look') { showSwitches(taste); look(); }
  if (mode === 'work') {
    history.replaceState(null, '', `?${new URLSearchParams({ mode: 'work', scene: scene.id })}`);
    workshop.open(scene, showSwitches);
  }
  if (mode === 'refusal') { scrollTo(0, 0); refusal.show(); }
  if (mode === 'hall') { history.replaceState(null, '', '?mode=hall'); scrollTo(0, 0); openHall(); }
}
for (const b of document.querySelectorAll('.tabs button')) b.addEventListener('click', () => setMode(b.dataset.mode));

$('chance').addEventListener('click', () => {
  const before = JSON.stringify(taste);
  do for (const s of SWITCHES) taste[s.id] = s.options[Math.floor(Math.random() * s.options.length)].id;
  while (JSON.stringify(taste) === before);
  showSwitches(taste);
  look();
});
$('share').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(location.href); say('링크를 복사했어요. 받은 사람도 같은 취향, 같은 액자를 보게 돼요.'); }
  catch { say('복사하지 못했어요. 주소창의 주소를 복사해 주세요.'); }
});
$('both').addEventListener('change', (e) => document.body.classList.toggle('show-original', e.target.checked));

// ── 구경하기 ──
function look() {
  say('');
  history.replaceState(null, '', `?${new URLSearchParams({ scene: scene.id, ...taste })}`);
  const lines = transmute(scene, taste), fresh = !shown;
  // 같은 장면에서 바뀐 말은 잠깐 물든다
  picture.text.replaceChildren(...lines.map((line, i) => {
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
    anchor = { i: 0, part: 0, start: true, end: false };
  }
  picture.name(taste, scene.plaque[taste.honor]);
  settle();
}

// ── 원문과 번역을 같은 문단에 맞춘다 ──
let leader = picture.text;
let anchor = { i: 0, part: 0, start: true, end: false }; // 지금 읽는 자리
function place(box) {
  const ps = [...box.querySelectorAll('p')], top = box.scrollTop + 30;
  let i = ps.findIndex((p) => p.offsetTop + p.offsetHeight > top);
  if (i < 0) i = ps.length - 1;
  return { i, part: Math.max(0, (top - ps[i].offsetTop) / ps[i].offsetHeight), start: box.scrollTop < 2, end: box.scrollTop + box.clientHeight >= box.scrollHeight - 2 };
}
function goTo(box, { i, part, start, end }) {
  if (!box.offsetParent) return;
  const p = box.querySelectorAll('p')[i];
  box.scrollTop = start ? 0 : end ? box.scrollHeight : p.offsetTop + p.offsetHeight * part - 30;
}
for (const [box, other] of [[picture.text, $('original')], [$('original'), picture.text]]) {
  for (const type of ['pointerenter', 'touchstart', 'wheel', 'focus']) box.addEventListener(type, () => { leader = box; }, { passive: true });
  box.addEventListener('scroll', () => {
    if (leader !== box || mode !== 'look') return;
    anchor = place(box);
    goTo(other, anchor);
  }, { passive: true });
}
// 창 크기가 바뀌거나 글꼴이 늦게 도착하면 줄이 밀리므로, 액자를 다시 그리고 읽던 자리로 돌아간다
function settle(force) {
  if (mode !== 'look') return;
  const at = anchor;
  picture.frame(taste, force);
  goTo(picture.text, at);
  goTo($('original'), at);
}

let lastWidth = innerWidth;
new ResizeObserver(() => settle()).observe($('picture'));
addEventListener('resize', () => {
  if (mode === 'work') workshop.redraw();
  if (mode === 'exhibit' && innerWidth !== lastWidth) exhibit.redraw();
  lastWidth = innerWidth;
});
document.fonts?.addEventListener('loadingdone', () => {
  settle(true);
  if (mode === 'work') workshop.redraw(true);
  if (mode === 'exhibit') exhibit.redraw();
});

// ── 연성 전시실: 서버 주소가 있으면 문을 보여 두고, 서버가 전시실이 없다고 답하면 숨긴다 ──
$('hallTab').hidden = !API_BASE;
ready.then((answered) => { if (answered) $('hallTab').hidden = !server.hall; });

// ── 시작: 남이 보낸 전시 링크면 전시부터 연다 ──
async function start() {
  const shared = location.hash.match(/^#v=([\w-]+)$/)?.[1];
  if (!shared) return setMode(mode);
  try {
    const work = await decodeWork(shared);
    scene = work.scene;
    setMode('exhibit');
    exhibit.open(work, false);
  } catch {
    setMode('look');
    say('전시 링크가 잘려서 열지 못했어요. 링크를 끝까지 복사했는지 봐 주세요.');
  }
}

/** 정식판은 정한 때에 저절로 열린다 */
function open() {
  const left = secondsToOpen();
  $('soon').hidden = !left;
  if (left) {
    document.body.dataset.mode = 'soon';
    $('look').hidden = true;
    $('countdown').textContent = countdown(left);
    return setTimeout(open, 1000 - (Date.now() % 1000));
  }
  addEventListener('hashchange', start);
  start();
}
$('trialBadge').hidden = !isTrial();
$('fullOpens').hidden = isOpen();
$('fullNote').querySelector('a').href = FULL_URL;
open();
