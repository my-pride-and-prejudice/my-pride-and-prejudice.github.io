import test from 'node:test';
import assert from 'node:assert/strict';
import { SWITCHES, DEFAULT_TASTE, normalizeTaste, transmute, diffWords } from '../front/engine.js';
import { SCENES } from '../front/data/scenes.js';
import { createServer } from '../back/server.js';

function* tastes(i = 0, acc = {}) {
  if (i === SWITCHES.length) { yield acc; return; }
  for (const o of SWITCHES[i].options) yield* tastes(i + 1, { ...acc, [SWITCHES[i].id]: o.id });
}
const all = [...tastes()];

test('48가지 조합 모두 원문과 문단 수가 같고 원고 기호가 남지 않는다', () => {
  assert.equal(all.length, 48);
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
    assert.equal(seen.size, scene.hasUnits ? 48 : 24, `${scene.id}: 스위치마다 글이 달라져야 한다`);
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

test('잘못된 취향은 기본값으로 돌아간다', () => {
  assert.deepEqual(normalizeTaste({ tone: '<script>', era: 'antique' }), { ...DEFAULT_TASTE, era: 'antique' });
});

test('바뀐 낱말만 짚는다', () => {
  assert.deepEqual(diffWords('얘기 들었어요 정말', '얘기 들었어 정말'), [['얘기', false], ['들었어', true], ['정말', false]]);
});

async function withServer(options, run) {
  const server = createServer(options).listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (body) => fetch(`${base}/api/transmute`, { method: 'POST', body: JSON.stringify(body) });
  try { await run(base, post); } finally { server.close(); }
}

test('서버: 화면을 내주고 front 밖의 파일은 내주지 않는다', () => withServer({ live: false }, async (base, post) => {
  assert.equal((await fetch(base)).status, 200);
  assert.equal((await fetch(`${base}/..%2fpackage.json`)).status, 404);
  assert.deepEqual(await (await fetch(`${base}/api/status`)).json(), { live: false });
  assert.equal((await post({ scene: 'ch1', order: '판소리처럼' })).status, 503);
}));

test('서버: 주문을 검사하고, 같은 주문은 다시 묻지 않고, 너무 잦으면 막는다', async () => {
  let calls = 0;
  const ask = async (prompt, count) => { calls++; assert.match(prompt, /판소리/); return Array(count).fill('얼쑤'); };
  await withServer({ live: true, ask }, async (base, post) => {
    assert.equal((await post({ scene: 'ch1', order: '' })).status, 400);
    assert.equal((await post({ scene: 'ch1', order: '가'.repeat(61) })).status, 400);
    for (let i = 0; i < 2; i++) assert.equal((await (await post({ scene: 'ch8', order: '판소리' })).json()).lines.length, 11);
    assert.equal(calls, 1);
    for (let i = 0; i < 4; i++) assert.equal((await post({ scene: 'ch8', order: `판소리 ${i}` })).status, 200);
    assert.equal((await post({ scene: 'ch8', order: '판소리 끝' })).status, 429);
  });
});

test('서버: 문단 수가 틀린 답은 버린다', () => withServer({ live: true, ask: async () => ['하나'] }, async (base, post) => {
  assert.equal((await post({ scene: 'ch8', order: '짧게' })).status, 502);
}));
