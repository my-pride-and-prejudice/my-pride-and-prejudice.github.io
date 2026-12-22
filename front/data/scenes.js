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
    plaque: { title: '베넷 씨와 베넷 부인, 빙리 군을 논하다', name: '베넷 부부, 빙리 얘기하는 중' },
    en: ch1en,
    ko: { 'free-modern': ch1fm, 'literal-modern': ch1lm, 'free-antique': ch1fa, 'literal-antique': ch1la },
  },
  {
    id: 'ch8', label: '8장 진흙길 장면', chapter: 'CHAPTER VIII.', hasUnits: true,
    plaque: { title: '엘리자베스 양의 진흙길, 다아시 군의 찬탄', name: '엘리자베스 눈이 더 반짝였다는 다아시' },
    en: ch8en,
    ko: { 'free-modern': ch8fm, 'literal-modern': ch8lm, 'free-antique': ch8fa, 'literal-antique': ch8la },
  },
];
