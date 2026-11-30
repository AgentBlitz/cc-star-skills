// The autopilot check in tidy-up's reference/method.md › Guards, run as written, with stand-ins for pgrep and lsof:
// a match in this project counts, another project's does not, and a folder that can't be read counts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const METHOD = fileURLToPath(new URL('../skills/tidy-up/reference/method.md', import.meta.url));
const block = readFileSync(METHOD, 'utf8').match(/^ {2}```bash\n([\s\S]*?)^ {2}```$/m);

function run(processes) {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'tidy-guard-')));
  try {
    const project = join(base, 'project');
    const bin = join(base, 'bin');
    mkdirSync(join(project, 'sub'), { recursive: true });
    mkdirSync(bin);
    execFileSync('git', ['init', '-q', project]);
    const folder = (dir) => dir.replace('<project>', project).replace('<base>', base);
    const script = (name, body) => {
      writeFileSync(join(bin, name), `#!/bin/sh\n${body}\n`);
      chmodSync(join(bin, name), 0o755);
    };
    // pgrep must be asked in the form that can't match the shell asking it.
    script('pgrep', `[ "$1 $2" = '-f [a]utopilot.sh' ] || exit 3\n${Object.keys(processes).map((p) => `echo ${p}`).join('\n')}`);
    script('lsof', `case "$3" in\n${Object.entries(processes)
      .filter(([, dir]) => dir)
      .map(([p, dir]) => `${p}) printf '%s\\n' 'p${p}' 'n${folder(dir)}' ;;`)
      .join('\n')}\nesac\nexit 0`);
    script('readlink', 'exit 1');
    const out = execFileSync('bash', ['-c', block[1]], {
      cwd: join(project, 'sub'), encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
    });
    return [...out.matchAll(/process (\d+)/g)].map((m) => m[1]);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
}

test('method.md has the check, and SKILL.md points at it', () => {
  assert.ok(block, 'no bash block in the Guards section');
  const skill = readFileSync(fileURLToPath(new URL('../skills/tidy-up/SKILL.md', import.meta.url)), 'utf8');
  assert.match(skill, /process check in `reference\/method\.md` › Guards/);
});

test('no autopilot: nothing is printed', () => assert.deepEqual(run({}), []));

test("another project's autopilot does not count, a name that only starts the same included", () => {
  assert.deepEqual(run({ 41: '<base>/other', 42: '<project>-two' }), []);
});

test('an autopilot in this project counts, in its root or a folder inside it', () => {
  assert.deepEqual(run({ 41: '<base>/other', 42: '<project>', 43: '<project>/sub' }), ['42', '43']);
});

test('a folder that cannot be read, or that lsof escaped, counts', () => {
  assert.deepEqual(run({ 41: '', 42: '<base>/caf\\\\xc3', 43: '<base>/other' }), ['41', '42']);
});
