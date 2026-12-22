// Render 서버와 이야기하는 곳. 서버가 없거나 자고 있어도 앱은 이 파일 밖에서 그대로 돌아간다.
import { API_BASE } from './config.js';
import { isTrial } from './edition.js';

export async function call(name, body, wait = 75_000) {
  let res, data;
  try {
    res = await fetch(`${API_BASE}/api/${name}`.replace(/^\//, ''), {
      signal: AbortSignal.timeout(wait),
      ...(body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    });
    data = await res.json();
  } catch { throw new Error('서버에 닿지 못했어요.'); }
  if (!res.ok) throw new Error(data.error);
  return data;
}

/** 체험판은 서버 없이 돌아간다. 정식판은 서버에 무엇이 연결되어 있나. 무료 서버는 자다가 깨는 데 1분쯤 걸리므로 화면을 열자마자 묻는다 */
export const server = { ai: false, hall: false };
export const ready = isTrial() ? Promise.resolve(false) : call('status')
  .then((s) => { server.ai = Boolean(s.live); server.hall = Boolean(s.hall); return true; })
  .catch(() => false);
