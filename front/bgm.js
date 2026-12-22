// 숨은 선물: '그/그/그들'을 직접 누르면 유튜브 공식 영상이 흐르고, 한 번 더 누르면 다음 곡으로 넘어간다.
// 유튜브 약관에 따라 플레이어는 200px보다 작게 하거나 가리지 않고, 한 번에 하나만 튼다.
import { el } from './picture.js';

const SONGS = [
  { id: 'lEn5E6YCoMA', title: 'The Origin of Love · 영화 〈헤드윅〉' },
  { id: 'RdUV9Ms5GM4', title: 'Dear my crazy soulmate · 아이유' },
];

export function createBgm(switches) {
  let next = 0, box = null;
  function stop() { box?.remove(); box = null; next = 0; }
  function play({ id, title }) {
    box?.remove();
    const close = el('button', { type: 'button', textContent: '그만 듣기' });
    close.addEventListener('click', stop);
    box = el('aside', { className: 'bgm', ariaLabel: '배경 음악' }, el('p', {}, el('span', { textContent: `♪ ${title}` }), close),
      el('iframe', { title, allow: 'autoplay; encrypted-media; fullscreen', referrerPolicy: 'strict-origin-when-cross-origin',
        src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0` }));
    document.body.append(box);
  }
  // 이미 고른 것을 또 누를 때도 알아야 하므로 change가 아니라 click을 듣는다
  switches.addEventListener('click', ({ target }) => {
    if (target.name !== 'pronoun') return;
    if (target.value !== 'neutral') return stop();
    play(SONGS[next]);
    next = (next + 1) % SONGS.length;
  });
}
