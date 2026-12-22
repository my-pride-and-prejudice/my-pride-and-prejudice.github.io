// 완성 문구의 수식어. 여러 개를 고르면 고른 차례대로 이어진다.
// 공유 링크에는 번호만 담기므로, 이미 있는 줄의 차례는 바꾸지 말고 끝에 더한다.
export const PHRASES = [
  '자신의 취향을 녹여서',
  '영어사전을 찾아가며',
  '안 되는 영어와 씨름하며',
  '영미문학 전공자다운 면모를 선보이며',
  '조사 하나를 두고 한참 고민하며',
  '쉼표 하나까지 따져 가며',
  '원문을 소리 내어 읽어 가며',
  '직역과 의역 사이에서 갈팡질팡하며',
  '번역가의 고충을 뼈저리게 느끼며',
  '첫 문장만 열 번 고쳐 쓰며',
  '인치와 센티미터를 자로 재어 가며',
  '까다로운 취향을 조금도 굽히지 않고',
  '학창 시절 영어 선생님을 떠올리며',
  '다아시에게 마음을 빼앗긴 채',
  '엘리자베스의 편에 서서',
  '베넷 부인의 신경을 걱정하며',
  '베넷 씨처럼 빈정거리며',
  '콜린스 씨의 청혼만은 피해 가며',
  '빙리처럼 싱글벙글 웃으며',
  '오만한 태도로',
  '편견을 조금씩 내려놓으며',
  '드라마 속 장면을 떠올리며',
  '커피를 세 잔째 비우며',
  '홍차를 우려 놓고 까맣게 잊은 채',
  '잠을 줄여 가며',
  '출근길 지하철에서 흔들리며',
  '해야 할 일을 모른 척하며',
  '고양이의 방해를 이겨 내며',
  '촛불을 켜 둔 기분으로',
  '누가 시키지도 않았는데',
];

export function duration(seconds) {
  const s = Math.max(0, Math.floor(seconds)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  if (h) return m ? `${h}시간 ${m}분` : `${h}시간`;
  return m ? `${m}분` : `${s}초`;
}

export function sentence({ name, seconds, phrases }) {
  const who = `${name || '이름 없는 연성가'}님`;
  const how = phrases.length ? phrases.map((i) => PHRASES[i]).join(', ') : '공들여';
  return `${who}이 ${duration(seconds)} 동안 ${how}${phrases.length ? ',' : ''} ${who}만의 『오만과 편견』을 연성하였습니다.`;
}

/** 완성한 판에서 번역가의 번역과 똑같은 문장이 몇 개인가 */
export function agreement(work) {
  const lines = work.panes.flatMap((p) => p.lines);
  return { same: lines.filter((l, i) => l === work.scene.yang[i]).length, all: lines.length };
}
