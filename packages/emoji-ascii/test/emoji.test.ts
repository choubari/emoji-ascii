import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EmojiAsciiError, emojiToAnimation, emojiToAscii, isEmoji, loadEmoji } from '../dist/node.js';

const SQUARE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><rect x="4" y="4" width="28" height="28" fill="#f4900c"/></svg>';

/** A fetch that serves one SVG for any URL, or a fixed status. No network. */
function fakeFetch(status = 200, body = SQUARE): typeof fetch {
  return (async () => new Response(status === 200 ? body : 'nope', { status })) as typeof fetch;
}

test('isEmoji accepts single emoji, including flags, keycaps, ZWJ and skin tones', () => {
  for (const e of ['😀', '❤️', '❤', '🇲🇦', '🏳️‍🌈', '1️⃣', '👨‍👩‍👧', '👍🏾', '🧑‍🚀', '🏴󠁧󠁢󠁳󠁣󠁴󠁿']) {
    assert.equal(isEmoji(e), true, e);
  }
});

test('isEmoji rejects text, several emoji and empty input', () => {
  for (const e of ['', 'a', 'hello', '😀😀', '😀 ', '<svg/>', '12', 'https://x.y/a.png']) {
    assert.equal(isEmoji(e), false, JSON.stringify(e));
  }
});

test('non-emoji input fails with NOT_AN_EMOJI before any network call', async () => {
  let called = false;
  const spy = (async () => {
    called = true;
    return new Response(SQUARE);
  }) as typeof fetch;
  await assert.rejects(emojiToAscii('cat.png', { fetch: spy }), (e: unknown) => {
    assert.ok(e instanceof EmojiAsciiError);
    assert.equal(e.code, 'NOT_AN_EMOJI');
    return true;
  });
  assert.equal(called, false);
});

test('an emoji without artwork fails with UNSUPPORTED_EMOJI and a request link', async () => {
  await assert.rejects(loadEmoji('🫪', { fetch: fakeFetch(404) }), (e: unknown) => {
    assert.ok(e instanceof EmojiAsciiError);
    assert.equal(e.code, 'UNSUPPORTED_EMOJI');
    assert.match(e.issueUrl, /^https:\/\/github\.com\/choubari\/emoji-ascii\/issues\/new\?/);
    assert.match(decodeURIComponent(e.issueUrl), /1faea/);
    return true;
  });
});

test('network failures are LOAD_FAILED, and are not cached', async () => {
  const offline = (async () => {
    throw new TypeError('fetch failed');
  }) as typeof fetch;
  await assert.rejects(loadEmoji('🦦', { fetch: offline }), { code: 'LOAD_FAILED' });
  // Back online: the same emoji now loads.
  const raster = await loadEmoji('🦦', { fetch: fakeFetch(), size: 64 });
  assert.equal(raster.width, 64);
});

test('emojiToAscii renders end to end in Node', async () => {
  const art = await emojiToAscii('🟧', { fetch: fakeFetch(), columns: 20 });
  assert.equal(art.columns, 20);
  assert.equal(art.rows, 10);
  assert.ok(art.text.replace(/\s/g, '').length > 50, 'the square is drawn');
  // The 4% inset keeps a transparent margin: the corners stay blank.
  assert.equal(art.cells[0]![0]!.char, ' ');
});

test('emojiToAnimation renders end to end in Node', async () => {
  const anim = await emojiToAnimation('🟧', { fetch: fakeFetch(), columns: 16, effect: 'wave', frames: 6 });
  assert.equal(anim.frames.length, 6);
});
