// 엘리자베스의 거절: 공을 들이지 않고 끝내려는 사람을 돌려세운다.
import { duration } from './phrases.js';
import { call } from './api.js';

const $ = (id) => document.getElementById(id);
const KEY = 'yeonseong-exile';
// 돌아오는 조건. 막는 기간이나 방법을 바꾸려면 이 값과 아래 '돌아오기'만 고치면 된다
const LETTER = 100; // 편지에 적어도 써야 하는 글자 수
const PATIENT = 20_000; // 대사를 기다리는 시간. 넘으면 미리 써 둔 대사를 쓴다

// AI가 없을 때의 대사. 고른 말투를 따르고, 고풍스러운 반말은 하게체로 말한다
const LINES = {
  haeyo: [
    '당신만의 취향이 가득 담긴 『오만과 편견』을 연성하는 데 단 23분도 내주지 않으시겠다고요? 이 세상에 당신과 저 둘만 남는다 해도, 저는 당신께 이 연성기를 맡기지 않을 거예요.',
    '{time} 만에 취향을 다 정하셨다니 그 빠른 손에는 정말 감탄했지만, 23분도 아까운 취향이라면 처음부터 없었다고 하시는 편이 솔직했을 거예요. 덕분에 당신을 돌려보내면서 느꼈을지 모를 미안함을 깨끗이 덜었어요.',
  ],
  hasipsio: [
    '당신만의 취향이 가득 담긴 『오만과 편견』을 연성하는 데 단 23분도 내주지 않으시겠다는 말씀입니까? 이 세상에 당신과 저 둘만 남는다 해도, 저는 당신께 이 연성기를 맡기지 않을 것입니다.',
    '{time} 만에 취향을 다 정하셨다니 그 빠른 손에는 참으로 감탄했습니다만, 23분도 아까운 취향이라면 처음부터 없었다고 하시는 편이 솔직했을 것입니다. 덕분에 당신을 돌려보내면서 느꼈을지 모를 미안함을 깨끗이 덜었습니다.',
  ],
  banmal: [
    '너만의 취향이 가득 담긴 『오만과 편견』을 연성하는 데 단 23분도 못 내주겠다고? 이 세상에 너랑 나 둘만 남는다 해도, 너한테는 이 연성기를 맡기지 않을 거야.',
    '{time} 만에 취향을 다 정했다니 그 빠른 손에는 정말 감탄했지만, 23분도 아까운 취향이라면 처음부터 없었다고 하는 편이 솔직했을 거야. 덕분에 널 돌려보내면서 느꼈을지 모를 미안함을 깨끗이 덜었어.',
  ],
  hage: [
    '자네만의 취향이 가득 담긴 『오만과 편견』을 연성하는 데 단 23분도 못 내주겠다는 말인가? 이 세상에 자네와 나 둘만 남는다 해도, 나는 자네에게 이 연성기를 맡기지 않을 걸세.',
    '{time} 만에 취향을 다 정했다니 그 빠른 손에는 참으로 감탄했네만, 23분도 아까운 취향이라면 처음부터 없었다고 하는 편이 솔직했을 걸세. 덕분에 자네를 돌려보내면서 느꼈을지 모를 미안함을 깨끗이 덜었네.',
  ],
};
export function preparedLine({ taste, seconds }, pick = Math.random()) {
  const lines = LINES[taste.tone === 'banmal' && taste.era === 'antique' ? 'hage' : taste.tone];
  return lines[Math.floor(pick * lines.length)].replace('{time}', duration(seconds));
}

export function createRefusal({ onReturn }) {
  let exile = null;
  try { exile = JSON.parse(localStorage.getItem(KEY)); } catch { /* 저장이 막혀 있으면 이번 방문 동안만 추방된다 */ }
  const keep = () => { try { if (exile) localStorage.setItem(KEY, JSON.stringify(exile)); else localStorage.removeItem(KEY); } catch { /* 위와 같다 */ } };

  function show() {
    $('refusalLine').textContent = exile.line ? `“${exile.line}”` : '엘리자베스가 할 말을 고르고 있습니다.';
    $('refusalBy').textContent = exile.line ? `엘리자베스 베넷 · ${exile.ai ? '구글 Gemini가 지은 말' : '미리 써 둔 말'}` : '';
    $('exiled').hidden = !exile.line;
  }

  // ── 돌아오기: 다아시처럼 편지를 쓴다. 편지는 이 화면을 벗어나지 않는다 ──
  const written = () => $('letter').value.replace(/\s/g, '').length;
  $('letter').addEventListener('input', () => {
    const left = LETTER - written();
    $('sendLetter').disabled = left > 0;
    $('sendLetter').textContent = left > 0 ? `${left}자 더 써 주세요` : '편지 건네기';
  });
  $('letterForm').addEventListener('submit', (e) => {
    e.preventDefault();
    if (written() < LETTER) return;
    const { scene } = exile;
    exile = null; keep();
    e.target.reset(); $('letter').dispatchEvent(new Event('input'));
    onReturn(scene);
  });
  $('letter').dispatchEvent(new Event('input'));
  $('copyRefusal').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(`“${exile.line}”\n엘리자베스 베넷에게 거절당했습니다.\nhttps://my-pride-and-prejudice.github.io`);
      $('copied').textContent = '복사했어요.';
    } catch { $('copied').textContent = '복사하지 못했어요. 브라우저의 복사 권한을 확인해 주세요.'; }
  });

  return {
    active: () => Boolean(exile),
    show,
    async refuse({ scene, seconds, taste }) {
      const mine = exile = { scene, line: '', ai: false };
      show();
      let line = preparedLine({ taste, seconds }), ai = false;
      try { ({ line } = await call('refusal', { scene, seconds, taste }, PATIENT)); ai = true; } catch { /* 미리 써 둔 대사로 거절한다 */ }
      if (exile !== mine) return;
      Object.assign(exile, { line, ai });
      keep(); show();
    },
  };
}
