// 완성한 판을 서버 없이 주소에 담는다: 짧은 JSON → 압축 → base64url
import { SWITCHES, normalizeTaste, transmute } from './engine.js';
import { SCENES, paneRange } from './data/scenes.js';
import { PHRASES } from './phrases.js';

const MAX = 200_000;
const codeOf = (taste) => SWITCHES.map((s) => s.options.findIndex((o) => o.id === taste[s.id])).join('');
const tasteOf = (code) => normalizeTaste(Object.fromEntries(SWITCHES.map((s, i) => [s.id, s.options[code[i]]?.id])));

async function pipe(bytes, transform) {
  const reader = new Blob([bytes]).stream().pipeThrough(transform).getReader();
  const parts = []; let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if ((size += value.length) > MAX) { reader.cancel(); throw new Error('너무 큰 링크'); }
    parts.push(value);
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}

/** work: { scene, name, seconds, phrases, panes: [{ taste, lines }] } */
export async function encodeWork(work) {
  const data = {
    s: work.scene.id, n: work.name, t: work.seconds, w: work.phrases,
    p: work.panes.map(({ taste, lines }, i) => {
      const base = transmute(work.scene, taste).slice(...paneRange(work.scene, i));
      const yang = work.scene.yang.slice(...paneRange(work.scene, i));
      return [codeOf(taste), ...lines.map((l, k) => (l === yang[k] ? 3 : l === base[k] ? 0 : l))]; // 이미 있는 문장은 숫자로 줄인다
    }),
  };
  const bytes = await pipe(new TextEncoder().encode(JSON.stringify(data)), new CompressionStream('deflate-raw'));
  let bin = ''; for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** 남이 고친 링크일 수 있으므로 모든 값을 검사한다. 잘못되면 예외를 던진다. */
export async function decodeWork(text) {
  const bytes = Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const data = JSON.parse(new TextDecoder().decode(await pipe(bytes, new DecompressionStream('deflate-raw'))));
  const scene = SCENES.find((s) => s.id === data.s);
  if (!scene || data.p.length !== scene.panes.length) throw new Error('모르는 장면');
  return {
    scene,
    name: String(data.n ?? '').slice(0, 20),
    seconds: Math.min(Math.max(0, Number(data.t) || 0), 360_000),
    phrases: [...new Set(data.w)].filter((i) => Number.isInteger(i) && i in PHRASES),
    panes: data.p.map(([code, ...lines], i) => {
      const taste = tasteOf(String(code));
      const base = transmute(scene, taste).slice(...paneRange(scene, i));
      const yang = scene.yang.slice(...paneRange(scene, i));
      return { taste, lines: base.map((b, k) => (lines[k] === 3 ? yang[k] : typeof lines[k] === 'string' && lines[k].trim() ? lines[k].slice(0, 3000) : b)) };
    }),
  };
}
