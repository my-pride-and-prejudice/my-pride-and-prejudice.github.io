// 숨은 선물: '그/그/그들'을 직접 누르면 유튜브 공식 영상이 흐른다. 끝까지 들으면 다음 곡으로 이어지고, 한 번 더 눌러도 넘어간다.
// 유튜브 약관에 따라 플레이어는 200px보다 작게 하거나 가리지 않고, 한 번에 하나만 튼다. 음원은 담지 않는다.
import { el } from './picture.js';

const TUBE = 'https://www.youtube-nocookie.com';
const SONGS = [
  { id: 'lEn5E6YCoMA', title: 'The Origin of Love · 영화 〈헤드윅〉' },
  { id: 'L1boUPqb6Hw', title: 'The Way That We Live · 〈The L Word〉' },
  { id: 'inG1bE64j6M', title: 'Just the Way You Are · 〈글리〉' },
  { id: 'HaZpZQG2z10', title: "You're My Best Friend · 퀸" },
  { id: 'RsKqMNDoR4o', title: "Don't Let the Sun Go Down on Me · 조지 마이클, 엘튼 존" },
  { id: 'l-EdCNjumvI', title: 'Faith · 림프 비즈킷' },
  { id: 'JleoAppaxi0', title: 'Love wins all · 아이유' },
];

export function createBgm(switches) {
  let now = -1, box = null, frame = null, label = null, last = '';
  function stop() { box?.remove(); box = frame = null; now = -1; }
  function play(i) {
    now = i;
    box?.remove();
    const close = el('button', { type: 'button', textContent: '그만 듣기' });
    close.addEventListener('click', stop);
    label = el('span', { textContent: `♪ ${SONGS[i].title}` });
    const rest = SONGS.slice(i + 1).map((s) => s.id).join(); // 다 들으면 유튜브가 이어서 틀어 줄 곡들
    frame = el('iframe', { title: '배경 음악', allow: 'autoplay; encrypted-media; fullscreen', referrerPolicy: 'strict-origin-when-cross-origin',
      src: `${TUBE}/embed/${SONGS[i].id}?${new URLSearchParams({ autoplay: 1, playsinline: 1, rel: 0, enablejsapi: 1, ...(rest && { playlist: rest }) })}` });
    // 곡이 넘어가면 플레이어가 알려 주도록 귀를 열어 둔다
    frame.addEventListener('load', () => frame?.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), TUBE));
    box = el('aside', { className: 'bgm', ariaLabel: '배경 음악' }, el('p', {}, label, close), frame);
    document.body.append(box);
  }
  addEventListener('message', (e) => {
    if (!frame || e.origin !== TUBE || e.source !== frame.contentWindow) return;
    let id;
    try { id = JSON.parse(e.data).info?.videoData?.video_id; } catch { return; }
    const i = SONGS.findIndex((s) => s.id === id);
    if (i < 0 || i === now) return;
    now = i;
    label.textContent = `♪ ${SONGS[i].title}`;
  });
  // 이미 고른 것을 또 누를 때도 알아야 하므로 change가 아니라 click을 듣는다
  switches.addEventListener('click', ({ target }) => {
    if (target.name !== 'pronoun') return;
    if (target.value === 'gendered') return stop();
    // 음악이 나오는 두 선택지 사이를 오갈 때는 듣던 곡을 그대로 두고, 같은 것을 또 누르면 다음 곡으로 넘긴다
    if (box && target.value !== last) { last = target.value; return; }
    last = target.value;
    play((now + 1) % SONGS.length);
  });
}
