// 나만의 판 연성하기: 한 폭씩 취향을 새로 정하고, 문장마다 선지 다섯 개에서 골라 건다.
// 들인 품이 애착이 되도록 일부러 줄이지 않은 과정이다. 대신 빈 기다림은 두지 않는다.
import { SWITCHES, normalizeTaste, fiveOptions } from './engine.js';
import { paneRange } from './data/scenes.js';
import { createPicture, el } from './picture.js';
import { API_BASE } from './config.js';

const MIN_SECONDS = 60; // 한 폭에 적어도 들여야 하는 시간
const IDLE = 120_000; // 손을 놓은 지 2분이 지나면 시간을 세지 않는다
const MARKS = ['①', '②', '③', '④', '⑤'];
const $ = (id) => document.getElementById(id);

export function clockText(seconds) {
  return [seconds / 3600, (seconds / 60) % 60, seconds % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');
}

export function createWorkshop({ say, onDone }) {
  const picture = createPicture($('benchPicture'));
  let scene, work, showSwitches;
  let running = false, busy = false, live = false, lastTouch = Date.now(), request = 0;

  const status = fetch(`${API_BASE}/api/status`.replace(/^\//, '')).then((r) => (r.ok ? r.json() : null))
    .then((s) => { live = Boolean(s?.live); $('order').hidden = !live; }).catch(() => {});

  // ── 저장 ──
  const key = () => `yeonseong2-${scene.id}`;
  const blank = () => ({ now: 0, seconds: 0, panes: scene.panes.map(() => ({ taste: {}, order: '', lines: null, spent: 0, hung: false })) });
  function save() { try { localStorage.setItem(key(), JSON.stringify(work)); } catch { /* 저장이 막힌 브라우저에서는 이번 방문 동안만 남는다 */ } }
  function load() {
    try {
      const old = JSON.parse(localStorage.getItem(key()));
      if (old?.panes?.length === scene.panes.length && old.now in old.panes) return old;
    } catch { /* 처음 온 사람 */ }
    return blank();
  }
  const pane = () => work.panes[work.now];
  const missing = () => SWITCHES.filter((s) => !pane().taste[s.id]);

  // ── 시간: 화면을 보고 있고 손이 움직일 때만 센다 ──
  for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'input'])
    addEventListener(type, () => { lastTouch = Date.now(); }, { passive: true });
  setInterval(() => {
    if (!running || document.hidden || (!busy && Date.now() - lastTouch > IDLE)) return;
    work.seconds++; pane().spent++;
    if (work.seconds % 5 === 0) save();
    showClock(); showHang();
  }, 1000);
  addEventListener('pagehide', () => { if (work) save(); });
  function showClock() { $('clock').hidden = false; $('clock').querySelector('b').textContent = clockText(work.seconds); }

  // ── 그리기 ──
  function render() {
    $('steps').replaceChildren(...work.panes.map((p, i) => {
      const reachable = p.hung || i === work.now || work.panes.slice(0, i).every((q) => q.hung);
      const b = el('button', { type: 'button', textContent: i + 1, disabled: !reachable, className: p.hung ? 'hung' : '', ariaLabel: `${i + 1}폭${p.hung ? ', 걸었음' : ''}` });
      if (i === work.now) b.setAttribute('aria-current', 'step');
      b.addEventListener('click', () => go(i));
      return el('li', {}, b);
    }));
    $('paper').scrollTop = 0;
    $('orderText').value = pane().order;
    showSwitches(pane().taste);
    renderText();
    redraw();
    showClock();
  }

  function redraw(force) {
    if (!work) return;
    const taste = normalizeTaste(pane().taste);
    picture.root.classList.toggle('unmade', missing().length > 0);
    picture.frame(taste, force);
    picture.name(taste, `${work.now + 1}폭 / ${work.panes.length}폭`);
  }

  function renderText() { renderPaper(); renderPicture(); showActions(); }

  // 왼쪽 시험지: 원문이 지문이고, 문장마다 선지가 다섯 개다
  function renderPaper() {
    const p = pane(), [from, to] = paneRange(scene, work.now);
    $('paper').replaceChildren(
      el('h2', {}, `제인 오스틴 영역 · ${scene.label.split(' ')[0]} 제${work.now + 1}폭`),
      el('p', { className: 'rubric', textContent: p.lines ? '※ 원문을 읽고, 내 취향에 가장 가까운 번역을 고르시오. 정답은 없습니다.' : '※ 취향을 모두 정하고 연성하면 문장마다 선지 다섯 개가 나옵니다.' }),
      ...scene.en.slice(from, to).map((en, i) => question(en, i, p.lines?.[i])),
    );
  }

  function question(en, i, line) {
    const box = el('section', { className: 'question' }, el('p', { className: 'passage', lang: 'en' }, el('b', { textContent: `${i + 1}. ` }), en));
    if (!line) return box;
    const pick = (value, text) => { line.pick = value; line.text = text; save(); renderPicture(i); showActions(); };
    const list = el('div', { className: 'options', role: 'radiogroup', ariaLabel: `${i + 1}번 문장의 번역 고르기` });
    line.options.forEach((text, k) => {
      const input = el('input', { type: 'radio', name: `q${i}`, value: k, checked: line.pick === k });
      input.addEventListener('change', () => pick(k, text));
      list.append(el('label', {}, input, el('i', { textContent: MARKS[k] }), el('span', { textContent: text })));
    });
    // 주관식
    const own = el('input', { type: 'radio', name: `q${i}`, value: 'own', checked: line.pick === 'own' });
    const area = el('textarea', { value: line.own ?? '', maxLength: 3000, rows: 3, ariaLabel: `${i + 1}번 문장 직접 쓰기`, hidden: line.pick !== 'own' });
    const write = () => {
      line.own = area.value;
      const text = area.value.replace(/\s+/g, ' ').trim();
      pick(text ? 'own' : null, text || null);
    };
    own.addEventListener('change', () => { area.hidden = false; if (!area.value) area.value = line.text ?? ''; write(); area.focus(); });
    for (const other of list.querySelectorAll('input')) other.addEventListener('change', () => { area.hidden = true; });
    area.addEventListener('input', write);
    list.append(el('label', { className: 'own' }, own, el('i', { textContent: '✎' }), el('span', { textContent: '직접 쓰기' })), area);
    box.append(list);
    return box;
  }

  // 오른쪽 액자: 고른 문장이 차례로 채워진다
  function renderPicture(changed) {
    const p = pane(), left = missing();
    if (!p.lines) {
      const guide = left.length
        ? `이 폭에 담을 취향을 정해 주세요. 남은 것은 ${left.map((s) => s.name).join(', ')}이에요.`
        : '취향을 다 정하셨어요. 왼쪽 원문을 읽어 보고 연성해 주세요.';
      picture.text.replaceChildren(el('p', { className: 'guide', textContent: busy ? '연성하고 있어요. 그동안 왼쪽 원문을 소리 내어 읽어 보세요.' : guide }));
      return;
    }
    const lines = p.lines.map((l, i) => (l.pick === null
      ? el('p', { className: 'blank', textContent: `${i + 1}번 문장이 걸릴 자리` })
      : el('p', {}, i === changed && l.pick !== 'own' ? el('mark', { textContent: l.text }) : l.text)));
    picture.text.replaceChildren(...lines);
    if (changed === undefined) picture.text.scrollTop = 0;
    else picture.text.scrollTop = lines[changed].offsetTop - 60;
  }

  function showActions() {
    const p = pane();
    $('make').hidden = Boolean(p.lines) && !p.stale;
    $('make').textContent = p.lines ? '바꾼 취향으로 다시 연성하기' : '이 폭 연성하기';
    $('make').disabled = busy || missing().length > 0;
    showHang();
  }
  function showHang() {
    const p = pane(), b = $('hang');
    b.hidden = !p.lines || Boolean(p.stale) || busy;
    if (b.hidden) return;
    const open = p.lines.filter((l) => l.pick === null).length, wait = MIN_SECONDS - p.spent;
    b.disabled = open > 0 || wait > 0;
    b.textContent = open ? `아직 고르지 않은 문장 ${open}개` : wait > 0 ? `${wait}초만 더 들여다봐 주세요`
      : work.panes.every((q, i) => q.hung || i === work.now) ? '마지막 폭을 걸고 전시 열기' : '이 폭 걸기';
  }

  // ── 움직임 ──
  function go(i) {
    request++; busy = false;
    work.now = i;
    save(); say(''); render();
  }

  async function make() {
    const p = pane(), mine = ++request, [from, to] = paneRange(scene, work.now);
    p.order = $('orderText').value.trim();
    p.lines = null; p.stale = false; p.hung = false;
    busy = true; say(''); renderText();
    await status;
    const taste = normalizeTaste(p.taste);
    let made = null, trouble = '';
    if (live) {
      try {
        const res = await fetch(`${API_BASE}/api/transmute`.replace(/^\//, ''), {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ scene: scene.id, pane: work.now, taste, order: p.order }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        made = data.lines;
      } catch (err) {
        trouble = `${err instanceof TypeError ? 'AI 서버에 닿지 못했어요.' : err.message} 준비된 선지로 연성했으니 그대로 이어 가셔도 돼요.`;
      }
    }
    if (mine !== request) return;
    busy = false;
    p.lines = Array.from({ length: to - from }, (_, i) => ({ options: fiveOptions(scene, from + i, taste, made?.[i]), pick: null, text: null }));
    save(); renderText(); say(trouble);
    $('paper').scrollTop = 0;
  }
  $('make').addEventListener('click', make);

  $('hang').addEventListener('click', () => {
    pane().hung = true;
    const next = work.panes.findIndex((p) => !p.hung);
    if (next >= 0) return go(next);
    save();
    onDone({ scene, seconds: work.seconds, name: '', phrases: [], panes: work.panes.map((p) => ({ taste: normalizeTaste(p.taste), lines: p.lines.map((l) => l.text) })) });
  });

  let sure = false;
  $('restart').addEventListener('click', () => {
    if (!sure) {
      sure = true; $('restart').textContent = '정말 다 지울까요?';
      setTimeout(() => { sure = false; $('restart').textContent = '처음부터 다시'; }, 4000);
      return;
    }
    work = blank(); go(0);
  });

  return {
    open(nextScene, show) {
      scene = nextScene; showSwitches = show;
      request++; busy = false;
      work = load(); running = true; lastTouch = Date.now();
      render();
      const least = Math.ceil((scene.panes.length * MIN_SECONDS) / 60);
      if (!work.seconds) say(`모두 ${scene.panes.length}폭이에요. 적어도 ${least}분은 들어요. 선지 가운데 하나는 늘 번역가의 선택인데, 몇 번인지는 전시에서 알려 드려요.`);
    },
    choose(id, value) {
      const p = pane();
      p.taste = { ...p.taste, [id]: value };
      if (p.lines) { p.stale = true; p.hung = false; }
      if (busy) { request++; busy = false; }
      save(); renderText(); redraw();
    },
    pause() { if (running) save(); running = false; $('clock').hidden = true; },
    redraw,
  };
}
