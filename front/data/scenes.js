import ch1en from './ch1.en.js';
import ch1fm from './ch1.free-modern.js';
import ch1lm from './ch1.literal-modern.js';
import ch1fa from './ch1.free-antique.js';
import ch1la from './ch1.literal-antique.js';
import ch1yang from './ch1.yang.js';
import ch1five from './ch1.five.js';
import ch8en from './ch8.en.js';
import ch8fm from './ch8.free-modern.js';
import ch8lm from './ch8.literal-modern.js';
import ch8fa from './ch8.free-antique.js';
import ch8la from './ch8.literal-antique.js';
import ch8yang from './ch8.yang.js';
import ch8five from './ch8.five.js';

export const MIN_SECONDS = 60; // 한 폭에 적어도 들여야 하는 시간
const PATIENCE = 23 * 60; // 엘리자베스가 참아 주는 한계. 이만큼 들이지 않고 끝내려 하면 거절당한다

/** 전시에 걸 수 있는 가장 짧은 시간. 맛보기 장면에는 엘리자베스가 나서지 않는다 */
export const leastSeconds = (scene) => (scene.trial ? scene.panes.length * MIN_SECONDS : PATIENCE);

export const SCENES = [
  {
    id: 'ch1', label: '1장 전문', chapter: 'CHAPTER I.', hasUnits: false,
    panes: [2, 7, 5, 4, 5, 5, 5, 1], // 공들여 연성할 때 한 폭에 담는 문단 수
    plaque: { title: '베넷 씨와 베넷 부인, 빙리 군을 논하다', name: '베넷 부부, 빙리 얘기하는 중' },
    en: ch1en, yang: ch1yang, five: ch1five, // five: 결을 달리해 쓴 선지 원고
    // 대사도 호칭도 없어 다섯 선지를 채우지 못하는 문단에 더해 둔 번역
    spare: {
      0: '돈 많은 총각이라면 당연히 아내를 찾고 있을 것이다. 세상 사람들은 모두 그렇게 믿는다.',
      1: '그런 총각이 동네에 나타나면, 그가 무슨 생각을 하는지는 아무도 모른다. 하지만 동네 사람들은 그 믿음이 워낙 굳어서, 그를 벌써 어느 집 딸의 남편감으로 점찍어 둔다.',
      8: '그 말이면 충분했다. 부인은 기다렸다는 듯 이야기를 시작했다.',
    },
    ko: { 'free-modern': ch1fm, 'literal-modern': ch1lm, 'free-antique': ch1fa, 'literal-antique': ch1la },
  },
  {
    id: 'ch8', label: '8장 진흙길 장면', chapter: 'CHAPTER VIII.', hasUnits: true, trial: true,
    panes: [4, 4, 3],
    plaque: { title: '엘리자베스 양의 진흙길, 다아시 군의 찬탄', name: '엘리자베스 눈이 더 반짝였다는 다아시' },
    en: ch8en, yang: ch8yang, five: ch8five, // five: 결을 달리해 쓴 선지 원고
    ko: { 'free-modern': ch8fm, 'literal-modern': ch8lm, 'free-antique': ch8fa, 'literal-antique': ch8la },
  },
];

/** n번째 폭에 들어가는 문단의 [시작, 끝) */
export function paneRange(scene, n) {
  const from = scene.panes.slice(0, n).reduce((a, b) => a + b, 0);
  return [from, from + scene.panes[n]];
}
