// main.js: builds the panels from content.js and drives the tour.
// With WebGL2 it loads the 3D world and shows one panel at a time; without it
// (or if the 3D fails) every panel is shown as an ordinary scrolling page.
import './style.css';
import { profile, sections, tour, boardChips, edges } from './content.js';
import { makeSwapper } from './swap.js';

// ---- Small HTML helpers --------------------------------------------------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ext = (href, text, cls = '') => `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener">${text}</a>`;
const pad2 = (n) => String(n).padStart(2, '0');
const mailto = `mailto:${profile.email}`;

// Links that exist (empty ones in content.js are skipped).
const socials = [
  ['GitHub', profile.links.github],
  ['LinkedIn', profile.links.linkedin],
  ['Resume', profile.resume],
].filter(([, href]) => href);

// ---- Header ----------------------------------------------------------------
document.querySelector('.mark').textContent = profile.name;
document.querySelector('.bar-links').innerHTML =
  [['GitHub', profile.links.github], ['Resume', profile.resume]]
    .filter(([, h]) => h)
    .map(([t, h]) => ext(h, t))
    .join('') + `<a href="${esc(mailto)}">Email</a>`;

// ---- Rendering one section ---------------------------------------------------
function sectionHtml(s) {
  let h = '';
  if (s.body) h += s.body.map((p) => `<p>${esc(p)}</p>`).join('');
  if (s.groups) {
    h += `<dl class="groups">${s.groups.map(([k, items]) => `<dt>${esc(k)}</dt><dd>${items.map(esc).join(', ')}</dd>`).join('')}</dl>`;
  }
  if (s.entries) {
    h += s.entries
      .map((e) => {
        const where = e.href ? ext(e.href, esc(e.where)) : esc(e.where || '');
        const meta = e.where || e.when ? `<p class="meta">${where}${e.where && e.when ? ', ' : ''}${esc(e.when || '')}</p>` : '';
        return `<div class="entry"><h3>${esc(e.head)}</h3>${meta}${e.text ? `<p>${esc(e.text)}</p>` : ''}${
          e.points ? `<ul>${e.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''
        }${e.note ? `<p class="note">${esc(e.note)}</p>` : ''}</div>`;
      })
      .join('');
  }
  if (s.project) {
    const p = s.project;
    const buttons = [];
    if (p.site) buttons.push(ext(p.site, 'Open the live site', 'btn'));
    if (p.repo) buttons.push(ext(p.repo, 'Read the source', p.site ? 'btn ghost' : 'btn'));
    h += `<p class="lede">${esc(p.line)}</p>`;
    if (p.detail) h += `<p class="note">${esc(p.detail)}</p>`;
    h += `<p class="tech">${p.tech.map(esc).join(' / ')}</p>`;
    if (buttons.length) h += `<p class="actions">${buttons.join('')}</p>`;
  }
  if (s.list) {
    h += `<ul class="list">${s.list
      .map(([title, text, href]) => `<li>${href ? ext(href, esc(title)) : `<strong>${esc(title)}</strong>`}<span>${esc(text)}</span></li>`)
      .join('')}</ul>`;
  }
  if (s.contact) {
    h += `<p class="email"><a href="${esc(mailto)}">${esc(profile.email)}</a></p>`;
    if (socials.length) h += `<p class="links">${socials.map(([t, href]) => ext(href, t)).join('')}</p>`;
    h += `<form class="note-form">
  <div class="row"><label>Name<input name="name" required autocomplete="name" /></label><label>Email<input name="email" type="email" required autocomplete="email" /></label></div>
  <label>Message<textarea name="message" rows="3" required></textarea></label>
  <button class="btn" type="submit">Send</button>
  <p class="form-status" role="status" aria-live="polite"></p>
</form>`;
  }
  return h;
}

// ---- Rendering one stop ----------------------------------------------------------
// `layer` is passed in the 3D tour so the kicker can name the scene.
function stopHtml(stop, i, layer) {
  const parts = (stop.include || []).map((id) => sections[id]);
  const title = stop.title || parts[0]?.title || '';
  const kicker = layer ? `${layer.name}, ${layer.size}` : parts[0]?.kicker || '';
  const tagName = stop.hero ? 'h1' : 'h2';
  let h = `<p class="kicker"><span>${pad2(i + 1)}</span>${esc(kicker)}</p><${tagName}>${esc(title)}</${tagName}>`;
  if (stop.body) h += stop.body.map((p) => `<p class="lede">${esc(p)}</p>`).join('');
  if (stop.hero) {
    const links = [];
    if (profile.resume) links.push(ext(profile.resume, 'Resume', 'btn'));
    if (profile.links.github) links.push(ext(profile.links.github, 'GitHub', links.length ? 'btn ghost' : 'btn'));
    if (profile.links.linkedin) links.push(ext(profile.links.linkedin, 'LinkedIn', 'btn ghost'));
    links.push(`<a class="btn ghost" href="${esc(mailto)}">Email</a>`);
    h += `<p class="actions hero-links">${links.join('')}</p>`;
  }
  parts.forEach((s, k) => {
    // Repeat the section title only when the stop has its own title above it.
    const sub = stop.title || k > 0 ? `<h3 class="sub">${esc(s.title)}</h3>` : '';
    h += `<div class="part">${sub}${sectionHtml(s)}</div>`;
  });
  return h;
}

// ---- Contact form ------------------------------------------------------------------
// Posts to Formspree when an endpoint is set; otherwise opens the mail app.
function wireForms(root) {
  root.querySelectorAll('.note-form').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const status = form.querySelector('.form-status');
      const button = form.querySelector('button');
      const data = Object.fromEntries(new FormData(form));
      if (!profile.formEndpoint) {
        const body = `${data.message}\n\n${data.name} (${data.email})`;
        window.location.href = `${mailto}?subject=${encodeURIComponent(`Hello from ${data.name}`)}&body=${encodeURIComponent(body)}`;
        status.textContent = 'Opening your mail app…';
        return;
      }
      button.disabled = true;
      status.textContent = 'Sending…';
      try {
        const res = await fetch(profile.formEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error(String(res.status));
        form.reset();
        status.textContent = "Sent. I'll write back soon.";
      } catch {
        status.textContent = `That didn't go through. Email me instead: ${profile.email}`;
      } finally {
        button.disabled = false;
      }
    });
  });
}

// ---- Plain page fallback -------------------------------------------------------------
const panels = document.getElementById('panels');
function renderStill() {
  panels.innerHTML = tour.map((s, i) => `<article class="panel" id="${esc(s.id)}">${stopHtml(s, i)}</article>`).join('');
  wireForms(panels);
  document.body.classList.remove('live');
  document.body.classList.add('still');
}

if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');

function hasWebGL2() {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}

// ---- HUD: rough transistor count and view width at each layer ---------------------------
// One value per layer; in between, interpolate in log space like the camera.
const HUD_COUNT = [1, 60, 3e8, 1.2e10, 2e11, 1e12, 5e17, 3e19, 1e22];
const HUD_WIDTH = [6e-8, 2.5e-6, 4e-3, 2.5e-2, 0.3, 0.6, 120, 2.5e4, 2.6e7];
const SUPER = '⁰¹²³⁴⁵⁶⁷⁸⁹';
function logAt(values, z) {
  const i = Math.max(0, Math.min(values.length - 2, Math.floor(z)));
  const f = Math.max(0, Math.min(1, z - i));
  return Math.exp(Math.log(values[i]) + (Math.log(values[i + 1]) - Math.log(values[i])) * f);
}
function sci(n) {
  if (n < 1000) return String(Math.round(n));
  let e = Math.floor(Math.log10(n));
  let m = (n / 10 ** e).toFixed(1);
  if (m === '10.0') {
    m = '1.0';
    e += 1;
  }
  return `${m} × 10${String(e).split('').map((d) => SUPER[+d]).join('')}`;
}
function metres(x) {
  for (const [unit, name] of [[1e3, 'km'], [1, 'm'], [0.01, 'cm'], [1e-3, 'mm'], [1e-6, 'µm'], [1e-9, 'nm']]) {
    if (x < unit) continue;
    const v = x / unit;
    const e = Math.floor(Math.log10(v));
    return `${v >= 100 ? Math.round(v / 10 ** (e - 1)) * 10 ** (e - 1) : v.toPrecision(2)} ${name}`;
  }
  return `${(x * 1e9).toPrecision(2)} nm`;
}

// ---- The live tour ------------------------------------------------------------------------
async function startLive() {
  const [{ buildLayers }, { createEngine }] = await Promise.all([import('./world/layers/index.js'), import('./world/engine.js')]);
  await document.fonts.ready; // canvas textures draw text, so wait for the fonts

  const layers = buildLayers({ chips: boardChips });
  const byId = Object.fromEntries(layers.map((l, i) => [l.id, i]));
  const unknown = tour.find((s) => byId[s.layer] == null);
  if (unknown) throw new Error(`content.js: stop "${unknown.id}" uses unknown layer "${unknown.layer}"`);
  const stops = tour.map((s) => ({ id: s.id, z: byId[s.layer], focus: s.focus }));

  const panel = document.createElement('article');
  panel.className = 'panel live';
  panels.innerHTML = '';
  panels.appendChild(panel);
  document.body.classList.add('live');
  const swap = makeSwapper(panel);
  const show = (i) => {
    swap(stopHtml(tour[i], i, layers[stops[i].z]));
    wireForms(panel);
  };
  show(0);
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));

  const engine = createEngine(document.getElementById('world'), document.getElementById('labels'), layers, stops);

  const count = document.getElementById('count');
  const prompt = document.getElementById('prompt');
  const edge = document.getElementById('edge');
  count.textContent = `01 / ${pad2(tour.length)}`;

  let edgeTimer = 0;
  function say(text) {
    edge.textContent = text;
    edge.classList.add('on');
    clearTimeout(edgeTimer);
    edgeTimer = setTimeout(() => edge.classList.remove('on'), 4200);
  }

  let moved = false;
  let usedKeys = false;
  function step(delta, source) {
    const next = engine.stop + delta;
    if (next < 0) return say(edges.start);
    if (next >= tour.length) return say(edges.end);
    engine.go(next);
    show(next);
    count.textContent = `${pad2(next + 1)} / ${pad2(tour.length)}`;
    if (source === 'keys') usedKeys = true;
    // First move: keys or touch hide the prompt; scrolling shrinks it to a tip.
    if (!moved) {
      moved = true;
      prompt.classList.add(source === 'wheel' ? 'small' : 'gone');
    } else if (usedKeys) {
      prompt.classList.add('gone');
    }
    if (next === tour.length - 1) setTimeout(() => engine.stop === next && say(edges.end), 2600);
  }

  // Wheel and trackpad: one step per gesture, unless the panel itself can scroll.
  let acc = 0;
  let lastWheel = 0;
  let armed = true;
  addEventListener(
    'wheel',
    (e) => {
      const p = e.target.closest?.('.panel');
      if (p && p.scrollHeight > p.clientHeight + 2) {
        const atTop = p.scrollTop <= 0;
        const atBottom = p.scrollTop + p.clientHeight >= p.scrollHeight - 2;
        if ((e.deltaY > 0 && !atBottom) || (e.deltaY < 0 && !atTop)) return;
      }
      e.preventDefault();
      const now = performance.now();
      if (now - lastWheel > 160) {
        armed = true; // a pause means a new gesture
        acc = 0;
      }
      lastWheel = now;
      if (!armed) return;
      acc += e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
      if (Math.abs(acc) > 24) {
        step(Math.sign(acc), 'wheel');
        armed = false;
      }
    },
    { passive: false },
  );

  // Keyboard.
  let lastKey = 0;
  addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, textarea')) return;
    const down = ['ArrowDown', 'ArrowRight', 'PageDown', ' '].includes(e.key);
    const up = ['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key);
    if (!down && !up) return;
    e.preventDefault();
    if (e.repeat && performance.now() - lastKey < 450) return; // holding a key steps slowly
    lastKey = performance.now();
    step(down ? 1 : -1, 'keys');
  });

  // Touch: a vertical swipe of 50px or more, unless it scrolled the panel.
  let startY = null;
  let startX = null;
  let startScroll = 0;
  let touchPanel = null;
  addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1 || e.target.closest('a, button, input, textarea')) {
        startY = null;
        return;
      }
      startY = e.touches[0].clientY;
      startX = e.touches[0].clientX;
      touchPanel = e.target.closest('.panel');
      startScroll = touchPanel ? touchPanel.scrollTop : 0;
    },
    { passive: true },
  );
  addEventListener(
    'touchend',
    (e) => {
      if (startY == null) return;
      const dy = startY - e.changedTouches[0].clientY;
      const dx = startX - e.changedTouches[0].clientX;
      startY = null;
      if (Math.abs(dy) < 50 || Math.abs(dx) > Math.abs(dy)) return;
      if (touchPanel) {
        const scrolled = Math.abs(touchPanel.scrollTop - startScroll) > 2;
        const canScroll = dy > 0 ? touchPanel.scrollTop + touchPanel.clientHeight < touchPanel.scrollHeight - 2 : touchPanel.scrollTop > 2;
        if (scrolled || canScroll) return;
      }
      step(Math.sign(dy), 'touch');
    },
    { passive: true },
  );

  document.querySelectorAll('.ctl').forEach((b) => b.addEventListener('click', () => step(Number(b.dataset.dir), 'keys')));
  document.addEventListener('visibilitychange', () => engine.pause(document.hidden));

  // HUD numbers follow the camera's zoom level every frame.
  const hudCount = document.getElementById('hud-count');
  const hudSize = document.getElementById('hud-size');
  let shown = '';
  (function hud() {
    const c = sci(logAt(HUD_COUNT, engine.z));
    const s = metres(logAt(HUD_WIDTH, engine.z));
    if (c + s !== shown) {
      shown = c + s;
      hudCount.textContent = c;
      hudSize.textContent = s;
    }
    requestAnimationFrame(hud);
  })();
}

if (hasWebGL2()) {
  startLive().catch((err) => {
    console.error(err);
    renderStill();
  });
} else {
  renderStill();
}

// Notes:
// - The 3D code is loaded with dynamic import(), so the fallback page never
//   downloads three.js.
// - Every input funnels into step(), which is the only place the stop changes.
// - The wheel handler counts a burst of wheel events as one gesture (a 160 ms
//   gap ends it), so one trackpad swipe moves exactly one stop.
// - HUD values are rough, round figures per layer, shown to give a feel for
//   the scale rather than to be measured.
