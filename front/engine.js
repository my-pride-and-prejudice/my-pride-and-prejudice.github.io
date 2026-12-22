// 연성 엔진: 취향 여섯 개를 받아 번역문을 만든다. 브라우저와 서버가 함께 쓴다.
//
// 번역 원고(front/data) 문법
//   {해요체|하십시오체|반말}   말투
//   [이름:조사]               호칭. 받침에 맞춰 조사를 고른다
//   «원문 단위|미터법»         단위
//   그녀, 그 여자             대명사. 셋 다 받침이 없어 '그'로 바꿔도 조사는 그대로다

export const SWITCHES = [
  { id: 'tone', name: '말투', options: [
    { id: 'haeyo', label: '해요체' }, { id: 'hasipsio', label: '하십시오체' }, { id: 'banmal', label: '반말' }] },
  { id: 'honor', name: '호칭', options: [
    { id: 'title', label: '양·군 번역투' }, { id: 'name', label: '이름만' }] },
  { id: 'style', name: '직역·의역', options: [
    { id: 'free', label: '의역' }, { id: 'literal', label: '직역' }] },
  { id: 'unit', name: '단위', options: [
    { id: 'imperial', label: '마일·인치' }, { id: 'metric', label: '미터법' }] },
  { id: 'era', name: '고어 느낌', options: [
    { id: 'modern', label: '현대어' }, { id: 'antique', label: '고풍' }] },
  { id: 'pronoun', name: '대명사 있유', options: [
    { id: 'gendered', label: '그/그녀/그들' }, { id: 'neutral', label: '그/그/그들' }] },
];

export const DEFAULT_TASTE = { tone: 'haeyo', honor: 'name', style: 'free', unit: 'imperial', era: 'modern', pronoun: 'gendered' };

const NAMES = {
  '베넷': { title: '베넷 씨', name: '베넷' },
  '모리스': { title: '모리스 씨', name: '모리스' },
  '빙리': { title: '빙리 군', name: '빙리' },
  '다아시': { title: '다아시 군', name: '다아시' },
  '캐럴라인': { title: '빙리 양', name: '캐럴라인' },
  '루이자': { title: '허스트 부인', name: '루이자' },
  '엘리자베스': { title: '엘리자베스 양', name: '엘리자베스' },
  '엘리자베스 베넷': { title: '엘리자베스 베넷 양', name: '엘리자베스 베넷' },
};

// [받침 있을 때, 없을 때]
const JOSA = {
  '': ['', ''], '은': ['은', '는'], '이': ['이', '가'], '을': ['을', '를'],
  '과': ['과', '와'], '도': ['도', '도'], '이라면': ['이라면', '라면'],
};

export function hasBatchim(word) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code < 11172 && code % 28 !== 0;
}

/** 빠지거나 잘못된 값은 기본 취향으로 채운다. */
export function normalizeTaste(input = {}) {
  const taste = {};
  for (const s of SWITCHES) {
    const ok = s.options.some((o) => o.id === input[s.id]);
    taste[s.id] = ok ? input[s.id] : DEFAULT_TASTE[s.id];
  }
  return taste;
}

export function renderLine(line, taste) {
  const tone = ['haeyo', 'hasipsio', 'banmal'].indexOf(taste.tone);
  return line
    .replace(/그녀|그 여자/g, (she) => (taste.pronoun === 'neutral' ? '그' : she))
    .replace(/\{([^{}]*)\}/g, (all, body) => {
      const parts = body.split('|');
      if (parts.length !== 3) throw new Error(`말투는 세 갈래여야 합니다: ${all}`);
      return parts[tone];
    })
    .replace(/«([^|»]*)\|([^|»]*)»/g, (_, imperial, metric) => (taste.unit === 'metric' ? metric : imperial))
    .replace(/\[([^\]:]+):([^\]]*)\]/g, (all, key, josa) => {
      if (!NAMES[key] || !JOSA[josa]) throw new Error(`모르는 호칭이나 조사입니다: ${all}`);
      const name = NAMES[key][taste.honor];
      return name + JOSA[josa][hasBatchim(name) ? 0 : 1];
    });
}

export function transmute(scene, taste) {
  return scene.ko[`${taste.style}-${taste.era}`].map((line) => renderLine(line, taste));
}

// ── 5지선다 ──
export const HOUSE = 2; // 이 자리(3번)는 독자의 취향과 상관없이 늘 양진혁 번역의 문체다

const ALL_TASTES = SWITCHES.reduce((list, s) => list.flatMap((t) => s.options.map((o) => ({ ...t, [s.id]: o.id }))), [{}]);
// 독자의 취향에서 멀어지는 정도. 문체를 바꾼 선지를 먼저 쓰고, 말투나 호칭까지 바꾼 것은 모자랄 때만 쓴다
const WEIGHT = { style: 1, era: 1.5, unit: 3, honor: 4, pronoun: 5, tone: 6 };

/** 이 취향에 맞춰 결을 달리해 써 둔 선지들. 그런 원고가 없는 장면이면 빈 배열 */
function crafted(scene, i, taste) {
  if (!scene.five) return [];
  const kinds = taste.style === 'literal' ? ['faithful', 'terse', 'aloud'] : ['faithful', 'terse', 'aloud', 'bold'];
  const own = kinds.map((k) => renderLine(scene.five[`${k}-${taste.era}`][i], taste));
  return taste.style === 'literal' ? [transmute(scene, taste)[i], ...own] : own;
}

/**
 * i번째 문단의 선지 다섯 개를 { text, ai }로 돌려준다.
 * made는 AI가 지은 다섯 후보이고, 없거나 서로 겹치면 미리 써 둔 번역으로 채운다.
 */
export function fiveOptions(scene, i, taste, made) {
  const house = made ? { text: made[HOUSE], ai: true } : { text: scene.yang[i], ai: false };
  const others = [];
  const add = (text, ai) => { if (others.length < 4 && text !== house.text && !others.some((o) => o.text === text)) others.push({ text, ai }); };
  made?.forEach((text) => add(text, true));
  for (const text of crafted(scene, i, taste)) add(text, false);
  const away = (t) => SWITCHES.reduce((sum, s) => sum + (t[s.id] === taste[s.id] ? 0 : WEIGHT[s.id]), 0);
  for (const t of [...ALL_TASTES].sort((a, b) => away(a) - away(b))) add(renderLine(scene.ko[`${t.style}-${t.era}`][i], t), false);
  if (scene.spare?.[i]) add(scene.spare[i], false);
  const turn = i % 4; // 취향에 가장 가까운 선지가 늘 1번에 오지 않게 돌린다
  const options = [...others.slice(turn), ...others.slice(0, turn)];
  options.splice(HOUSE, 0, house);
  return options;
}

/** 앞뒤 문장을 낱말로 견주어 [글, 새로 바뀐 말인가] 조각을 돌려준다. */
export function diffWords(before, after) {
  const a = before.split(' '), b = after.split(' ');
  const lcs = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  const out = [];
  const push = (word, changed) => {
    const last = out[out.length - 1];
    if (last && last[1] === changed) last[0] += ' ' + word;
    else out.push([word, changed]);
  };
  let i = 0, j = 0;
  while (j < b.length) {
    if (i < a.length && a[i] === b[j]) { push(b[j], false); i++; j++; }
    else if (i < a.length && lcs[i + 1][j] >= lcs[i][j + 1]) i++;
    else { push(b[j], true); j++; }
  }
  return out;
}
