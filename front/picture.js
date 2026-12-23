// 액자 하나(틀 캔버스 + 글 + 명패)를 다루는 공통 부품
import { drawFrame, textInsets } from './frame.js';

export const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

export function createPicture(root) {
  const canvases = el('div', { className: 'canvases', ariaHidden: 'true' });
  const text = el('div', { className: 'text', tabIndex: 0 });
  const plaque = el('div', { className: 'plaque' });
  root.append(canvases, text, plaque);
  let drawn = '';
  return {
    root, text, plaque,
    /** 취향대로 틀을 그린다. 달라진 것이 없으면 그대로 둔다. */
    frame(taste, force = false) {
      const { clientWidth: W, clientHeight: H } = root;
      if (!W || !H) return;
      root.classList.toggle('antique', taste.era === 'antique');
      root.classList.toggle('same-cords', taste.pronoun === 'pride');
      root.classList.toggle('flagged', taste.pronoun !== 'gendered');
      const inset = textInsets(taste, W, H);
      Object.assign(text.style, { left: `${inset.x}px`, right: `${inset.x}px`, top: `${inset.y}px`, bottom: `${inset.y}px` });
      const key = [taste.tone, taste.style, taste.unit, taste.era, W, H].join();
      if (key === drawn && !force) return;
      drawn = key;
      const next = el('canvas');
      drawFrame(next, taste, W, H);
      for (const old of canvases.children) { old.classList.add('leaving'); setTimeout(() => old.remove(), 520); }
      canvases.append(next);
    },
    name(taste, label) {
      plaque.className = `plaque ${taste.honor === 'title' ? 'brass' : 'note'}`;
      plaque.textContent = label;
    },
    /** 글이 스크롤 없이 다 보일 때까지 액자를 키운다. */
    fit(taste) {
      let H = 240;
      for (let i = 0; i < 14; i++) {
        root.style.height = `${H}px`;
        const inset = textInsets(taste, root.clientWidth, H);
        Object.assign(text.style, { left: `${inset.x}px`, right: `${inset.x}px`, top: `${inset.y}px`, bottom: `${inset.y}px` });
        const over = text.scrollHeight - text.clientHeight;
        if (over <= 0) break;
        H += Math.max(12, over);
      }
      this.frame(taste);
    },
  };
}
