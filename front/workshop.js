// 나만의 판 연성하기: 한 폭씩 취향을 새로 정하고, 문장을 하나하나 고르고 다듬어 건다.
// 들인 품이 애착이 되도록 일부러 줄이지 않은 과정이다. 대신 빈 기다림은 두지 않는다.
import { SWITCHES, normalizeTaste, transmute } from './engine.js';
import { paneRange } from './data/scenes.js';
import { createPicture, el } from './picture.js';
import { API_BASE } from './config.js';

const MIN_SECONDS = 60; // 한 폭에 적어도 들여야 하는 시간
const IDLE = 120_000; // 손을 놓은 지 2분이 지나면 시간을 세지 않는다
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
  const key = () => `yeonseong-${scene.id}`;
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
    const [from, to] = paneRange(scene, work.now);
    $('steps').replaceChildren(...work.panes.map((p, i) => {
      const reachable = p.hung || i === work.now || work.panes.slice(0, i).every((q) => q.hung);
      const b = el('button', { type: 'button', textContent: i + 1, disabled: !reachable, className: p.hung ? 'hung' : '', ariaLabel: `${i + 1}폭${p.hung ? ', 걸었음' : ''}` });
      if (i === work.now) b.setAttribute('aria-current', 'step');
      b.addEventListener('click', () => go(i));
      return el('li', {}, b);
    }));
    $('benchOriginal').replaceChildren(el('h2', {}, scene.chapter), ...scene.en.slice(from, to).map((t) => el('p', { textContent: t })));
    $('benchOriginal').scrollTop = 0;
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

  function renderText() {
    const p = pane(), left = missing();
    picture.text.classList.toggle('busy', busy);
    if (!p.lines) {
      const guide = left.length
        ? `이 폭에 담을 취향을 정해 주세요. 남은 것은 ${left.map((s) => s.name).join(', ')}이에요.`
        : '취향을 다 정하셨어요. 왼쪽 원문을 읽어 보고 연성해 주세요.';
      picture.text.replaceChildren(el('p', { className: 'guide', textContent: busy ? '연성하고 있어요. 그동안 왼쪽 원문을 소리 내어 읽어 보세요.' : guide }));
    } else {
      picture.text.replaceChildren(...p.lines.map(renderLine));
    }
    showActions();
  }

  // 문장마다 고르거나 고친 다음 정해야 잉크가 마른다
  function renderLine(line, i) {
    const box = el('div', { className: `line${line.set ? ' set' : ''}` });
    const text = el('p', { textContent: line.text });
    const tools = el('div', { className: 'line-tools' });
    const button = (label, onclick, pressed) => {
      const b = el('button', { type: 'button', textContent: label });
      if (pressed !== undefined) b.setAttribute('aria-pressed', pressed);
      b.addEventListener('click', onclick);
      tools.append(b);
    };
    const refresh = () => { save(); const next = renderLine(line, i); box.replaceWith(next); showActions(); return next; };
    if (line.ai) for (const [label, value] of [['방금 연성한 문장', line.ai], ['준비된 원고', line.base]])
      button(label, () => { line.text = value; line.set = false; refresh(); }, line.text === value);
    button('고치기', () => {
      const area = el('textarea', { value: line.text, maxLength: 3000, ariaLabel: `${i + 1}번째 문단 고치기` });
      const grow = () => { area.style.height = 'auto'; area.style.height = `${area.scrollHeight + 2}px`; };
      const done = el('button', { type: 'button', textContent: '다 고쳤어요' });
      done.addEventListener('click', () => {
        const value = area.value.replace(/\s+/g, ' ').trim();
        if (value) { line.text = value; line.set = true; }
        refresh();
      });
      area.addEventListener('input', grow);
      box.replaceChildren(area, el('div', { className: 'line-tools' }, done));
      grow(); area.focus();
    });
    if (!line.set) button('이 문장으로', () => {
      line.set = true;
      const next = refresh().nextElementSibling?.querySelector('.line-tools button:last-child');
      next?.focus({ preventScroll: true });
    });
    box.append(text, tools);
    return box;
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
    const open = p.lines.filter((l) => !l.set).length, wait = MIN_SECONDS - p.spent;
    b.disabled = open > 0 || wait > 0;
    b.textContent = open ? `아직 정하지 않은 문장 ${open}개` : wait > 0 ? `${wait}초만 더 들여다봐 주세요`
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
    const base = transmute(scene, taste).slice(from, to);
    let ai = null, trouble = '';
    if (live) {
      try {
        const res = await fetch(`${API_BASE}/api/transmute`.replace(/^\//, ''), {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ scene: scene.id, pane: work.now, taste, order: p.order }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        ai = data.lines;
      } catch (err) {
        trouble = `${err instanceof TypeError ? 'AI 서버에 닿지 못했어요.' : err.message} 준비된 원고로 연성했으니 직접 고쳐서 이어 가셔도 돼요.`;
      }
    }
    if (mine !== request) return;
    busy = false;
    p.lines = base.map((b, i) => ({ base: b, ai: ai?.[i] ?? null, text: ai?.[i] ?? b, set: false }));
    save(); renderText(); say(trouble);
    picture.text.scrollTop = 0;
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
      if (!work.seconds) say(`모두 ${scene.panes.length}폭이에요. 폭마다 취향을 새로 정하고 문장을 하나하나 골라 걸어요. 적어도 ${least}분은 들어요.`);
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
