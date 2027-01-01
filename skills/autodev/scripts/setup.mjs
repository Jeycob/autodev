#!/usr/bin/env node
// Puts autodev's standing instructions into the user-level instruction files of the coding tools on this computer.
//   node setup.mjs              add or update it for every tool found
//   node setup.mjs --project    write it to the instruction files of the current folder instead
//   node setup.mjs --check      change nothing, exit 1 if it is missing or outdated somewhere
//   node setup.mjs --remove     take it out again
// Only the text between the two markers is ever touched. Needs Node 18+.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const BEGIN = '<!-- autodev:begin -->', END = '<!-- autodev:end -->';
const TEXT = `${BEGIN}
## Default way of working (autodev)

These rules are for the main chat. A subagent follows only its task.

- For every request to build, fix, improve, investigate, deploy, measure or check software or a server, load the \`autodev\` skill first and work as the lead. Where another skill conflicts with it on scope, delegation, waiting, questions to me or the number of tests, \`autodev\` wins. My own words and the project's instructions take precedence over both.
- In every chat, also without \`autodev\`, keep the context small, because each step pays for all of it again. Send long command output to a file and read only the lines you need. Have a subagent go through many files or a series of images and return its conclusion.
- When I bring a large unrelated task into a long chat, say in one line that a new chat would be cheaper, then do what I asked.
- \`autodev\` may update its own files from github.com/Jeycob/autodev with its \`scripts/update.mjs\`. It may not change this block or my other instructions.

## Full chats (autodev)

This is my standing instruction. It counts as my request each time it applies, so do not ask me again.

When the main chat of an \`autodev\` task is past the size limit in the skill and work remains, replace it: save the state to \`STATUS.md\`, start a new chat in the same folder with the same title that continues from it, show me the new chat, then archive this one. Follow "Replace a full chat" in the skill. Never delete a chat.

To turn this off, run the skill's \`scripts/setup.mjs --remove\` or delete this block.
${END}`;

const args = process.argv.slice(2), known = ['--project', '--check', '--remove'];
const wrong = args.find((a) => !known.includes(a));
if (wrong || (args.includes('--check') && args.includes('--remove'))) {
  console.error(wrong ? `Unknown option ${wrong}. Use ${known.join(', ')}.` : 'Use either --check or --remove.');
  process.exit(2);
}
const [project, check, remove] = known.map((k) => args.includes(k));

const home = os.homedir(), has = (p) => fs.existsSync(p), read = (p) => (has(p) ? fs.readFileSync(p, 'utf8') : '');

function targets() {
  if (project) {
    const agents = path.resolve('AGENTS.md'), claude = path.resolve('CLAUDE.md');
    // A CLAUDE.md that imports AGENTS.md already gets the block from there.
    return [['project', agents], ...(has(claude) && !/^@(\.\/)?AGENTS\.md\s*$/m.test(read(claude)) ? [['project, Claude Code', claude]] : [])];
  }
  const claude = process.env.CLAUDE_CONFIG_DIR || path.join(home, '.claude');
  const codex = process.env.CODEX_HOME || path.join(home, '.codex');
  const opencode = path.join(process.env.XDG_CONFIG_HOME || path.join(home, '.config'), 'opencode');
  const gemini = path.join(home, '.gemini');
  const list = [];
  if (has(claude)) list.push(['Claude Code', path.join(claude, 'CLAUDE.md')]);
  // Codex reads AGENTS.override.md instead of AGENTS.md when it has content.
  if (has(codex)) list.push(['Codex', path.join(codex, read(path.join(codex, 'AGENTS.override.md')).trim() ? 'AGENTS.override.md' : 'AGENTS.md')]);
  if (has(opencode)) {
    const own = path.join(opencode, 'AGENTS.md');
    // Without a file of its own OpenCode reads ~/.claude/CLAUDE.md. Creating one would hide the user's rules there.
    if (has(own) || !has(path.join(home, '.claude'))) list.push(['OpenCode', own]);
    else console.log('OpenCode: reads ~/.claude/CLAUDE.md, no file of its own needed');
  }
  if (has(gemini)) list.push(['Gemini CLI', path.join(gemini, 'GEMINI.md')]);
  return list;
}

let missing = 0, failed = 0;
const found = targets();
for (const [tool, file] of found) {
  try {
    const old = read(file), eol = old.includes('\r\n') ? '\r\n' : '\n';
    const from = old.indexOf(BEGIN), to = old.indexOf(END);
    if ((from < 0) !== (to < 0) || to < from || old.indexOf(BEGIN, from + 1) > from) throw new Error('the autodev markers are damaged, fix them by hand');
    const block = TEXT.replaceAll('\n', eol);
    if (from >= 0 && old.slice(from, to + END.length) === block && !remove) { console.log(`${tool}: up to date, ${file}`); continue; }
    if (from < 0 && remove) { console.log(`${tool}: nothing to remove, ${file}`); continue; }
    if (check) { missing++; console.log(`${tool}: ${from < 0 ? 'missing' : 'outdated'}, ${file}`); continue; }
    let next;
    if (remove) {
      const before = old.slice(0, from).trimEnd(), after = old.slice(to + END.length).trimStart();
      next = [before, after].filter(Boolean).join(eol + eol);
      if (next && !next.endsWith('\n')) next += eol;
    } else if (from >= 0) next = old.slice(0, from) + block + old.slice(to + END.length);
    else next = (old.trim() ? old.trimEnd() + eol + eol : '') + block + eol;
    if (next) fs.writeFileSync(file, next); else fs.unlinkSync(file); // the file held nothing but the block
    console.log(`${tool}: ${remove ? 'removed' : from < 0 ? 'added' : 'updated'}, ${file}`);
  } catch (error) { failed++; console.error(`${tool}: FAILED, ${file}: ${error.message}`); }
}
if (!found.length) console.log('No supported tool found. Run with --project in a repository, or paste this into your tool\'s global instructions:\n\n' + TEXT);
else if (!check && !remove && !failed) console.log('Chats that are already open read it after a restart.');
process.exit(failed ? 2 : missing ? 1 : 0);
