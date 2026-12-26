#!/usr/bin/env node
// Name an --online game's rules by their files (references/online-rollback.md),
// so the server tells any other copy of them to update.
//
//   node rules-version.mjs <game folder>           write rules/version.js
//   node rules-version.mjs <game folder> --check   exit 1 if it's out of date
//
// It sums rules.js and every file it imports, in turn. The deployed server
// can't read its own source, so this is done beforehand, and rules.js passes
// it on: import version from './rules/version.js'; export default { version, … }.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const HEAD = '// Written by gamegen\'s rules-version.mjs from the rules\' files: run it again after changing them.\n';
const IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*)(['"])(\.{1,2}\/[^'"]+)\1/g;

// { file, mine, current, version }: mine is false when the game has a version.js of its own.
export function rulesVersion(game) {
  const root = path.resolve(game), file = path.join(root, 'rules', 'version.js');
  const seen = new Map(), todo = [path.join(root, 'rules.js')];
  while (todo.length) {
    const f = todo.pop();
    if (seen.has(f) || f === file) continue;
    const text = readFileSync(f, 'utf8').replace(/\r\n/g, '\n'); // a Windows checkout is the same rules
    seen.set(f, text);
    for (const m of text.matchAll(IMPORT)) todo.push(path.resolve(path.dirname(f), m[2]));
  }
  const h = createHash('sha256');
  const name = (f) => path.relative(root, f).split(path.sep).join('/');
  for (const [n, text] of [...seen].map(([f, text]) => [name(f), text]).sort((a, b) => (a[0] < b[0] ? -1 : 1))) h.update(`${n}\0${text}\0`);
  const version = h.digest('hex').slice(0, 12);
  const now = existsSync(file) ? readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : null;
  return { file, version, mine: now === null || now.startsWith(HEAD), current: now === `${HEAD}export default '${version}';\n` };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2), game = args.find((a) => !a.startsWith('--'));
  if (!game || !existsSync(path.join(game, 'rules.js'))) { console.error('Usage: node rules-version.mjs <game folder> [--check]   (the folder with rules.js)'); process.exit(2); }
  const v = rulesVersion(game);
  if (!v.mine) { console.log(`${v.file} is the game's own: left alone`); process.exit(1); }
  if (args.includes('--check')) {
    console.log(v.current ? `rules version: ${v.version}, current` : `rules version: out of date (now ${v.version})`);
    process.exit(v.current ? 0 : 1);
  }
  mkdirSync(path.dirname(v.file), { recursive: true });
  writeFileSync(v.file, `${HEAD}export default '${v.version}';\n`);
  console.log(`rules version: ${v.version}`);
}
