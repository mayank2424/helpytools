// Generates the Mac and AI batch fixtures in tests/fixtures/mac. Synthetic data only: no real logs, paths or numbers.
// Run: node scripts/fixtures/mac.mjs   (needs macOS plutil for the binary plists)
import { mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const OUT = join(process.cwd(), 'tests', 'fixtures', 'mac');
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const put = (rel, data) => { const p = join(OUT, rel); mkdirSync(join(p, '..'), { recursive: true }); writeFileSync(p, data); return p; };

// Property lists.
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>Name</key>
	<string>Café &amp; Bar &lt;3</string>
	<key>Count</key>
	<integer>-42</integer>
	<key>Big</key>
	<integer>9007199254740993</integer>
	<key>Ratio</key>
	<real>0.25</real>
	<key>Enabled</key>
	<true/>
	<key>Hidden</key>
	<false/>
	<key>Created</key>
	<date>2026-11-30T09:15:00Z</date>
	<key>Blob</key>
	<data>AAEC/w==</data>
	<key>Tags</key>
	<array>
		<string>one</string>
		<string>日本</string>
	</array>
	<key>Nested</key>
	<dict>
		<key>Empty</key>
		<array/>
		<key>EmptyDict</key>
		<dict/>
	</dict>
</dict>
</plist>
`;
const xmlPath = put('sample-xml.plist', xml);
execFileSync('plutil', ['-lint', xmlPath]);
execFileSync('plutil', ['-convert', 'binary1', '-o', join(OUT, 'sample-binary.plist'), xmlPath]);
const bin = readFileSync(join(OUT, 'sample-binary.plist'));
put('truncated.plist', bin.subarray(0, Math.floor(bin.length / 2)));
const junk = Buffer.alloc(300); for (let i = 0; i < junk.length; i++) junk[i] = (i * 73 + 41) % 256;
put('corrupt.plist', Buffer.concat([Buffer.from('bplist00'), junk]));
put('broken-xml.plist', '<?xml version="1.0"?>\n<plist version="1.0">\n<dict>\n\t<key>A</key>\n\t<integer>12x</integer>\n</dict>\n</plist>\n');
put('launch-agent.plist', `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>Label</key>
	<string>com.example.backup</string>
	<key>ProgramArguments</key>
	<array>
		<string>/usr/local/bin/backup.sh</string>
		<string>--quiet</string>
	</array>
	<key>StartCalendarInterval</key>
	<dict>
		<key>Hour</key>
		<integer>9</integer>
		<key>Minute</key>
		<integer>30</integer>
		<key>Weekday</key>
		<integer>1</integer>
	</dict>
	<key>StandardOutPath</key>
	<string>/tmp/backup.log</string>
</dict>
</plist>
`);

// diskdebt JSON.
put('diskdebt.json', JSON.stringify({ version: 1, summary: {
  headlineBytes: 12_500_000_000, safeBytes: 7_500_000_000, reviewBytes: 5_000_000_000, diskTotalBytes: 500_000_000_000,
  ecosystems: [
    { id: 'javascript', name: 'JavaScript', safeBytes: 1_000_000_000, reviewBytes: 4_000_000_000 },
    { id: 'xcode', name: 'Xcode', safeBytes: 6_000_000_000, reviewBytes: 0 },
    { id: 'docker', name: 'Docker', safeBytes: 500_000_000, reviewBytes: 1_000_000_000 },
  ] }, report: { items: [{ path: '/Users/fixture/secret-project/node_modules', bytes: 1 }] } }, null, 2));
put('diskdebt-bad.json', JSON.stringify({ version: 1, summary: { headlineBytes: 1, safeBytes: 1, reviewBytes: 0, diskTotalBytes: 100, ecosystems: [{ id: 'cobol', safeBytes: 1, reviewBytes: 0 }] } }));

// Claude Code logs: a projects folder with two projects and a subagent log.
const asst = (id, model, ts, u, extra = {}) => JSON.stringify({ parentUuid: null, isSidechain: false, type: 'assistant', uuid: `u-${id}`, timestamp: ts, requestId: `req_${id}`, sessionId: extra.sessionId || 'sess-1', cwd: extra.cwd || '/Users/fixture/Work/shop', version: '9.9.9', message: { id: `msg_${id}`, type: 'message', role: 'assistant', model, content: [{ type: 'text', text: 'synthetic' }], usage: { input_tokens: u[0], output_tokens: u[1], cache_creation_input_tokens: u[2], cache_read_input_tokens: u[3], cache_creation: { ephemeral_5m_input_tokens: u[2], ephemeral_1h_input_tokens: 0 }, service_tier: 'standard', speed: 'standard', inference_geo: 'global' } }, ...extra.top });
const user = (ts) => JSON.stringify({ type: 'user', timestamp: ts, sessionId: 'sess-1', message: { role: 'user', content: 'synthetic prompt' } });
put('claude/projects/-Users-fixture-Work-shop/sess-1.jsonl', [
  JSON.stringify({ type: 'custom-title', customTitle: 'Fixture', sessionId: 'sess-1' }),
  user('2026-11-02T10:00:00.000Z'),
  asst('a1', 'claude-opus-5-5', '2026-11-02T10:00:05.000Z', [100, 1000, 10000, 0]),
  asst('a1', 'claude-opus-5-5', '2026-11-02T10:00:05.000Z', [100, 2000, 10000, 0]),
  asst('a2', 'claude-opus-5-5', '2026-11-02T10:01:00.000Z', [50, 500, 0, 100000]),
  '{"type":"assistant","usage": this line is broken',
  asst('a3', '<synthetic>', '2026-11-02T10:02:00.000Z', [0, 0, 0, 0]),
  '',
].join('\n'));
put('claude/projects/-Users-fixture-Work-shop/sess-1/subagents/agent-x.jsonl', [
  asst('s1', 'claude-haiku-4-5-20251001', '2026-11-03T11:00:00.000Z', [1000, 400, 0, 0], { top: { isSidechain: true } }),
].join('\n'));
put('claude/projects/-Users-fixture-Work-api/sess-2.jsonl', [
  asst('b1', 'claude-sonnet-4-6', '2026-11-03T12:00:00.000Z', [200, 3000, 5000, 20000], { sessionId: 'sess-2', cwd: '/Users/fixture/Work/api' }),
].join('\n'));
put('claude/projects/-Users-fixture-Work-api/notes.txt', 'not a log\n');
put('not-a-log.jsonl', 'hello\nworld\n');

// Agent skills.
put('skills/processing-invoices/SKILL.md', `---
name: processing-invoices
description: Extracts totals, dates and line items from invoice PDFs. Use when the user asks to read, check or summarise an invoice.
---
# Processing invoices

Run \`scripts/extract.py\` on the file, then read [the field guide](reference.md).
`);
put('skills/processing-invoices/scripts/extract.py', 'print("synthetic")\n');
put('skills/processing-invoices/reference.md', '# Fields\n');
put('skills/bad-skill/SKILL.md', `---
name: Claude Helper
description: I can help with various things
---
See [the guide](missing.md).
`);
put('skills/no-skill/README.md', '# Nothing here\n');

// Folder sizes tree.
put('tree/app/node_modules/pkg/index.js', 'x'.repeat(40000));
put('tree/app/node_modules/pkg/node_modules/dep/a.js', 'x'.repeat(10000));
put('tree/app/src/main.ts', 'x'.repeat(3000));
put('tree/app/package.json', 'x'.repeat(2000));
put('tree/api/.venv/lib/site.py', 'x'.repeat(25000));
put('tree/api/target/debug/app', 'x'.repeat(60000));
put('tree/notes.md', 'x'.repeat(500));

// CLAUDE.md.
put('CLAUDE.md', `# Shop API

## Commands
- Test: \`pnpm test\`
- Always use pnpm for installing packages.

## Style
- Use tabs for indentation.
- Never use tabs for indentation.

## Notes
- Always use pnpm for installing packages.
`);

// git log --shortstat output (synthetic).
put('git-log.txt', [
  '2026-03-02', ' 3 files changed, 120 insertions(+), 4 deletions(-)', '',
  '2026-03-03', ' 1 file changed, 10 insertions(+)', '',
  '2026-03-03', '',
  '2026-03-04', ' 2 files changed, 5 deletions(-)', '',
  '2026-03-10', ' 1 file changed, 1 insertion(+), 1 deletion(-)', '',
  '2026-04-01', ' 4 files changed, 300 insertions(+), 20 deletions(-)', '',
].join('\n'));
console.log(`mac fixtures written to ${OUT}`);
