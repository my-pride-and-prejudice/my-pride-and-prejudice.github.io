import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SCENES, leastSeconds } from '../front/data/scenes.js';
import { FULL_URL, TRIAL_URL } from '../front/edition.js';
import { connectHall } from './hall.js';
import { PHRASES } from '../front/phrases.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FRONT = join(ROOT, 'front') + sep;
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png' };
const WINDOW = 10 * 60_000; // 아래 한도는 모두 10분 동안의 횟수
const HANGS = { visitor: 5, all: 60, message: '전시실이 붐벼요. 10분쯤 뒤에 다시 걸어 주세요.' };
const FRONTS = [FULL_URL, TRIAL_URL]; // 화면을 GitHub Pages에 둘 때 허락할 주소

class UserError extends Error { constructor(status, message) { super(message); this.status = status; } }

export function createServer({ hall = connectHall() } = {}) {
  let hits = [];

  function limit(req, rule) {
    // 프록시 뒤에서는 이 머리말의 첫 값을 방문자로 본다. 꾸며 낼 수 있으므로 전체 한도(all)를 함께 둔다
    const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
    const now = Date.now();
    hits = hits.filter((h) => now - h.at < WINDOW);
    const same = hits.filter((h) => h.rule === rule);
    if (same.length >= rule.all || same.filter((h) => h.ip === ip).length >= rule.visitor) throw new UserError(429, rule.message);
    hits.push({ ip, rule, at: now });
  }

  async function readBody(req) {
    let raw = '';
    for await (const chunk of req) if ((raw += chunk).length > 4000) throw new UserError(413, '보낸 내용이 너무 길어요.');
    try { return JSON.parse(raw); } catch { throw new UserError(400, '보낸 내용을 읽지 못했어요.'); }
  }

  async function hang(req) {
    const body = await readBody(req);
    const scene = SCENES.find((s) => s.id === body?.scene);
    const { seconds, phrases } = body ?? {};
    const name = typeof body?.name === 'string' ? body.name.replace(/[\p{C}\s]+/gu, ' ').trim() : '';
    if (!scene || name.length > 20
      || !Number.isInteger(seconds) || seconds < leastSeconds(scene) || seconds > 360_000
      || !Array.isArray(phrases) || new Set(phrases).size !== phrases.length || !phrases.every((i) => Number.isInteger(i) && i >= 0 && i < PHRASES.length)) throw new UserError(400, '전시실에 걸 수 없는 기록이에요.');
    limit(req, HANGS);
    await hall.add({ scene: scene.id, name, seconds, phrases });
  }

  async function useHall(work) {
    if (!hall) throw new UserError(503, '이 서버에는 전시실이 연결되어 있지 않아요.');
    try { return await work(); }
    catch (err) {
      if (err instanceof UserError) throw err;
      console.error(err.message);
      throw new UserError(502, '전시실에 닿지 못했어요. 잠시 뒤 다시 해 주세요.');
    }
  }

  const json = (res, status, data) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(data)); };

  return http.createServer(async (req, res) => {
    res.setHeader('x-content-type-options', 'nosniff');
    if (req.url.startsWith('/api/')) {
      res.setHeader('access-control-allow-origin', FRONTS.includes(req.headers.origin) ? req.headers.origin : FULL_URL);
      res.setHeader('vary', 'origin');
      res.setHeader('access-control-allow-headers', 'content-type');
      if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
    }
    try {
      const { pathname } = new URL(req.url, 'http://localhost');
      if (pathname === '/api/status') return json(res, 200, { hall: Boolean(hall) });
      if (pathname === '/api/hall') {
        if (req.method === 'GET') return json(res, 200, { works: await useHall(() => hall.list()) });
        if (req.method !== 'POST') throw new UserError(405, 'GET이나 POST로 보내 주세요.');
        await useHall(() => hang(req));
        return json(res, 201, { hung: true });
      }
      // 내보내는 것은 첫 화면과 front 폴더뿐이다
      const file = pathname === '/' ? join(ROOT, 'index.html') : normalize(join(ROOT, decodeURIComponent(pathname)));
      if (pathname !== '/' && !file.startsWith(FRONT)) throw new UserError(404, '없는 주소예요.');
      const data = await readFile(file).catch(() => { throw new UserError(404, '없는 주소예요.'); });
      res.writeHead(200, { 'content-type': `${TYPES[extname(file)] ?? 'application/octet-stream'}; charset=utf-8` });
      res.end(data);
    } catch (err) {
      if (!(err instanceof UserError)) console.error(err);
      json(res, err.status ?? 500, { error: err instanceof UserError ? err.message : '문제가 생겼어요. 잠시 뒤 다시 해 주세요.' });
    }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const port = process.env.PORT || 3000;
  createServer().listen(port, '0.0.0.0', () => console.log(`http://localhost:${port}`));
}
