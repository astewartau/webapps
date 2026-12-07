#!/usr/bin/env node
// QSMbly is QSMxT's browser page running QSMxT compiled to WebAssembly, as upstream
// (astewartau/qsmbly) builds it into app/. This copy takes both from the QSMxT release pinned in
// qsmxt-web.json, checksum-verified, so no Rust is built for it:
//
//   qsmxt-<tag>-web-dist.tar.gz                the page, unpacked at the app root
//   qsmxt-<tag>-wasm32-wasip1-threads.wasm.gz  served as qsmxt/qsmxt.wasm.gz (under the 25 MiB
//                                              per-file limit); the page inflates it
//
// The workspace QSMbly this repository built before (index.html, js/, rust-wasm/ here) is built as
// before and moved to old/. Run after build-static.mjs and theme-app-dist.mjs, and run
// theme-app-dist.mjs again afterwards for the new index.html.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const appDir = fileURLToPath(new URL('..', import.meta.url));
const dist = join(appDir, 'dist');
const pin = JSON.parse(await readFile(join(appDir, 'qsmxt-web.json'), 'utf8'));
const rev = (await readFile(join(appDir, 'app', 'qsmxt-rev'), 'utf8')).trim();
if (rev !== pin.tag) throw new Error(`app/qsmxt-rev (${rev}) and qsmxt-web.json (${pin.tag}) name different QSMxT releases; run node scripts/pin-qsmxt-web.mjs`);

// The previous workspace app, as built, at old/. Its links to the catalogue go one level further up.
const previous = join(appDir, 'dist-old');
await rm(previous, { recursive: true, force: true });
await rename(dist, previous);
await mkdir(dist, { recursive: true });
await rename(previous, join(dist, 'old'));
const oldIndex = join(dist, 'old', 'index.html');
const oldHtml = await readFile(oldIndex, 'utf8');
await writeFile(oldIndex, oldHtml.replace(/(\sdata-more-apps-href=")\.\.\/(")/, '$1../../$2'));

// The release assets, downloaded once into TMPDIR and checked against the pin.
async function asset({ name, sha256 }) {
  if (!process.env.TMPDIR) throw new Error('Set TMPDIR for the QSMxT release download.');
  const cache = join(process.env.TMPDIR, 'qsmxt-web', pin.tag);
  const file = join(cache, name);
  const digest = bytes => createHash('sha256').update(bytes).digest('hex');
  if (!existsSync(file) || digest(await readFile(file)) !== sha256) {
    const url = `https://github.com/QSMxT/QSMxT/releases/download/${pin.tag}/${name}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status} fetching ${url}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (digest(bytes) !== sha256) throw new Error(`${name} does not match its pinned sha256 (qsmxt-web.json)`);
    await mkdir(cache, { recursive: true });
    await writeFile(file, bytes);
  }
  return file;
}

execFileSync('tar', ['-xzf', await asset(pin.webDist), '-C', dist]);
await mkdir(join(dist, 'qsmxt'), { recursive: true });
await cp(await asset(pin.wasm), join(dist, 'qsmxt', 'qsmxt.wasm.gz'));

// The page fetches the gzipped module (QSMxT's <meta name="qsmxt-wasm">). Its own service worker is
// not used here: the catalogue's coi-serviceworker.js isolates the page (theme-app-dist.mjs).
const index = join(dist, 'index.html');
let html = await readFile(index, 'utf8');
const head = ['<meta name="qsmxt-wasm" content="qsmxt/qsmxt.wasm.gz">'];
// A release from before QSMxT knew a Neurodesk host (QSMxT/QSMxT#714) gets the same from a shim.
const scripts = await readdir(join(dist, 'assets'));
let hostAware = false;
for (const name of scripts.filter(file => file.endsWith('.js'))) {
  if ((await readFile(join(dist, 'assets', name), 'utf8')).includes('data-neurodesk-app')) hostAware = true;
}
if (!hostAware) {
  await cp(join(appDir, 'qsmxt-host-shim.js'), join(dist, 'qsmxt-host-shim.js'));
  head.push('<meta name="qsmxt-home" content="../">', '<script src="./qsmxt-host-shim.js"></script>');
  // What the shared bar's row keeps of the page's header (the shell's data-neurodesk-utility).
  for (const tag of ['<button id="drawer-toggle"', '<button id="panel-switch"', '<span class="header-status"']) {
    if (!html.includes(tag)) throw new Error(`QSMxT ${pin.tag}'s page has no ${tag}`);
    html = html.replace(tag, `${tag} data-neurodesk-utility`);
  }
}
html = html.replace(/<head>/i, `<head>\n    ${head.join('\n    ')}`);
await writeFile(index, html);
console.log(`Assembled QSMbly from QSMxT ${pin.tag}${hostAware ? '' : ' (with the host shim)'}; the previous app is at old/`);
