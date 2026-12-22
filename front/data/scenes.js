import ch1en from './ch1.en.js';
import ch1fm from './ch1.free-modern.js';
import ch1lm from './ch1.literal-modern.js';
import ch1fa from './ch1.free-antique.js';
import ch1la from './ch1.literal-antique.js';
import ch8en from './ch8.en.js';
import ch8fm from './ch8.free-modern.js';
import ch8lm from './ch8.literal-modern.js';
import ch8fa from './ch8.free-antique.js';
import ch8la from './ch8.literal-antique.js';

export const SCENES = [
  {
    id: 'ch1', label: '1장 전문', chapter: 'CHAPTER I.', hasUnits: false,
    panes: [2, 7, 5, 4, 5, 5, 5, 1], // 공들여 연성할 때 한 폭에 담는 문단 수
    plaque: { title: '베넷 씨와 베넷 부인, 빙리 군을 논하다', name: '베넷 부부, 빙리 얘기하는 중' },
    en: ch1en,
    ko: { 'free-modern': ch1fm, 'literal-modern': ch1lm, 'free-antique': ch1fa, 'literal-antique': ch1la },
  },
  {
    id: 'ch8', label: '8장 진흙길 장면', chapter: 'CHAPTER VIII.', hasUnits: true,
    panes: [4, 4, 3],
    plaque: { title: '엘리자베스 양의 진흙길, 다아시 군의 찬탄', name: '엘리자베스 눈이 더 반짝였다는 다아시' },
    en: ch8en,
    ko: { 'free-modern': ch8fm, 'literal-modern': ch8lm, 'free-antique': ch8fa, 'literal-antique': ch8la },
  },
];

/** n번째 폭에 들어가는 문단의 [시작, 끝) */
export function paneRange(scene, n) {
  const from = scene.panes.slice(0, n).reduce((a, b) => a + b, 0);
  return [from, from + scene.panes[n]];
}
