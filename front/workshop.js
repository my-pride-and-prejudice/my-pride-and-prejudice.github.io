// 나만의 판 연성하기: 한 폭씩 취향을 새로 정하고, 문장마다 선지 다섯 개에서 골라 건다.
// 들인 품이 애착이 되도록 일부러 줄이지 않은 과정이다. 대신 빈 기다림은 두지 않는다.
import { SWITCHES, normalizeTaste, fiveOptions } from './engine.js';
import { MIN_SECONDS, leastSeconds, paneRange } from './data/scenes.js';
import { createPicture, el } from './picture.js';
import { call, server, ready } from './api.js';
import { isTrial } from './edition.js';

const WAKE = 20_000; // 연성할 때 자고 있는 서버를 기다려 주는 시간. 넘으면 미리 써 둔 번역을 쓴다
const MAKING = 23_000; // 체험판에서 한 폭의 액자를 짜는 시간. 그동안 원문을 읽는다
const IDLE = 120_000; // 손을 놓은 지 2분이 지나면 시간을 세지 않는다
const MARKS = ['①', '②', '③', '④', '⑤'];
const $ = (id) => document.getElementById(id);

// 고른 취향이 하나씩 액자가 되는 동안의 말. 어느 부분이 되는지는 알려 주지 않는다
const CRAFT = {
  tone: { haeyo: '해요체답게 어딘가를 둥글게 깎고 있어요.', hasipsio: '하십시오체답게 무언가를 반듯하게 맞추고 있어요.', banmal: '반말답게 힘을 빼고 가볍게 짜고 있어요.' },
  honor: { title: '양과 군을 빠뜨리지 않고 깍듯하게 새기고 있어요.', name: '이름만 편하게 적고 있어요.' },
  style: { free: '의역답게 자유롭게 뻗어 나가는 중이에요.', literal: '직역답게 자를 대고 곧게 긋고 있어요.' },
  unit: { imperial: '마일과 인치를 하나하나 세고 있어요.', metric: '미터법으로 다시 재고 있어요.' },
  era: { modern: '오늘 만든 것처럼 반짝반짝 닦고 있어요.', antique: '이백 년쯤 묵은 것처럼 세월을 입히고 있어요.' },
  pronoun: { gendered: '그와 그녀를 가려서 걸고 있어요.', neutral: '그와 그를 나란히 걸고 있어요.' },
};

export function clockText(seconds) {
  return [seconds / 3600, (seconds / 60) % 60, seconds % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');
}

export function createWorkshop({ say, onDone, onRefused }) {
  const picture = createPicture($('benchPicture'));
  let scene, work, showSwitches;
  let running = false, busy = false, lastTouch = Date.now(), request = 0;

  ready.then(() => { $('order').hidden = !server.ai; });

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
      el('p', { className: 'rubric', textContent: p.lines ? '※ 원문을 읽고, 내 취향에 가장 가까운 번역을 고르시오. 정답은 없습니다.'
        : busy ? '※ 액자가 짜이는 동안 원문을 천천히 읽어 보시오.' : '※ 취향을 모두 정하고 연성하면 문장마다 선지 다섯 개가 나옵니다.' }),
      p.lines ? el('p', { className: 'maker', textContent: byAi(p) ? '선지는 구글 Gemini가 방금 지었습니다.' : '선지는 양진혁과 클로드가 미리 써 둔 번역입니다.' }) : '',
      ...scene.en.slice(from, to).map((en, i) => question(en, i, p.lines?.[i])),
    );
  }

  // 누가 지은 선지인지 헷갈리지 않게 밝힌다. 예전에 저장한 폭에는 ai 표시가 없다
  const byAi = (p) => p.lines.some((l) => l.ai?.includes(true));

  function question(en, i, line) {
    const box = el('section', { className: 'question' }, el('p', { className: 'passage', lang: 'en' }, el('b', { textContent: `${i + 1}. ` }), en));
    if (!line) return box;
    const pick = (value, text) => { line.pick = value; line.text = text; save(); renderPicture(i); showActions(); };
    const list = el('div', { className: 'options', role: 'radiogroup', ariaLabel: `${i + 1}번 문장의 번역 고르기` });
    line.options.forEach((text, k) => {
      const input = el('input', { type: 'radio', name: `q${i}`, value: k, checked: line.pick === k });
      input.addEventListener('change', () => pick(k, text));
      list.append(el('label', {}, input, el('i', { textContent: MARKS[k] }), el('span', { textContent: text }),
        byAi(pane()) && !line.ai[k] ? el('small', { textContent: '미리 써 둔 번역' }) : ''));
    });
    // 주관식
    const own = el('input', { type: 'radio', name: `q${i}`, value: 'own', checked: line.pick === 'own' });
    const area = el('textarea', { value: line.own ?? '', maxLength: 3000, rows: 3, ariaLabel: `${i + 1}번 문장 고쳐 쓰기`, hidden: line.pick !== 'own' });
    const write = () => {
      line.own = area.value;
      const text = area.value.replace(/\s+/g, ' ').trim();
      pick(text ? 'own' : null, text || null);
    };
    own.addEventListener('change', () => { area.hidden = false; if (!area.value) area.value = line.text ?? ''; write(); area.focus(); });
    for (const other of list.querySelectorAll('input')) other.addEventListener('change', () => { area.hidden = true; });
    area.addEventListener('input', write);
    list.append(el('label', { className: 'own' }, own, el('i', { textContent: '✎' }), el('span', { textContent: '고른 번역을 내 손으로 고치기' })), area);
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
      picture.text.replaceChildren(el('p', { className: 'guide', textContent: guide }));
      if (busy) showCraft();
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

  // ── 액자 짜기: 여섯 취향이 차례로 액자가 되고, 원문도 한 문단씩 밝아진다 ──
  let craftStart = 0, craftTimer = 0;
  function showCraft() {
    const part = Math.min(0.999, (Date.now() - craftStart) / MAKING), { id } = SWITCHES[Math.floor(part * SWITCHES.length)];
    picture.text.querySelector('.guide').textContent = CRAFT[id][pane().taste[id]];
    const passages = [...$('paper').querySelectorAll('.question')], k = Math.floor(part * passages.length);
    if (passages[k].classList.contains('reading')) return;
    passages.forEach((q, i) => q.classList.toggle('reading', i === k));
    $('paper').scrollTop = passages[k].offsetTop - 90;
  }
  function startCraft() {
    craftStart = Date.now();
    craftTimer = setInterval(showCraft, 250);
    picture.root.style.setProperty('--making', `${MAKING}ms`);
    picture.root.classList.add('making'); $('paper').classList.add('making');
    return new Promise((r) => setTimeout(r, isTrial() ? MAKING : 0));
  }
  function stopCraft() {
    clearInterval(craftTimer);
    picture.root.classList.remove('making'); $('paper').classList.remove('making');
  }

  // ── 움직임 ──
  function go(i) {
    request++; busy = false; stopCraft();
    work.now = i;
    save(); say(''); render();
  }

  async function make() {
    const p = pane(), mine = ++request, [from, to] = paneRange(scene, work.now);
    p.order = $('orderText').value.trim();
    p.lines = null; p.stale = false; p.hung = false;
    stopCraft(); busy = true;
    const crafted = startCraft();
    say(''); renderText();
    await Promise.race([ready, new Promise((r) => setTimeout(r, WAKE))]);
    const taste = normalizeTaste(p.taste);
    let made = null, trouble = '';
    if (server.ai) {
      try {
        made = (await call('transmute', { scene: scene.id, pane: work.now, taste, order: p.order })).lines;
      } catch (err) {
        trouble = `${err.message} 미리 써 둔 번역으로 선지를 냈으니 그대로 이어 가셔도 돼요.`;
      }
    }
    await crafted;
    if (mine !== request) return;
    busy = false; stopCraft();
    p.lines = Array.from({ length: to - from }, (_, i) => {
      const five = fiveOptions(scene, from + i, taste, made?.[i]);
      return { options: five.map((o) => o.text), ai: five.map((o) => o.ai), pick: null, text: null };
    });
    save(); renderText(); say(trouble);
    $('paper').scrollTop = 0;
    if (matchMedia('(max-width: 860px)').matches) $('paper').parentElement.scrollIntoView({ behavior: 'smooth' }); // 시험지가 액자보다 위에 있다
  }
  $('make').addEventListener('click', make);

  // 폭마다 고른 취향 가운데 가장 많은 쪽
  const usualTaste = () => Object.fromEntries(SWITCHES.map(({ id }) => {
    const picks = work.panes.map((p) => p.taste[id]);
    return [id, picks.toSorted((a, b) => picks.filter((x) => x === b).length - picks.filter((x) => x === a).length)[0]];
  }));

  $('hang').addEventListener('click', () => {
    const last = work.panes.every((p, i) => p.hung || i === work.now);
    if (last && work.seconds < leastSeconds(scene)) { save(); return onRefused({ scene: scene.id, seconds: work.seconds, taste: usualTaste() }); }
    pane().hung = true;
    const next = work.panes.findIndex((p) => !p.hung);
    if (next >= 0) return go(next);
    save();
    onDone({ scene, seconds: work.seconds, mended: work.panes.flatMap((p) => p.lines).filter((l) => l.pick === 'own').length, name: '', phrases: [], panes: work.panes.map((p) => ({ taste: normalizeTaste(p.taste), lines: p.lines.map((l) => l.text) })) });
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
      request++; busy = false; stopCraft();
      work = load(); running = true; lastTouch = Date.now();
      render();
      if (!work.seconds) say(`모두 ${scene.panes.length}폭이에요. ${scene.trial ? `적어도 ${scene.panes.length}분은 들어요.` : '서두르지 마세요. 엘리자베스가 지켜보고 있어요.'}`);
    },
    choose(id, value) {
      const p = pane();
      p.taste = { ...p.taste, [id]: value };
      if (p.lines) { p.stale = true; p.hung = false; }
      if (busy) { request++; busy = false; stopCraft(); }
      save(); renderText(); redraw();
    },
    pause() { if (running) save(); running = false; $('clock').hidden = true; },
    redraw,
  };
}
