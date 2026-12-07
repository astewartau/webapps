import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

// QSMbly is QSMxT's browser page from the QSMxT release in app/qsmxt-rev (synced from upstream),
// fetched by apps/qsmbly/scripts/assemble-qsmxt-app.mjs at the digests pinned in qsmxt-web.json.
const app = new URL('../apps/qsmbly/', import.meta.url);
const pin = JSON.parse(await readFile(new URL('qsmxt-web.json', app), 'utf8'));
const rev = (await readFile(new URL('app/qsmxt-rev', app), 'utf8')).trim();

test('QSMbly pins the browser build of the QSMxT release upstream builds it from', () => {
  assert.equal(pin.tag, rev, 'run `pnpm --filter qsmbly pin-qsmxt` after the upstream sync moves app/qsmxt-rev');
  assert.match(pin.tag, /^v\d+\.\d+\.\d+$/);
  assert.equal(pin.webDist.name, `qsmxt-${pin.tag}-web-dist.tar.gz`);
  assert.equal(pin.wasm.name, `qsmxt-${pin.tag}-wasm32-wasip1-threads.wasm.gz`);
  for (const asset of [pin.webDist, pin.wasm]) assert.match(asset.sha256, /^[0-9a-f]{64}$/);
});

test('QSMbly serves its WebAssembly module gzipped, under the per-file limit', async () => {
  const script = await readFile(new URL('scripts/assemble-qsmxt-app.mjs', app), 'utf8');
  assert.match(script, /qsmxt\/qsmxt\.wasm\.gz/);
  assert.match(script, /<meta name="qsmxt-wasm" content="qsmxt\/qsmxt\.wasm\.gz">/);
});
