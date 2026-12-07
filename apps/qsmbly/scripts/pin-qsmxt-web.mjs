#!/usr/bin/env node
// Pins the QSMxT release named in app/qsmxt-rev (which the upstream sync brings from
// astewartau/qsmbly) in qsmxt-web.json: its browser build's asset names and SHA-256 digests,
// read from the release's SHA256SUMS. Run after a sync moves app/qsmxt-rev.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const appDir = fileURLToPath(new URL('..', import.meta.url));
const tag = (await readFile(join(appDir, 'app', 'qsmxt-rev'), 'utf8')).trim();
if (!/^v\d+\.\d+\.\d+$/.test(tag)) throw new Error(`app/qsmxt-rev must name a QSMxT release tag, not ${tag}`);
const response = await fetch(`https://github.com/QSMxT/QSMxT/releases/download/${tag}/SHA256SUMS`);
if (!response.ok) throw new Error(`HTTP ${response.status} fetching QSMxT ${tag}'s SHA256SUMS`);
const sums = new Map((await response.text()).trim().split('\n').map(line => line.trim().split(/\s+\*?/).reverse()));
const entry = name => {
  if (!sums.has(name)) throw new Error(`QSMxT ${tag} has no ${name} (its browser build is attached from QSMxT v13.0.0 on)`);
  return { name, sha256: sums.get(name) };
};
const pin = {
  tag,
  webDist: entry(`qsmxt-${tag}-web-dist.tar.gz`),
  wasm: entry(`qsmxt-${tag}-wasm32-wasip1-threads.wasm.gz`),
};
await writeFile(join(appDir, 'qsmxt-web.json'), `${JSON.stringify(pin, null, 2)}\n`);
console.log(`Pinned QSMxT ${tag}'s browser build in qsmxt-web.json`);
