#!/usr/bin/env node
// Keeps a local library of third-party guides. Needs Node 18+ and git.
//   node guides.mjs           check for updates if the last check is old enough
//   node guides.mjs --force   check now
// Only Markdown is stored: upstream scripts and binaries never reach the library.
// To hold or roll back a source, add "pin": "<full commit sha>" to it in guides.json.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const config = JSON.parse(fs.readFileSync(new URL('./guides.json', import.meta.url), 'utf8'));
const library = path.resolve(process.env.AUTODEV_GUIDES || path.join(os.homedir(), '.cache', 'autodev-guides'));
const lockFile = path.join(library, 'lock.json');
const DAY = 86400000;
// Invisible characters that can hide instructions from a human reviewer.
const HIDDEN = /[\u202A-\u202E\u2066-\u2069\u{E0000}-\u{E007F}]/u;

let lock = { checked: 0, sources: {} };
try { lock = JSON.parse(fs.readFileSync(lockFile, 'utf8')); } catch { /* first run or damaged lock */ }

const configKey = JSON.stringify(config.sources);
const fresh = Date.now() - lock.checked < config.checkEveryDays * DAY && lock.configKey === configKey;
console.log(`Library: ${library}`);
if (fresh && !process.argv.includes('--force')) {
  console.log(`Up to date, checked ${new Date(lock.checked).toISOString().slice(0, 10)}.`);
  process.exit(0);
}

fs.mkdirSync(library, { recursive: true });
const run = promisify(execFile);
const git = async (cwd, ...args) => (await run('git', ['-c', 'core.symlinks=false', '-c', 'core.autocrlf=false', ...args], {
  cwd, encoding: 'utf8', timeout: 180000, maxBuffer: 1 << 26,
  env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_LFS_SKIP_SMUDGE: '1' },
})).stdout.trim();

async function update(source) {
  const work = fs.mkdtempSync(path.join(library, '.tmp-'));
  try {
    const clone = path.join(work, 'repo');
    await git(work, 'clone', '-q', '--no-checkout', '--single-branch', '--filter=blob:none', `https://github.com/${source.repo}.git`, 'repo');
    const cutoff = new Date(Date.now() - config.minAgeDays * DAY).toISOString();
    const commit = source.pin || await git(clone, 'rev-list', '-1', '--first-parent', `--before=${cutoff}`, 'HEAD');
    if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error('no commit old enough, or the pin is not a full sha');

    const names = source.paths.map((p) => path.posix.basename(p));
    const old = lock.sources[source.repo];
    const complete = names.every((n) => fs.existsSync(path.join(library, n, 'SKILL.md')));
    if (old?.commit === commit && complete) return null;

    // "100644 blob <sha>\t<path>"; mode 120000 (symlink) is skipped by the filter.
    const files = (await git(clone, 'ls-tree', '-r', '-z', commit, '--', ...source.paths)).split('\0')
      .map((line) => line.match(/^100\d{3} blob \S+\t(.+\.md)$/)?.[1]).filter(Boolean);
    for (const p of source.paths) if (!files.includes(`${p}/SKILL.md`)) throw new Error(`${p} is missing upstream`);
    // Git 2.56 downloads the missing files during a checkout but finds them only in the next one.
    const checkout = () => git(clone, 'checkout', '-q', commit, '--', ...files);
    await checkout().catch(checkout);
    for (const f of files) {
      if (HIDDEN.test(fs.readFileSync(path.join(clone, f), 'utf8'))) throw new Error(`hidden characters in ${f}`);
    }

    // Stage every guide first, so a failure leaves the working version alone.
    source.paths.forEach((p, i) => {
      for (const f of files.filter((x) => x.startsWith(`${p}/`))) {
        const target = path.join(work, 'new', names[i], path.posix.relative(p, f));
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.copyFileSync(path.join(clone, f), target);
      }
    });
    for (const n of names) {
      fs.rmSync(path.join(library, n), { recursive: true, force: true });
      fs.renameSync(path.join(work, 'new', n), path.join(library, n));
    }
    lock.sources[source.repo] = { commit, date: await git(clone, 'show', '-s', '--format=%cs', commit) };
    return `${source.repo} ${old ? old.commit.slice(0, 7) : 'new'} -> ${commit.slice(0, 7)}`;
  } finally {
    fs.rmSync(work, { recursive: true, force: true, maxRetries: 3 });
  }
}

let failed = 0;
const queue = [...config.sources];
const worker = async () => {
  for (let source; (source = queue.shift());) try {
    const change = await update(source);
    if (change) console.log(`Updated: ${change}`);
  } catch (error) {
    failed += 1;
    const reason = String(error.stderr || error.message).trim().split('\n').pop();
    console.log(`Kept old version: ${source.repo} (${reason})`);
  }
};
await Promise.all([worker(), worker(), worker(), worker()]);
// If every source failed (offline), try again next time instead of waiting a week.
if (failed < config.sources.length) Object.assign(lock, { checked: Date.now(), configKey });
fs.writeFileSync(lockFile, JSON.stringify(lock, null, 2));
console.log(`Done: ${config.sources.length - failed} of ${config.sources.length} sources checked.`);
