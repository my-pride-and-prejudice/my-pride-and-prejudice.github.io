// 연성 전시실: 완성한 연성 기록을 Supabase에 걸고 꺼내 온다.
const COLUMNS = 'name,scene,seconds,phrases,created_at';
const FRESH = 15_000; // 이 동안은 같은 목록을 다시 묻지 않는다

export function connectHall({ url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY } = {}) {
  if (!url || !key) return null;
  const table = `${new URL(url).origin}/rest/v1/works`;
  const headers = { apikey: key, 'content-type': 'application/json' };
  if (key.startsWith('eyJ')) headers.authorization = `Bearer ${key}`; // 예전 모양(JWT)의 service_role 키

  async function call(address, options = {}) {
    const res = await fetch(address, { ...options, headers: { ...headers, ...options.headers }, signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`Supabase ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return res;
  }

  let shelf = { at: 0, works: [] };
  return {
    async list() {
      if (Date.now() - shelf.at < FRESH) return shelf.works;
      const works = await (await call(`${table}?select=${COLUMNS}&order=created_at.desc&limit=30`)).json();
      shelf = { at: Date.now(), works };
      return works;
    },
    async add(work) {
      await call(table, { method: 'POST', headers: { prefer: 'return=minimal' }, body: JSON.stringify(work) });
      shelf.at = 0;
    },
  };
}
