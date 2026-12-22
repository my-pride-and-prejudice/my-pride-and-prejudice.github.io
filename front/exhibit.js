// 완성한 폭들을 벽에 걸고, 완성 문구와 카드 그림을 만든다.
import { createPicture, el } from './picture.js';
import { drawFrame, textInsets } from './frame.js';
import { PHRASES, sentence } from './phrases.js';
import { encodeWork } from './share.js';
import { clockText } from './workshop.js';
import { call, server, ready } from './api.js';

const $ = (id) => document.getElementById(id);
const HOME = 'my-pride-and-prejudice.github.io';

export function createExhibit({ onBack, onMine, onHall }) {
  let work, pictures = [];
  const given = (message) => { $('given').textContent = message; };

  PHRASES.forEach((text, i) => {
    const input = el('input', { type: 'checkbox', value: i });
    input.addEventListener('change', () => {
      work.phrases = input.checked ? [...work.phrases, i] : work.phrases.filter((k) => k !== i);
      announce();
    });
    $('phrases').append(el('label', {}, input, el('span', { textContent: text })));
  });
  $('sign').addEventListener('submit', (e) => e.preventDefault());
  $('who').addEventListener('input', () => { work.name = $('who').value.trim(); announce(); });
  $('backToBench').addEventListener('click', onBack);
  $('mineToo').addEventListener('click', onMine);

  function announce() {
    $('verdict').textContent = sentence(work);
    given('');
    try { localStorage.setItem('yeonseong-sign', JSON.stringify({ name: work.name, phrases: work.phrases })); } catch { /* 저장이 막혀 있으면 넘어간다 */ }
  }

  const link = async () => `${location.origin}${location.pathname}#v=${await encodeWork(work)}`;
  async function copy(text, done) {
    try { await navigator.clipboard.writeText(text); given(done); }
    catch { given('복사하지 못했어요. 브라우저의 복사 권한을 확인해 주세요.'); }
  }
  $('copyText').addEventListener('click', () => copy(`${sentence(work)}\nhttps://${HOME}`, '문구를 복사했어요.'));
  $('copyLink').addEventListener('click', async () => copy(await link(), '전시 링크를 복사했어요. 고친 문장까지 담겨 있어서 주소가 길어요.'));
  $('saveCard').addEventListener('click', async () => {
    const blob = await new Promise((r) => card().toBlob(r, 'image/png'));
    const a = el('a', { href: URL.createObjectURL(blob), download: '나만의_오만과편견.png' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    given('카드 그림을 저장했어요.');
  });

  // ── 연성 전시실에 걸기: 누른 사람의 기록만 저장한다 ──
  const record = () => ({ scene: work.scene.id, name: work.name, seconds: work.seconds, phrases: work.phrases });
  const LAST = 'yeonseong-hung';
  function showHall() {
    let last = null;
    try { last = localStorage.getItem(LAST); } catch { /* 저장이 막혀 있으면 넘어간다 */ }
    const { scene, seconds } = record(), hung = last === `${scene} ${seconds}`; // 같은 작품은 한 번만 건다
    $('toHall').hidden = !server.hall;
    $('toHall').disabled = hung;
    $('toHall').textContent = hung ? '전시실에 걸었어요' : '연성 전시실에 걸기';
    $('hallHint').hidden = !server.hall || hung;
  }
  $('toHall').addEventListener('click', async () => {
    $('toHall').disabled = true;
    given('전시실에 거는 중이에요.');
    const data = record();
    try {
      await call('hall', data);
      try { localStorage.setItem(LAST, `${data.scene} ${data.seconds}`); } catch { /* 저장이 막혀 있으면 넘어간다 */ }
      onHall();
    } catch (err) { given(err.message); }
    showHall();
  });

  /** 1200×1200 카드: 첫 폭의 액자에 완성 문구를 건다 */
  function card() {
    const S = 1200, W = 1040, H = 940, c = el('canvas', { width: S, height: S }), ctx = c.getContext('2d');
    for (let x = 0; x < S; x += 60) { ctx.fillStyle = (x / 60) % 2 ? '#3b5e57' : '#35564f'; ctx.fillRect(x, 0, 60, S); }
    const taste = work.panes[0].taste, frame = el('canvas');
    drawFrame(frame, taste, W, H);
    const dpr = frame.width / (W + 88);
    ctx.drawImage(frame, (S - W) / 2 - 44, 80 - 44, frame.width / dpr, frame.height / dpr);
    const inset = textInsets(taste, W, H), width = W - inset.x * 2, height = H - inset.y * 2;
    ctx.fillStyle = '#2a2013'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let size = 58, lines;
    do {
      size -= 2; ctx.font = `${size}px "Song Myung", serif`; lines = [''];
      for (const word of sentence(work).split(' ')) {
        const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
        if (ctx.measureText(next).width <= width) lines[lines.length - 1] = next; else lines.push(word);
      }
    } while (size > 18 && lines.length * size * 1.6 > height);
    lines.forEach((l, i) => ctx.fillText(l, S / 2, 80 + H / 2 + (i - (lines.length - 1) / 2) * size * 1.6));
    ctx.fillStyle = '#f0e6c4'; ctx.font = '30px "Libre Caslon Text", serif';
    ctx.fillText(HOME, S / 2, 1120);
    return c;
  }

  function hang() {
    $('gallery').replaceChildren();
    pictures = work.panes.map(({ taste, lines }, i) => {
      const root = el('section', { className: 'picture', ariaLabel: `${i + 1}폭` });
      $('gallery').append(root);
      const picture = createPicture(root);
      picture.text.append(...lines.map((t) => el('p', { textContent: t })));
      picture.name(taste, `${i + 1}폭`);
      picture.root.classList.toggle('antique', taste.era === 'antique');
      picture.fit(taste);
      return [picture, taste];
    });
  }

  return {
    open(next, mine) {
      work = next;
      if (mine) {
        try {
          const old = JSON.parse(localStorage.getItem('yeonseong-sign'));
          work.name = String(old.name ?? '').slice(0, 20);
          work.phrases = old.phrases.filter((i) => i in PHRASES);
        } catch { /* 처음 여는 전시 */ }
        $('who').value = work.name;
        for (const input of $('phrases').querySelectorAll('input')) input.checked = work.phrases.includes(Number(input.value));
        announce();
        ready.then(showHall);
      } else $('verdict').textContent = sentence(work);
      const all = work.panes.flatMap((p) => p.lines).length;
      $('process').hidden = !mine;
      if (mine) $('processText').textContent = `AI가 문장마다 다섯 번씩, 모두 ${all * 5}가지로 옮겨 두었습니다. 사람은 원문과 하나하나 맞대어 읽고 ${all}개를 골랐고, ${work.mended ? `그 가운데 ${work.mended}개는 손수 고쳤습니다` : '마음에 들지 않는 말은 고칠 수 있었습니다'}.`;
      $('sign').hidden = !mine; $('mineToo').hidden = mine;
      $('clock').hidden = false; $('clock').querySelector('b').textContent = clockText(work.seconds);
      given('');
      hang();
      scrollTo(0, 0);
    },
    redraw() { for (const [picture, taste] of pictures) picture.fit(taste); },
  };
}
