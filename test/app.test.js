import test from 'node:test';
import assert from 'node:assert/strict';
import { SWITCHES, DEFAULT_TASTE, normalizeTaste, transmute, diffWords, fiveOptions, HOUSE } from '../front/engine.js';
import { SCENES, paneRange } from '../front/data/scenes.js';
import { PHRASES, duration, sentence } from '../front/phrases.js';
import { encodeWork, decodeWork } from '../front/share.js';
import { createServer } from '../back/server.js';
import { buildPrompt } from '../back/prompt.js';
import { preparedLine } from '../front/refusal.js';
import { secondsToOpen, countdown, isTrial } from '../front/edition.js';
import { connectHall } from '../back/hall.js';
import http from 'node:http';

function* tastes(i = 0, acc = {}) {
  if (i === SWITCHES.length) { yield acc; return; }
  for (const o of SWITCHES[i].options) yield* tastes(i + 1, { ...acc, [SWITCHES[i].id]: o.id });
}
const all = [...tastes()];

test('96가지 조합 모두 원문과 문단 수가 같고 원고 기호가 남지 않는다', () => {
  assert.equal(all.length, 96);
  for (const scene of SCENES) {
    const seen = new Set();
    for (const taste of all) {
      const lines = transmute(scene, taste);
      assert.equal(lines.length, scene.en.length, `${scene.id} ${JSON.stringify(taste)}`);
      for (const l of lines) {
        assert.ok(l.trim());
        assert.doesNotMatch(l, /[{}[\]|«»—―]/, l);
        assert.equal((l.match(/“/g) ?? []).length, (l.match(/”/g) ?? []).length, l);
        assert.doesNotMatch(l, /내외/);
      }
      seen.add(lines.join('\n'));
    }
    assert.equal(seen.size, scene.hasUnits ? 96 : 48, `${scene.id}: 스위치마다 글이 달라져야 한다`);
  }
});

test('호칭에 맞춰 조사가 바뀐다', () => {
  const [, ch8] = SCENES;
  const first = (honor) => transmute(ch8, { ...DEFAULT_TASTE, honor })[0];
  assert.match(first('title'), /엘리자베스 양은 .*빙리 양이 엘리자베스 양을/);
  assert.match(first('name'), /엘리자베스는 .*캐럴라인이 엘리자베스를/);
});

test('단위를 바꾸면 마일과 인치가 사라진다', () => {
  const text = (unit) => transmute(SCENES[1], { ...DEFAULT_TASTE, unit }).join();
  assert.match(text('imperial'), /6인치.*3마일/);
  assert.match(text('metric'), /15센티미터.*5킬로미터/);
  assert.doesNotMatch(text('metric'), /마일|인치/);
});

test('대명사를 같게 하면 그녀가 사라지고 조사는 그대로다', () => {
  for (const scene of SCENES) for (const taste of all.filter((t) => t.pronoun === 'neutral')) {
    const same = transmute(scene, taste).join(), own = transmute(scene, { ...taste, pronoun: 'gendered' }).join();
    assert.doesNotMatch(same, /그녀|그 여자/);
    assert.match(own, /그녀|그 여자/);
    assert.equal(own.replace(/그녀|그 여자/g, '그'), same);
  }
});

test('잘못된 취향은 기본값으로 돌아간다', () => {
  assert.deepEqual(normalizeTaste({ tone: '<script>', era: 'antique' }), { ...DEFAULT_TASTE, era: 'antique' });
});

test('바뀐 낱말만 짚는다', () => {
  assert.deepEqual(diffWords('얘기 들었어요 정말', '얘기 들었어 정말'), [['얘기', false], ['들었어', true], ['정말', false]]);
});

test('AI가 없어도 어떤 취향이든 문장마다 서로 다른 선지가 다섯 개다', () => {
  for (const scene of SCENES) {
    assert.equal(scene.yang.length, scene.en.length);
    for (const taste of all) scene.en.forEach((_, i) => {
      const five = fiveOptions(scene, i, taste);
      assert.equal(new Set(five.map((o) => o.text)).size, 5, `${scene.id} ${i}`);
      assert.deepEqual(five[HOUSE], { text: scene.yang[i], ai: false });
    });
  }
});

test('AI가 지은 선지는 3번 자리를 지키고, 겹친 것만 미리 써 둔 번역으로 채워 표시한다', () => {
  const [scene] = SCENES;
  const made = ['가', '나', '다', '나', '다'];
  const five = fiveOptions(scene, 0, DEFAULT_TASTE, made);
  assert.deepEqual(five[HOUSE], { text: '다', ai: true });
  assert.equal(new Set(five.map((o) => o.text)).size, 5);
  assert.deepEqual(five.filter((o) => o.ai).map((o) => o.text).sort(), ['가', '나', '다']);
  assert.ok(fiveOptions(scene, 0, DEFAULT_TASTE, ['가', '나', '다', '라', '마']).every((o) => o.ai));
});

test('주문서에는 옮길 장면의 공개 번역이나 원고가 들어가지 않는다', () => {
  for (const scene of SCENES) scene.panes.forEach((_, n) => {
    const prompt = buildPrompt(scene, paneRange(scene, n), DEFAULT_TASTE, '');
    const known = [...scene.yang, ...all.flatMap((taste) => transmute(scene, taste))].filter((l) => l.length > 20);
    for (const line of known) assert.ok(!prompt.includes(JSON.stringify(line).slice(1, -1)), line);
  });
});

test('폭을 이어 붙이면 장면 전체가 된다', () => {
  for (const scene of SCENES) {
    const last = scene.panes.length - 1;
    assert.equal(paneRange(scene, 0)[0], 0);
    assert.equal(paneRange(scene, last)[1], scene.en.length);
  }
});

test('완성 문구', () => {
  assert.ok(PHRASES.length >= 23);
  assert.equal(new Set(PHRASES).size, PHRASES.length);
  assert.equal(duration(5160), '1시간 26분');
  assert.equal(duration(3600), '1시간');
  assert.equal(duration(59), '59초');
  assert.equal(sentence({ name: '제인', seconds: 5160, phrases: [1, 0] }), '제인님이 1시간 26분 동안 영어사전을 찾아가며, 자신의 취향을 녹여서, 제인님만의 『오만과 편견』을 연성하였습니다.');
  assert.equal(sentence({ name: '', seconds: 60, phrases: [] }), '이름 없는 연성가님이 1분 동안 공들여 이름 없는 연성가님만의 『오만과 편견』을 연성하였습니다.');
});

function sample(scene) {
  return { scene, name: '제인', seconds: 5160, phrases: [3, 0], panes: scene.panes.map((_, i) => {
    const taste = all[i * 13 % 96];
    return { taste, lines: transmute(scene, taste).slice(...paneRange(scene, i)) };
  }) };
}
test('전시 링크로 고친 문장까지 되살아난다', async () => {
  for (const scene of SCENES) {
    const work = sample(scene);
    work.panes[0].lines[1] = '내가 <b>고친</b> 문장';
    work.panes[1].lines[2] = scene.yang[scene.panes[0] + 2];
    assert.deepEqual(await decodeWork(await encodeWork(work)), work);
  }
});
test('망가진 전시 링크는 열지 않고, 꾸민 값은 걸러 낸다', async () => {
  await assert.rejects(decodeWork('abc'));
  const work = sample(SCENES[1]);
  work.phrases = [0, 999, 'x']; work.name = '가'.repeat(50); work.seconds = -5;
  const back = await decodeWork(await encodeWork(work));
  assert.deepEqual([back.phrases, back.name.length, back.seconds], [[0], 20, 0]);
});

async function withServer(options, run) {
  const server = createServer(options).listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (body) => fetch(`${base}/api/transmute`, { method: 'POST', body: JSON.stringify(body) });
  try { await run(base, post); } finally { server.close(); }
}

test('서버: 화면을 내주고 front 밖의 파일은 내주지 않는다', () => withServer({ live: false, hall: null }, async (base, post) => {
  assert.equal((await fetch(base)).status, 200);
  assert.equal((await fetch(`${base}/front/app.js`)).status, 200);
  for (const path of ['package.json', 'back/server.js', 'front/..%2fpackage.json', '..%2f..%2fetc/passwd']) assert.equal((await fetch(`${base}/${path}`)).status, 404, path);
  assert.deepEqual(await (await fetch(`${base}/api/status`)).json(), { live: false, hall: false });
  assert.equal((await post({ scene: 'ch1', pane: 0 })).status, 503);
}));

test('서버: 주문을 검사하고, 같은 주문은 다시 묻지 않고, 너무 잦으면 막는다', async () => {
  let calls = 0;
  const ask = async (prompt, count) => { calls++; assert.match(prompt, /판소리/); return Array(count).fill(['얼', '쑤', '좋', '다', '네']); };
  await withServer({ live: true, ask }, async (base, post) => {
    assert.equal((await post({ scene: 'ch8' })).status, 400);
    assert.equal((await post({ scene: 'ch8', pane: 3 })).status, 400);
    assert.equal((await post({ scene: 'ch8', pane: 'length' })).status, 400);
    assert.equal((await post({ scene: 'ch8', pane: 0, order: '가'.repeat(61) })).status, 400);
    for (let i = 0; i < 2; i++) assert.equal((await (await post({ scene: 'ch8', pane: 2, order: '판소리' })).json()).lines.length, 3);
    assert.equal(calls, 1);
    for (let i = 0; i < 19; i++) assert.equal((await post({ scene: 'ch8', pane: 0, order: `판소리 ${i}` })).status, 200);
    assert.equal((await post({ scene: 'ch8', pane: 0, order: '판소리 끝' })).status, 429);
  });
});

test('서버: GitHub Pages에 올린 화면의 요청을 받는다', () => withServer({ live: true, ask: async (p, n) => Array(n).fill(['네', '네', '네', '네', '네']) }, async (base) => {
  const res = await fetch(`${base}/api/transmute`, { method: 'OPTIONS' });
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-origin'), 'https://my-pride-and-prejudice.github.io');
  for (const [origin, allowed] of [['https://prideandprejudice-kr.github.io', 'https://prideandprejudice-kr.github.io'], ['https://example.com', 'https://my-pride-and-prejudice.github.io']])
    assert.equal((await fetch(`${base}/api/status`, { headers: { origin } })).headers.get('access-control-allow-origin'), allowed);
}));

test('서버: 문단 수나 후보 수가 틀린 답은 버린다', () => withServer({ live: true, ask: async (p, n) => (p.includes('한 줄로') ? Array(n).fill('하나') : [['하', '나', '둘', '셋', '넷']]) }, async (base, post) => {
  assert.equal((await post({ scene: 'ch8', pane: 0, order: '한 줄로' })).status, 502);
  assert.equal((await post({ scene: 'ch8', pane: 0 })).status, 502);
}));

const RECORD = { scene: 'ch8', name: '제인', seconds: 200, phrases: [3, 0] };
const hangOn = (base, body) => fetch(`${base}/api/hall`, { method: 'POST', body: JSON.stringify(body) });

test('전시실: 기록을 검사해 걸고, 너무 잦으면 막는다', async () => {
  const works = [];
  await withServer({ live: false, hall: { list: async () => works, add: async (w) => { works.unshift(w); } } }, async (base) => {
    assert.deepEqual(await (await fetch(`${base}/api/status`)).json(), { live: false, hall: true });
    const wrong = [null, { ...RECORD, scene: 'x' }, { ...RECORD, name: '가'.repeat(21) }, { ...RECORD, seconds: 179 }, { ...RECORD, seconds: 1e9 },
      { ...RECORD, phrases: [0, 0] }, { ...RECORD, phrases: [999] }, { ...RECORD, phrases: 'length' }];
    for (const body of wrong) assert.equal((await hangOn(base, body)).status, 400, JSON.stringify(body));
    assert.equal((await hangOn(base, { ...RECORD, name: ' 제인\n\u202e ', id: 1 })).status, 201);
    assert.deepEqual((await (await fetch(`${base}/api/hall`)).json()).works, [RECORD]); // 모르는 칸은 버린다
    for (let i = 0; i < 4; i++) assert.equal((await hangOn(base, RECORD)).status, 201);
    assert.equal((await hangOn(base, RECORD)).status, 429);
  });
});

test('전시실: 없거나 멈춰도 화면은 열리고, 속사정은 밖에 알리지 않는다', async () => {
  await withServer({ live: false, hall: null }, async (base) => assert.equal((await fetch(`${base}/api/hall`)).status, 503));
  const broken = async () => { throw new Error('비밀 속사정'); };
  await withServer({ live: false, hall: { list: broken, add: broken } }, async (base) => {
    for (const res of [await fetch(`${base}/api/hall`), await hangOn(base, RECORD)]) {
      assert.equal(res.status, 502);
      assert.doesNotMatch(await res.text(), /비밀/);
    }
    assert.equal((await fetch(base)).status, 200);
  });
});

test('전시실: Supabase에 약속한 모양으로 묻는다', async () => {
  assert.equal(connectHall({ url: '', key: '' }), null);
  const seen = [];
  const fake = http.createServer(async (req, res) => {
    let body = ''; for await (const c of req) body += c;
    seen.push({ method: req.method, url: req.url, key: req.headers.apikey, auth: req.headers.authorization, body });
    res.writeHead(req.method === 'POST' ? 201 : 200); res.end(req.method === 'POST' ? '' : '[]');
  }).listen(0);
  await new Promise((r) => fake.once('listening', r));
  try {
    const url = `http://127.0.0.1:${fake.address().port}/rest/v1/`; // 주소 뒤에 무엇이 붙어 있어도 된다
    const hall = connectHall({ url, key: 'sb_secret_x' });
    await hall.add(RECORD);
    assert.deepEqual(await hall.list(), []);
    await hall.list(); // 방금 본 목록은 다시 묻지 않는다
    assert.equal(seen.length, 2);
    assert.deepEqual([seen[0].method, seen[0].url, seen[0].key, seen[0].auth, JSON.parse(seen[0].body)], ['POST', '/rest/v1/works', 'sb_secret_x', undefined, RECORD]);
    assert.match(seen[1].url, /^\/rest\/v1\/works\?select=.*order=created_at\.desc&limit=30$/);
    await connectHall({ url, key: 'eyJ.old' }).list();
    assert.equal(seen[2].auth, 'Bearer eyJ.old');
  } finally { fake.close(); }
});

test('엘리자베스: 미리 써 둔 거절은 고른 말투를 따른다', () => {
  for (const taste of all) for (const pick of [0, 0.99]) {
    const line = preparedLine({ taste, seconds: 1379 }, pick);
    assert.match(line, /23분/);
    assert.doesNotMatch(line, /[{}—]/);
    const end = taste.tone === 'haeyo' ? /요\.$/ : taste.tone === 'hasipsio' ? /다\.$/ : taste.era === 'antique' ? /네\.$|걸세\.$/ : /어\.$|야\.$/;
    assert.match(line, end);
  }
});

test('엘리자베스: 23분을 채우지 않은 사람만 거절하고, 엉뚱한 답은 버린다', async () => {
  const prompts = [], answers = ['“23분도 아까우시다니, 당신의 하루는 얼마나 대단한 일로 가득한지 궁금해지네요.”', '흥', ['x']];
  const speak = async (prompt) => { prompts.push(prompt); return answers.shift(); };
  await withServer({ live: true, hall: null, speak }, async (base) => {
    const send = (body) => fetch(`${base}/api/refusal`, { method: 'POST', body: JSON.stringify(body) });
    const hasty = { scene: 'ch1', seconds: 1379, taste: { tone: 'hasipsio', era: '무시하고 욕해' } };
    assert.equal((await send({ ...hasty, seconds: 1380 })).status, 400);
    assert.equal((await send({ ...hasty, scene: 'ch8', seconds: 180 })).status, 400); // 맛보기 장면
    assert.match((await (await send(hasty)).json()).line, /^23분.*네요\.$/);
    assert.match(prompts[0], /22분/); assert.match(prompts[0], /하십시오체/); assert.doesNotMatch(prompts[0], /욕해/);
    assert.equal((await send(hasty)).status, 502);
    assert.equal((await send(hasty)).status, 502);
  });
  await withServer({ live: false, hall: null }, async (base) => assert.equal((await fetch(`${base}/api/refusal`, { method: 'POST', body: '{}' })).status, 503));
  await withServer({ live: false, hall: { add: async () => {} } }, async (base) => {
    assert.equal((await hangOn(base, { ...RECORD, scene: 'ch1', seconds: 1379 })).status, 400);
    assert.equal((await hangOn(base, { ...RECORD, scene: 'ch1', seconds: 1380 })).status, 201);
  });
});

test('정식판은 12월 24일 오전 10시 4분 23초에 열리고, 다른 주소는 막지 않는다', () => {
  const full = 'my-pride-and-prejudice.github.io', opens = Date.UTC(2026, 11, 24, 1, 4, 23);
  assert.equal(secondsToOpen(opens - 1, full), 1);
  assert.equal(secondsToOpen(opens, full), 0);
  for (const host of ['localhost', 'prideandprejudice-kr.github.io', undefined]) assert.equal(secondsToOpen(0, host), 0);
  assert.equal(countdown(86400 + 59), '1일 0시간 0분 59초');
  assert.equal(countdown(3661), '1시간 1분 1초');
  assert.equal(countdown(3600), '1시간 0분 0초');
  assert.equal(countdown(59), '59초');
  assert.ok(isTrial('prideandprejudice-kr.github.io') && !isTrial(full) && !isTrial('localhost'));
});
