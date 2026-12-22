// 같은 코드를 두 주소에 올린다. 어느 판으로 열지는 주소를 보고 정한다.
const TRIAL_HOST = 'prideandprejudice-kr.github.io';
const FULL_HOST = 'my-pride-and-prejudice.github.io';
const OPENS_AT = Date.parse('2027-01-01T10:04:23+09:00'); // 정식판을 여는 때. 화면의 날짜도 이 값에서 나온다

export const OPENS_TEXT = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).format(OPENS_AT);

export const FULL_URL = `https://${FULL_HOST}`;
export const TRIAL_URL = `https://${TRIAL_HOST}`;

/** 체험판에서는 맛보기 장면만 볼 수 있다 */
export const isTrial = (host = globalThis.location?.hostname) => host === TRIAL_HOST;

/** 정식판이 이미 열렸나 */
export const isOpen = (now = Date.now()) => now >= OPENS_AT;

/** 정식판이 열릴 때까지 남은 초. 이미 열렸거나 정식판 주소가 아니면 0 */
export function secondsToOpen(now = Date.now(), host = globalThis.location?.hostname) {
  return host === FULL_HOST ? Math.max(0, Math.ceil((OPENS_AT - now) / 1000)) : 0;
}

export function countdown(seconds) {
  const parts = [[Math.floor(seconds / 86400), '일'], [Math.floor(seconds / 3600) % 24, '시간'], [Math.floor(seconds / 60) % 60, '분'], [seconds % 60, '초']];
  return parts.slice(parts.findIndex(([n], i) => n || i === 3)).map(([n, unit]) => `${n}${unit}`).join(' ');
}
