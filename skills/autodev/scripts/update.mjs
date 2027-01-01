#!/usr/bin/env node
// Keeps this installed copy of autodev current. Needs Node 18+ and git.
//   node update.mjs           look for a new version if the last look is a week old
//   node update.mjs --force   look now, and take a version that is less than a day old too
// It replaces the copy only if it is an unchanged published version. A copy that you edited, or that is committed
// to a repository, stays as it is. It never touches your instruction files. AUTODEV_UPDATE=off turns it off.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = process.env.AUTODEV_UPDATE_FROM || 'https://github.com/Jeycob/autodev.git', FOLDER = 'skills/autodev', DAY = 86400000;
const skill = fs.realpathSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const force = process.argv.includes('--force');
const stateFile = path.join(os.homedir(), '.cache', 'autodev', 'update.json');
// Invisible characters that can hide instructions from a human reviewer.
const HIDDEN = /[\u202A-\u202E\u2066-\u2069\u{E0000}-\u{E007F}]/u;

const git = (cwd, ...args) => execFileSync('git', ['-c', 'core.autocrlf=false', ...args], {
  cwd, timeout: 60000, maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
});
const text = (...args) => git(...args).toString('utf8').trim();
const quiet = (fn) => { try { return fn(); } catch { return null; } };
const end = (message) => { console.log(`autodev: ${message}`); process.exit(0); };

let state = quiet(() => JSON.parse(fs.readFileSync(stateFile, 'utf8'))) || {};
const looked = (next) => quiet(() => {
  state = { ...state, [skill]: next };
  fs.mkdirSync(path.dirname(stateFile), { recursive: true });
  fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
});

if (/^(off|0|false|no)$/i.test(process.env.AUTODEV_UPDATE || '')) end('updates are off.');
if (!force && Date.now() < (state[skill] || 0)) end('looked for updates recently.');
if (quiet(() => text(skill, 'ls-files', '--error-unmatch', 'SKILL.md'))) end('this copy is committed to a repository, update it there.');

// Path -> content with LF line ends, for every file of the installed copy.
const local = new Map();
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (!/^(\.DS_Store|Thumbs\.db)$/i.test(e.name)) local.set(path.relative(skill, p).split(path.sep).join('/'), fs.readFileSync(p));
  }
})(skill);
const blob = (content) => {
  const lf = Buffer.from(content.toString('latin1').replaceAll('\r\n', '\n'), 'latin1');
  return crypto.createHash('sha1').update(`blob ${lf.length}\0`).update(lf).digest('hex');
};
const mine = [...local].map(([f, c]) => `${blob(c)} ${f}`).sort().join('\n');

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'autodev-update-'));
let message;
try {
  git(work, 'clone', '-q', '--no-checkout', '--single-branch', '--filter=blob:none', REPO, 'repo');
  const clone = path.join(work, 'repo');
  // Symlinks and anything else that is not a plain file make the version unusable.
  const tree = (commit) => text(clone, 'ls-tree', '-r', '-z', commit, '--', FOLDER).split('\0').filter(Boolean).map((line) => {
    const [, sha, file] = line.match(/^100\d{3} blob (\S+)\t(.+)$/) || [];
    if (!file) throw new Error('unexpected entry in the new version');
    return { sha, file: file.slice(FOLDER.length + 1) };
  });
  const key = (files) => files.map((f) => `${f.sha} ${f.file}`).sort().join('\n');
  const before = force ? [] : [`--before=${new Date(Date.now() - DAY).toISOString()}`];
  const target = text(clone, 'rev-list', '-1', '--first-parent', ...before, 'HEAD', '--', FOLDER);
  const current = text(clone, 'log', '--format=%H', 'HEAD', '--', FOLDER).split('\n').find((c) => key(tree(c)) === mine);

  if (!current) message = 'this copy differs from every published version, so it was left alone. Install again to replace it.';
  else if (!target || current === target || quiet(() => git(clone, 'merge-base', '--is-ancestor', current, target)) === null) message = 'up to date.';
  else {
    const files = tree(target);
    if (!files.some((f) => f.file === 'SKILL.md')) throw new Error('SKILL.md is missing in the new version');
    for (const f of files) {
      f.content = git(clone, 'cat-file', 'blob', f.sha);
      if (HIDDEN.test(f.content.toString('utf8'))) throw new Error(`hidden characters in ${f.file}`);
    }
    const put = (file, content) => {
      const to = path.join(skill, file);
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.writeFileSync(`${to}.new`, content);
      fs.renameSync(`${to}.new`, to);
    };
    const gone = [...local.keys()].filter((f) => !files.some((x) => x.file === f));
    try {
      for (const f of files) put(f.file, f.content);
      for (const f of gone) fs.unlinkSync(path.join(skill, f));
    } catch (error) {
      for (const f of files) quiet(() => fs.rmSync(path.join(skill, `${f.file}.new`), { force: true }));
      for (const f of files) if (!local.has(f.file)) quiet(() => fs.rmSync(path.join(skill, f.file), { force: true }));
      for (const [f, c] of local) quiet(() => put(f, c));
      throw error;
    }
    const setup = (c) => tree(c).find((f) => f.file === 'scripts/setup.mjs')?.sha;
    message = `updated ${current.slice(0, 7)} -> ${target.slice(0, 7)}, used from the next chat on. Changes: https://github.com/Jeycob/autodev/compare/${current.slice(0, 7)}...${target.slice(0, 7)}`
      + (setup(current) !== setup(target) ? '\nautodev: the setup changed too. Your instruction files were not touched. Tell the user to run scripts/setup.mjs if they want the new text.' : '');
  }
  looked(Date.now() + 7 * DAY);
} catch (error) {
  message = `no update (${String(error.stderr || error.message).trim().split('\n').pop()}).`;
  looked(Date.now() + DAY);
} finally {
  quiet(() => fs.rmSync(work, { recursive: true, force: true, maxRetries: 3 }));
}
end(message);
