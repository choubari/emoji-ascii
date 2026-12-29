// Art must fit its box, even where the browser enforces a minimum font size
// (phones can). Runs the real React components (server-rendered, then
// hydrated) and <emoji-ascii> in Chromium and Firefox, each with and without
// a minimum font size, and in WebKit.
//
//   pnpm test:browser          (builds first; needs network for Twemoji)
//
// Browsers: `npx playwright install chromium firefox webkit`. Chromium falls
// back to an installed Chrome; a missing Firefox or WebKit is skipped.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium, firefox, webkit } from 'playwright';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { animationToText, emojiToAnimation, emojiToAscii } from '../dist/node.js';
import { App } from './fixtures/fit-app.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const data = {
  art: await emojiToAscii('🦊', { columns: 48, color: 'original' }),
  animation: animationToText(await emojiToAnimation('🚀', { columns: 48, effect: 'bounce', frames: 8, color: 'original' }), {
    html: true,
  }),
};

const client = (
  await build({
    entryPoints: [join(root, 'test/fixtures/fit-client.mjs')],
    bundle: true,
    write: false,
    format: 'esm',
    define: { 'process.env.NODE_ENV': '"production"' },
  })
).outputFiles[0].text;

const elements = [
  ['el', 'width:85px', 'emoji="🦊" columns="48"'],
  ['el-anim', 'width:85px', 'emoji="🚀" columns="48" effect="float" color="original"'],
  ['el-short', 'width:200px;height:60px', 'emoji="🦊" columns="48"'],
  ['el-change', 'width:85px', 'emoji="🦊" columns="48"'],
  ['el-scene', 'width:85px', 'emoji="🦊" columns="48"'],
];

const page = `<!doctype html><meta charset="utf-8"><body style="margin:0">
<div id="root">${renderToString(createElement(App, data))}</div>
${elements.map(([id, css, attrs]) => `<section id="${id}" style="margin:20px"><emoji-ascii style="${css}" ${attrs}></emoji-ascii></section>`).join('\n')}
<script>window.DATA = ${JSON.stringify(data).replace(/</g, '\\u003c')};</script>
<script type="module" src="/client.js"></script>
<script type="module" src="/dist/element.js"></script>`;

const types = { '.js': 'text/javascript' };
const server = createServer(async (req, res) => {
  if (req.url === '/') return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(page);
  if (req.url === '/client.js') return res.writeHead(200, { 'content-type': 'text/javascript' }).end(client);
  try {
    const body = await readFile(join(root, req.url.split('?')[0]));
    res.writeHead(200, { 'content-type': types[extname(req.url)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, resolve));
const url = `http://localhost:${server.address().port}/`;
after(() => server.close());

/** Every case's outer box, the art's box, and where the text is drawn. */
function measureAll() {
  const out = {};
  for (const section of document.querySelectorAll('section')) {
    const host = section.querySelector('emoji-ascii');
    const pre = (host?.shadowRoot ?? section).querySelector('pre');
    if (!pre) continue;
    const r = (el) => el.getBoundingClientRect().toJSON();
    out[section.id] = {
      outer: r(host ?? section.querySelector('.outer')),
      frame: r(pre.parentElement),
      text: r(pre),
      transform: pre.style.transform,
    };
  }
  return out;
}

/** True once the art has been sized (React effects ran, elements rendered). */
function settled() {
  const hosts = [...document.querySelectorAll('emoji-ascii')];
  const reactPres = [...document.querySelectorAll('#root section:not(#fixed):not(#hidden):not(#toggle) pre')];
  return (
    hosts.every((h) => h.dataset.state === 'ready') &&
    reactPres.length === 6 &&
    reactPres.every((p) => p.style.transform && p.textContent.trim())
  );
}

const near = (a, b, tolerance = 1) => Math.abs(a - b) <= tolerance;

/** The art stays inside its box, which keeps the page's size, and fills it. */
function assertFits(id, { outer, frame, text }, where) {
  const at = `${id} (${where})`;
  assert.ok(near(frame.width, outer.width), `${at}: box is ${frame.width}px wide, not ${outer.width}px`);
  assert.ok(frame.height <= outer.height + 1, `${at}: box (${frame.height}px) is taller than its parent (${outer.height}px)`);
  assert.ok(text.left >= frame.left - 1 && text.right <= frame.right + 1, `${at}: text spills sideways (${Math.round(text.width)}px in ${frame.width}px)`);
  assert.ok(text.top >= frame.top - 1 && text.bottom <= frame.bottom + 1, `${at}: text spills vertically (${Math.round(text.height)}px in ${frame.height}px)`);
  const fill = Math.max(text.width / frame.width, text.height / frame.height);
  assert.ok(fill > 0.97, `${at}: text fills only ${Math.round(fill * 100)}% of its box`);
}

const engines = [
  ['Chromium', chromium, (min) => ({ args: [`--blink-settings=minimumFontSize=${min}`] })],
  ['Firefox', firefox, (min) => ({ firefoxUserPrefs: { 'font.minimum-size.x-western': min } })],
  // WebKit has no switch for a minimum font size: it checks the layout only.
  ['WebKit', webkit, () => ({})],
];

for (const [name, type, options] of engines) {
  for (const min of name === 'WebKit' ? [0] : [0, 6, 12]) {
    describe(`${name}, minimum font size ${min || 'none'}`, () => {
      let browser;
      let page;
      const where = `${name}, min ${min}`;

      before(async () => {
        try {
          browser = await type.launch(options(min));
        } catch {
          if (type !== chromium) return;
          browser = await chromium.launch({ ...options(min), channel: 'chrome' });
        }
        page = await browser.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        page.on('console', (m) => m.type() === 'error' && !/Hydration|Failed to load resource/.test(m.text()) && errors.push(m.text()));
        await page.goto(url);
        await page.waitForFunction(settled, null, { timeout: 30_000 });
        await page.waitForTimeout(150);
        assert.deepEqual(errors, [], 'no page errors');
      });
      after(() => browser?.close());

      test('every case fits its box', async (t) => {
        if (!browser) return t.skip(`${name} is not installed`);
        const all = await page.evaluate(measureAll);
        const ids = ['view', 'player', 'emoji', 'anim', 'short', 'resize', 'el', 'el-anim', 'el-short', 'el-change', 'el-scene'];
        for (const id of ids) {
          assert.ok(all[id], `${id} rendered`);
          assertFits(id, all[id], where);
        }
        // Width-limited boxes are exactly the art's shape: 48 columns, a line two glyphs tall.
        const { frame } = all.view;
        const rows = data.art.rows;
        assert.ok(near(frame.height, (frame.width * rows * 2) / 48, 1.5), `view: box is ${frame.width}x${frame.height}`);
      });

      test('a box with a height: the art fits it and is centred', async (t) => {
        if (!browser) return t.skip(`${name} is not installed`);
        const all = await page.evaluate(measureAll);
        for (const id of ['short', 'el-short']) {
          const { outer, frame, text } = all[id];
          assert.ok(near(frame.height, outer.height), `${id}: box should take the parent's height`);
          assert.ok(near(text.height, frame.height) && text.width < frame.width - 10, `${id}: art should fit the height`);
          assert.ok(near(text.left - frame.left, frame.right - text.right), `${id}: art should be centred`);
        }
      });

      test('fluid off keeps the fixed font size', async (t) => {
        if (!browser) return t.skip(`${name} is not installed`);
        const fixed = await page.evaluate(() => {
          const pre = document.querySelector('#fixed pre');
          return { size: pre.style.fontSize, transform: pre.style.transform };
        });
        assert.equal(fixed.size, '4px');
        assert.equal(fixed.transform, '');
      });

      test('follows its box when it resizes or is shown', async (t) => {
        if (!browser) return t.skip(`${name} is not installed`);
        await page.evaluate(() => {
          document.querySelector('#resize .outer').style.width = '300px';
          document.querySelector('#hidden .outer').style.display = 'block';
        });
        await page.waitForTimeout(200);
        const all = await page.evaluate(measureAll);
        assertFits('resize', all.resize, where);
        assert.ok(near(all.resize.frame.width, 300), 'resize: box follows the new width');
        assertFits('hidden', all.hidden, where);
      });

      test('the element refits after its options change, and after a scene', async (t) => {
        if (!browser) return t.skip(`${name} is not installed`);
        const ready = (id) =>
          page.waitForFunction((id) => document.querySelector(`#${id} emoji-ascii`).dataset.state === 'ready', id);
        await page.evaluate(() => document.querySelector('#el-change emoji-ascii').setAttribute('columns', '24'));
        await page.waitForTimeout(100);
        await ready('el-change');
        await page.evaluate(() => document.querySelector('#el-scene emoji-ascii').setAttribute('background', 'stars'));
        await page.waitForTimeout(300);
        await page.evaluate(() => document.querySelector('#el-scene emoji-ascii').removeAttribute('background'));
        await page.waitForTimeout(100);
        await ready('el-scene');
        await page.waitForTimeout(150);
        const all = await page.evaluate(measureAll);
        assertFits('el-change', all['el-change'], where);
        assert.match(all['el-change'].transform, /scale/);
        assertFits('el-scene', all['el-scene'], where);
      });

      test('turning fluid on fits the art and keeps it playing', async (t) => {
        if (!browser) return t.skip(`${name} is not installed`);
        // Players pause offscreen, so bring it into view first.
        await page.evaluate(() => document.querySelector('#toggle').scrollIntoView());
        await page.evaluate(() => window.makeFluid());
        await page.waitForFunction(() => document.querySelector('#toggle pre').style.transform);
        await page.waitForTimeout(100);
        assertFits('toggle', (await page.evaluate(measureAll)).toggle, where);
        const first = await page.evaluate(() => document.querySelector('#toggle pre').innerHTML);
        await page.waitForFunction((first) => document.querySelector('#toggle pre').innerHTML !== first, first, { timeout: 5_000 });
      });

      test('animations still play', async (t) => {
        if (!browser) return t.skip(`${name} is not installed`);
        for (const id of ['player', 'anim']) {
          await page.evaluate((id) => document.getElementById(id).scrollIntoView(), id);
          const first = await page.evaluate((id) => document.querySelector(`#${id} pre`).innerHTML, id);
          await page.waitForFunction(([id, first]) => document.querySelector(`#${id} pre`).innerHTML !== first, [id, first], {
            timeout: 5_000,
          });
        }
      });
    });
  }
}

describe('before any script runs', () => {
  test('server-rendered art already has its final box', async () => {
    const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
    try {
      const page = await browser.newPage({ javaScriptEnabled: false });
      await page.goto(url);
      const all = await page.evaluate(measureAll);
      for (const id of ['view', 'player', 'short']) {
        const { outer, frame, text } = all[id];
        assert.ok(near(frame.width, outer.width), `${id}: box keeps its width`);
        assert.ok(frame.height <= outer.height + 1, `${id}: box is no taller than its parent`);
        // The CSS-only font size is close; anything over is clipped by the box.
        const fill = Math.max(text.width / frame.width, text.height / frame.height);
        assert.ok(fill > 0.9 && fill < 1.1, `${id}: text fills ${Math.round(fill * 100)}% of its box`);
      }
    } finally {
      await browser.close();
    }
  });
});

describe('reduced motion', () => {
  test('animations hold their first frame', async () => {
    const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
    try {
      const page = await browser.newPage({ reducedMotion: 'reduce' });
      await page.goto(url);
      await page.waitForFunction(settled, null, { timeout: 30_000 });
      const frames = await page.evaluate(async () => {
        const read = () => ['player', 'anim'].map((id) => document.querySelector(`#${id} pre`).innerHTML);
        const first = read();
        await new Promise((r) => setTimeout(r, 400));
        return [first, read()];
      });
      assert.deepEqual(frames[0], frames[1]);
      assertFits('player', (await page.evaluate(measureAll)).player, 'reduced motion');
    } finally {
      await browser.close();
    }
  });
});
