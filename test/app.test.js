import test from 'node:test';
import assert from 'node:assert/strict';
import { SWITCHES, DEFAULT_TASTE, normalizeTaste, transmute, diffWords, fiveOptions, YANG } from '../front/engine.js';
import { SCENES, paneRange } from '../front/data/scenes.js';
import { PHRASES, duration, sentence, agreement } from '../front/phrases.js';
import { encodeWork, decodeWork } from '../front/share.js';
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

test('어떤 취향이든 문장마다 서로 다른 선지가 다섯 개이고, 3번은 늘 번역가의 선택이다', () => {
  for (const scene of SCENES) {
    assert.equal(scene.yang.length, scene.en.length);
    for (const taste of all) scene.en.forEach((_, i) => {
      const five = fiveOptions(scene, i, taste);
      assert.equal(new Set(five).size, 5, `${scene.id} ${i} ${five.join(' / ')}`);
      assert.equal(five[YANG], scene.yang[i]);
    });
  }
  const [scene] = SCENES;
  const made = ['가', '나', '나', scene.yang[0]]; // 겹치거나 번역가의 것과 같은 후보는 버리고 채운다
  const five = fiveOptions(scene, 0, DEFAULT_TASTE, made);
  assert.ok(five.includes('가') && five.includes('나'));
  assert.equal(new Set(five).size, 5);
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
    const taste = all[i * 7 % 48];
    return { taste, lines: transmute(scene, taste).slice(...paneRange(scene, i)) };
  }) };
}
test('전시 링크로 고친 문장까지 되살아난다', async () => {
  for (const scene of SCENES) {
    const work = sample(scene);
    work.panes[0].lines[1] = '내가 <b>고친</b> 문장';
    work.panes[1].lines[2] = scene.yang[scene.panes[0] + 2];
    assert.ok(agreement(work).same >= 1);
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

test('서버: 화면을 내주고 front 밖의 파일은 내주지 않는다', () => withServer({ live: false }, async (base, post) => {
  assert.equal((await fetch(base)).status, 200);
  assert.equal((await fetch(`${base}/front/app.js`)).status, 200);
  for (const path of ['package.json', 'back/server.js', 'front/..%2fpackage.json', '..%2f..%2fetc/passwd']) assert.equal((await fetch(`${base}/${path}`)).status, 404, path);
  assert.deepEqual(await (await fetch(`${base}/api/status`)).json(), { live: false });
  assert.equal((await post({ scene: 'ch1', pane: 0 })).status, 503);
}));

test('서버: 주문을 검사하고, 같은 주문은 다시 묻지 않고, 너무 잦으면 막는다', async () => {
  let calls = 0;
  const ask = async (prompt, count) => { calls++; assert.match(prompt, /판소리/); return Array(count).fill(['얼', '쑤', '좋', '다']); };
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

test('서버: GitHub Pages에 올린 화면의 요청을 받는다', () => withServer({ live: true, ask: async (p, n) => Array(n).fill(['네', '네', '네', '네']) }, async (base) => {
  const res = await fetch(`${base}/api/transmute`, { method: 'OPTIONS' });
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-origin'), 'https://my-pride-and-prejudice.github.io');
}));

test('서버: 문단 수나 후보 수가 틀린 답은 버린다', () => withServer({ live: true, ask: async (p, n) => (p.includes('한 줄로') ? Array(n).fill('하나') : [['하', '나', '둘', '셋']]) }, async (base, post) => {
  assert.equal((await post({ scene: 'ch8', pane: 0, order: '한 줄로' })).status, 502);
  assert.equal((await post({ scene: 'ch8', pane: 0 })).status, 502);
}));
