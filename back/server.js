import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { normalizeTaste, transmute } from '../front/engine.js';
import { SCENES, paneRange } from '../front/data/scenes.js';
import { buildPrompt } from './prompt.js';
import { askGemini } from './gemini.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FRONT = join(ROOT, 'front') + sep;
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png' };
const PER_VISITOR = 20, PER_ALL = 80, WINDOW = 10 * 60_000; // 10분에 한 사람 20폭, 모두 합쳐 80폭
const FRONT_ORIGIN = 'https://my-pride-and-prejudice.github.io'; // 화면을 GitHub Pages에 둘 때 허락할 주소

class UserError extends Error { constructor(status, message) { super(message); this.status = status; } }

export function createServer({ ask = askGemini, live = Boolean(process.env.GEMINI_API_KEY) } = {}) {
  const cache = new Map();
  let hits = [];

  function limit(ip) {
    const now = Date.now();
    hits = hits.filter((h) => now - h.at < WINDOW);
    if (hits.length >= PER_ALL || hits.filter((h) => h.ip === ip).length >= PER_VISITOR)
      throw new UserError(429, '연성 주문이 많이 밀렸어요. 10분쯤 뒤에 다시 해 주세요.');
    hits.push({ ip, at: now });
  }

  async function order(req) {
    if (!live) throw new UserError(503, '이 서버에는 AI 열쇠가 연결되어 있지 않아요.');
    let raw = '';
    for await (const chunk of req) if ((raw += chunk).length > 4000) throw new UserError(413, '주문이 너무 길어요.');
    let body;
    try { body = JSON.parse(raw); } catch { throw new UserError(400, '주문을 읽지 못했어요.'); }
    const scene = SCENES.find((s) => s.id === body?.scene);
    const text = typeof body?.order === 'string' ? body.order.trim() : '';
    if (!scene || !Number.isInteger(body.pane) || !(body.pane in scene.panes)) throw new UserError(400, '어느 폭인지 알 수 없어요.');
    if (text.length > 60) throw new UserError(400, '주문은 60자까지 적을 수 있어요.');
    const taste = normalizeTaste(body.taste);
    const [from, to] = paneRange(scene, body.pane);

    const key = JSON.stringify([scene.id, body.pane, taste, text]);
    if (cache.has(key)) return cache.get(key);
    // 프록시 뒤에서는 이 머리말의 첫 값을 방문자로 본다. 꾸며 낼 수 있으므로 전체 한도(PER_ALL)를 함께 둔다
    limit((req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim());

    let lines;
    try { lines = await ask(buildPrompt(scene, [from, to], taste, transmute(scene, taste).slice(from, to), text), to - from); }
    catch (err) {
      console.error(err.message);
      throw err.status === 429 ? new UserError(429, '오늘 쓸 수 있는 AI 사용량이 찼어요. 나중에 다시 해 주세요.') : new UserError(502, 'AI가 답하지 못했어요. 잠시 뒤 다시 해 주세요.');
    }
    if (!Array.isArray(lines) || lines.length !== to - from || !lines.every((four) => Array.isArray(four) && four.length === 4 && four.every((l) => typeof l === 'string' && l.trim())))
      throw new UserError(502, '문단 수가 원문과 맞지 않아 버렸어요. 다시 연성해 주세요.');
    if (cache.size >= 500) cache.delete(cache.keys().next().value);
    cache.set(key, lines);
    return lines;
  }

  const json = (res, status, data) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(data)); };

  return http.createServer(async (req, res) => {
    res.setHeader('x-content-type-options', 'nosniff');
    if (req.url.startsWith('/api/')) {
      res.setHeader('access-control-allow-origin', FRONT_ORIGIN);
      res.setHeader('access-control-allow-headers', 'content-type');
      if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
    }
    try {
      const { pathname } = new URL(req.url, 'http://localhost');
      if (pathname === '/api/status') return json(res, 200, { live });
      if (pathname === '/api/transmute') {
        if (req.method !== 'POST') throw new UserError(405, 'POST로 보내 주세요.');
        return json(res, 200, { lines: await order(req) });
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
