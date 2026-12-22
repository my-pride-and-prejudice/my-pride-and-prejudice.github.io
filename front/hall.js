// 연성 전시실: 여러 사람이 걸어 둔 연성 기록을 보여 준다.
import { SCENES } from './data/scenes.js';
import { PHRASES, sentence } from './phrases.js';
import { call } from './api.js';
import { el } from './picture.js';

const $ = (id) => document.getElementById(id);
const day = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' });

function card(work) {
  const scene = SCENES.find((s) => s.id === work.scene);
  if (!scene) return '';
  // 저장된 뒤에 수식어 목록이 달라졌을 수 있으므로 아는 번호만 쓴다
  const text = sentence({ ...work, phrases: work.phrases.filter((i) => i in PHRASES) });
  return el('li', {},
    el('p', { textContent: text }),
    el('small', { textContent: `${scene.label} · ${day.format(new Date(work.created_at))}` }));
}

let visit = 0;
export async function openHall() {
  const mine = ++visit;
  $('works').replaceChildren();
  $('hallNote').textContent = '전시실 문을 여는 중이에요. 서버가 자고 있었다면 1분쯤 걸려요.';
  try {
    const { works } = await call('hall');
    if (mine !== visit) return;
    $('works').replaceChildren(...works.map(card));
    $('hallNote').textContent = works.length ? '' : '아직 걸린 작품이 없어요. 첫 작품을 걸어 보세요.';
  } catch {
    if (mine === visit) $('hallNote').textContent = '지금은 전시실을 열지 못했어요. 구경하기와 연성하기는 그대로 하실 수 있어요.';
  }
}
