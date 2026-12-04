import { describe, it, expect } from 'vitest';
import { writeFileSync, mkdtempSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { agentXml, buildAgent, checkForm, agentCommands, describeCalendar, explainAgent, humanSeconds, parseEnv, splitLines, type AgentForm } from './logic';
import { parseXml } from '../plist-viewer/logic';

const form = (o: Partial<AgentForm> = {}): AgentForm => ({
  label: 'com.example.backup', args: ['/usr/local/bin/backup.sh', '--quiet'], workingDirectory: '', env: [], runAtLoad: false,
  schedule: 'calendar', startInterval: 3600, calendar: [{ Hour: 9, Minute: 30 }], keepAlive: false, stdout: '/tmp/backup.log', stderr: '/tmp/backup.err', ...o,
});

describe('launchd builder', () => {
  it('writes the exact XML', () => {
    expect(agentXml(form({ env: [['PATH', '/usr/bin:/bin']] }))).toBe(`<?xml version="1.0" encoding="UTF-8"?>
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
	<key>EnvironmentVariables</key>
	<dict>
		<key>PATH</key>
		<string>/usr/bin:/bin</string>
	</dict>
	<key>StartCalendarInterval</key>
	<dict>
		<key>Minute</key>
		<integer>30</integer>
		<key>Hour</key>
		<integer>9</integer>
	</dict>
	<key>StandardOutPath</key>
	<string>/tmp/backup.log</string>
	<key>StandardErrorPath</key>
	<string>/tmp/backup.err</string>
</dict>
</plist>
`);
  });

  it('writes several calendar times as an array and escapes text', () => {
    const m = buildAgent(form({ label: 'a.b', args: ['/bin/sh', '-c', 'echo "a & b" > /tmp/x'], calendar: [{ Minute: 0 }, { Weekday: 1, Hour: 8, Minute: 0 }] }));
    expect(Array.isArray(m.get('StartCalendarInterval'))).toBe(true);
    expect(agentXml(form({ args: ['/bin/sh', '-c', 'a < b && c'] }))).toContain('<string>a &lt; b &amp;&amp; c</string>');
  });

  it.runIf(process.platform === 'darwin')('produces plists that plutil -lint accepts', () => {
    const dir = mkdtempSync(join(tmpdir(), 'fnrow-launchd-'));
    const cases = [form(), form({ schedule: 'interval', startInterval: 300, runAtLoad: true }), form({ schedule: 'none', keepAlive: true, env: [['A', 'x<y']], workingDirectory: '/tmp' }), form({ calendar: [{ Minute: 0 }, { Weekday: 7, Hour: 23, Minute: 59, Month: 12, Day: 31 }] })];
    cases.forEach((c, i) => {
      const p = join(dir, `t${i}.plist`);
      writeFileSync(p, agentXml(c));
      expect(execFileSync('plutil', ['-lint', p]).toString()).toContain('OK');
      expect(parseXml(readFileSync(p, 'utf8'))).toBeInstanceOf(Map);
    });
  });

  it('checks the form', () => {
    expect(checkForm(form())).toEqual({ errors: [], warnings: [] });
    expect(checkForm(form({ label: '' })).errors[0]).toMatch(/Label is required/);
    expect(checkForm(form({ label: 'my job' })).errors[0]).toMatch(/cannot contain spaces/);
    expect(checkForm(form({ args: [] })).errors[0]).toMatch(/Add the program/);
    expect(checkForm(form({ args: ['node', 'x.js'] })).warnings[0]).toMatch(/"node" is not a full path.*which node/);
    expect(checkForm(form({ stdout: '~/log.txt' })).warnings.join(' ')).toMatch(/StandardOutPath uses ~/);
    expect(checkForm(form({ calendar: [{ Hour: 25, Minute: 0 }] })).errors).toEqual(['Time 1: Hour must be a whole number from 0 to 23.']);
    expect(checkForm(form({ calendar: [{ Hour: 9 }] })).warnings[0]).toMatch(/no Minute, so it runs every minute/);
    expect(checkForm(form({ calendar: [{}] })).errors[0]).toMatch(/is empty/);
    expect(checkForm(form({ schedule: 'interval', startInterval: 0 })).errors[0]).toMatch(/StartInterval/);
    expect(checkForm(form({ schedule: 'none' })).warnings[0]).toMatch(/Nothing starts this job/);
    expect(checkForm(form(), 'PATH=/bin\nnot a var').errors[0]).toMatch(/KEY=value.*not a var/);
    expect(checkForm(form({ args: ['/usr/bin/env', 'echo', 'a', '|', 'grep'] })).warnings[0]).toMatch(/need a shell/);
  });

  it('gives bootstrap and bootout commands for the gui domain', () => {
    expect(agentCommands('com.example.backup').map((c) => c.cmd)).toEqual([
      'plutil -lint ~/Library/LaunchAgents/com.example.backup.plist',
      'launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.example.backup.plist',
      'launchctl print gui/$(id -u)/com.example.backup',
      'launchctl kickstart -k gui/$(id -u)/com.example.backup',
      'launchctl bootout gui/$(id -u)/com.example.backup',
    ]);
  });

  it('describes calendar intervals with wildcards', () => {
    expect(describeCalendar({ Hour: 9, Minute: 30 })).toBe('every day at 09:30');
    expect(describeCalendar({ Weekday: 1, Hour: 9, Minute: 30 })).toBe('every Monday at 09:30');
    expect(describeCalendar({ Weekday: 7, Hour: 0, Minute: 0 })).toBe('every Sunday at 00:00');
    expect(describeCalendar({ Minute: 15 })).toBe('every hour at minute 15');
    expect(describeCalendar({ Hour: 9 })).toBe('every minute from 09:00 to 09:59');
    expect(describeCalendar({ Day: 1, Hour: 6, Minute: 0 })).toBe('on the 1st of every month at 06:00');
    expect(describeCalendar({ Day: 22, Month: 3, Hour: 6, Minute: 0 })).toBe('at 06:00 on the 22nd of March');
    expect(describeCalendar({})).toBe('every minute');
    expect(humanSeconds(3600)).toBe('hour');
    expect(humanSeconds(90)).toBe('90 seconds');
  });

  it('explains a pasted plist in plain words', () => {
    const e = explainAgent(parseXml(readFileSync(join(process.cwd(), 'tests', 'fixtures', 'mac', 'launch-agent.plist'), 'utf8')));
    expect(e.title).toBe('com.example.backup');
    expect(e.lines).toEqual([
      'It runs: /usr/local/bin/backup.sh --quiet',
      'It runs every Monday at 09:30. If the Mac is asleep at that time, it runs when the Mac wakes.',
      'Its output goes to /tmp/backup.log.',
    ]);
    expect(e.warnings).toEqual([]);
    const k = explainAgent(parseXml('<plist><dict><key>Label</key><string>x.y</string><key>Program</key><string>/bin/echo</string><key>KeepAlive</key><dict><key>SuccessfulExit</key><false/></dict><key>Foo</key><true/></dict></plist>'));
    expect(k.lines).toContain('launchd starts it again when it exits with an error.');
    expect(k.other).toEqual(['Foo']);
    expect(() => explainAgent(['x'])).toThrow(/<dict>/);
    expect(explainAgent(parseXml('<plist><dict><key>Label</key><string>a.b</string></dict></plist>')).warnings.length).toBe(2);
  });

  it('splits lines and env', () => {
    expect(splitLines('a\n\n b \r\n')).toEqual(['a', ' b ']);
    expect(parseEnv('A=1\nB=x=y\nnope')).toEqual([['A', '1'], ['B', 'x=y']]);
  });
});
