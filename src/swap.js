// swap.js: replaces the panel's HTML and animates the change.
// The new text "decodes" in: each text node starts as random characters and
// settles left to right, while the panel's height eases to its new size.

const GLYPHS = 'abcdefghijklmnopqrstuvwxyz0123456789';
const BAND = 18; // how many scrambled characters run ahead of the settled text

// Every non-empty text node under `root`, in document order.
function textNodes(root) {
  const out = [];
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  while (walk.nextNode()) out.push(walk.currentNode);
  return out;
}

export function makeSwapper(el) {
  let raf = 0;
  let heightTimer = 0;

  return function swap(html, { duration = 850 } = {}) {
    cancelAnimationFrame(raf);
    clearTimeout(heightTimer);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

    // 1. Measure, swap, measure again.
    const before = el.offsetHeight;
    el.style.height = '';
    el.innerHTML = html;
    el.scrollTop = 0;
    const after = el.scrollHeight > el.clientHeight ? el.clientHeight : el.offsetHeight;
    if (reduced) return;

    // 2. Height: jump back to the old height, then transition to the new one.
    el.style.transition = 'none';
    el.style.height = `${before}px`;
    el.getBoundingClientRect(); // force a layout so the transition starts from `before`
    el.style.transition = `height ${duration * 0.7}ms cubic-bezier(.3,.7,.2,1)`;
    el.style.height = `${after}px`;
    heightTimer = setTimeout(() => (el.style.height = ''), duration * 0.72);

    // 3. Text: each node settles a little after the one before it.
    const jobs = textNodes(el).map((node, i) => ({
      node,
      final: node.nodeValue,
      delay: Math.min(0.35, i * 0.02),
    }));
    jobs.forEach((j) => (j.node.nodeValue = ''));

    const start = performance.now();
    function tick(now) {
      const p = Math.min(1, (now - start) / duration);
      for (const j of jobs) {
        const t = Math.max(0, Math.min(1, (p - j.delay) / (1 - j.delay)));
        if (t >= 1) {
          if (j.node.nodeValue !== j.final) j.node.nodeValue = j.final;
          continue;
        }
        const len = j.final.length;
        const settled = Math.floor(len * t * t); // eases in: slow start, fast finish
        const shown = Math.min(len, settled + BAND, Math.ceil(len * Math.min(1, t * 1.8)));
        let s = j.final.slice(0, settled);
        for (let k = settled; k < shown; k += 1) {
          const ch = j.final[k];
          s += ch === ' ' || ch === '\n' ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0];
        }
        j.node.nodeValue = s;
      }
      if (p < 1) raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
  };
}

// Notes:
// - `after` uses clientHeight when the content overflows, because the panel
//   then scrolls inside its max-height and that is the size it settles at.
// - Spaces are kept as spaces while scrambling so the line breaks stay put
//   and the text does not jump around as it settles.
// - With prefers-reduced-motion the HTML is swapped with no animation.
