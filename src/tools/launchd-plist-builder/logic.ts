/** launchd LaunchAgent plists: build from a form, check, and explain in plain words. No DOM. */
import { toXml, type PValue, type PDict } from '../plist-viewer/logic';

export interface Calendar { Minute?: number; Hour?: number; Day?: number; Weekday?: number; Month?: number }
export interface AgentForm {
  label: string;
  args: string[];
  workingDirectory: string;
  env: [string, string][];
  runAtLoad: boolean;
  schedule: 'none' | 'interval' | 'calendar';
  startInterval: number;
  calendar: Calendar[];
  keepAlive: boolean;
  stdout: string;
  stderr: string;
}

export const CAL_KEYS = ['Minute', 'Hour', 'Day', 'Weekday', 'Month'] as const;
/** Ranges from launchd.plist(5). Weekday 0 and 7 are both Sunday. */
export const CAL_RANGE: Record<(typeof CAL_KEYS)[number], [number, number]> = { Minute: [0, 59], Hour: [0, 23], Day: [1, 31], Weekday: [0, 7], Month: [1, 12] };

/** Split a textarea into arguments, one per line (blank lines dropped). */
export const splitLines = (t: string) => t.split('\n').map((l) => l.replace(/\r$/, '')).filter((l) => l.trim() !== '');

/** KEY=value lines to pairs. Lines without = are reported by checkForm. */
export function parseEnv(t: string): [string, string][] {
  return splitLines(t).filter((l) => l.includes('=')).map((l) => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1)] as [string, string]; });
}

export function buildAgent(f: AgentForm): PDict {
  const m: PDict = new Map();
  m.set('Label', f.label.trim());
  m.set('ProgramArguments', f.args.slice());
  if (f.workingDirectory.trim()) m.set('WorkingDirectory', f.workingDirectory.trim());
  if (f.env.length) m.set('EnvironmentVariables', new Map(f.env.map(([k, v]) => [k, v])));
  if (f.runAtLoad) m.set('RunAtLoad', true);
  if (f.schedule === 'interval' && f.startInterval > 0) m.set('StartInterval', BigInt(Math.floor(f.startInterval)));
  if (f.schedule === 'calendar') {
    const dicts = f.calendar.map((c) => new Map(CAL_KEYS.filter((k) => c[k] !== undefined).map((k) => [k, BigInt(c[k]!)] as [string, PValue])) as PDict);
    if (dicts.length === 1) m.set('StartCalendarInterval', dicts[0]);
    else if (dicts.length > 1) m.set('StartCalendarInterval', dicts);
  }
  if (f.keepAlive) m.set('KeepAlive', true);
  if (f.stdout.trim()) m.set('StandardOutPath', f.stdout.trim());
  if (f.stderr.trim()) m.set('StandardErrorPath', f.stderr.trim());
  return m;
}

export const agentXml = (f: AgentForm) => toXml(buildAgent(f));

export function checkForm(f: AgentForm, envText = ''): { errors: string[]; warnings: string[] } {
  const errors: string[] = [], warnings: string[] = [];
  const label = f.label.trim();
  if (!label) errors.push('Label is required: a unique name such as com.yourname.backup.');
  else {
    if (/\s/.test(label)) errors.push('Label cannot contain spaces. Use dots, like com.yourname.backup.');
    else if (!label.includes('.')) warnings.push('Labels are usually reverse domain names, like com.yourname.backup, so they never clash with another job.');
    if (/[/]/.test(label)) errors.push('Label cannot contain a slash, because it also names the .plist file.');
  }
  if (!f.args.length) errors.push('Add the program to run under ProgramArguments, one argument per line, starting with the program\'s full path.');
  else {
    const prog = f.args[0].trim();
    if (!prog.startsWith('/')) warnings.push(`"${prog}" is not a full path. launchd does not read your shell profile, so tools from Homebrew, nvm or pyenv may not be found. Use the full path, for example /opt/homebrew/bin/node (run: which ${prog.split(/\s/)[0]}).`);
    if (f.args.length === 1 && /\s/.test(prog) && !prog.startsWith('/bin/')) warnings.push('The first line has spaces. Each argument goes on its own line; launchd does not split a command line for you.');
    if (f.args.some((a) => /[|><;&]|\$\(|`/.test(a)) && !(f.args[0] === '/bin/sh' || f.args[0] === '/bin/zsh' || f.args[0] === '/bin/bash')) warnings.push('Pipes, redirects and $(...) need a shell. Put /bin/sh, then -c, then the whole command line as three lines.');
  }
  const tilde = [['WorkingDirectory', f.workingDirectory], ['StandardOutPath', f.stdout], ['StandardErrorPath', f.stderr], ...f.args.map((a, i) => [`Argument ${i + 1}`, a])].filter(([, v]) => /(^|\s|=)~\//.test(v));
  if (tilde.length) warnings.push(`${tilde.map(([k]) => k).join(', ')} ${tilde.length === 1 ? 'uses' : 'use'} ~. The ~ shortcut is a shell feature and launchd runs programs without a shell, so write /Users/yourname/ instead.`);
  if (f.schedule === 'interval' && !(Number.isInteger(f.startInterval) && f.startInterval > 0)) errors.push('StartInterval must be a whole number of seconds, 1 or more.');
  if (f.schedule === 'calendar') {
    if (!f.calendar.length) errors.push('Add at least one time under StartCalendarInterval.');
    f.calendar.forEach((c, i) => {
      for (const k of CAL_KEYS) {
        const v = c[k];
        if (v === undefined) continue;
        const [lo, hi] = CAL_RANGE[k];
        if (!Number.isInteger(v) || v < lo || v > hi) errors.push(`Time ${i + 1}: ${k} must be a whole number from ${lo} to ${hi}.`);
      }
      if (CAL_KEYS.every((k) => c[k] === undefined)) errors.push(`Time ${i + 1} is empty, which would mean every minute. Set at least a Minute.`);
      else if (c.Minute === undefined) warnings.push(`Time ${i + 1} has no Minute, so it runs every minute of the matching hours. Set Minute to 0 to run once.`);
    });
  }
  const bad = splitLines(envText).filter((l) => !/^[A-Za-z_][A-Za-z0-9_]*=/.test(l.trim()));
  if (bad.length) errors.push(`Environment variables must be KEY=value lines. Check: ${bad.slice(0, 3).join(', ')}.`);
  if (!f.runAtLoad && f.schedule === 'none' && !f.keepAlive) warnings.push('Nothing starts this job on its own: no RunAtLoad, schedule or KeepAlive. It will only run when you start it with launchctl kickstart.');
  if (f.keepAlive && f.schedule !== 'none') warnings.push('KeepAlive restarts the program whenever it exits, so a schedule on top of it rarely makes sense.');
  if ((f.keepAlive || f.schedule !== 'none') && !f.stdout.trim() && !f.stderr.trim()) warnings.push('No log paths. Set StandardOutPath and StandardErrorPath so you can see what the job printed when something goes wrong.');
  return { errors, warnings };
}

/** Terminal commands to install, check, run and remove the agent. */
export function agentCommands(label: string): { title: string; cmd: string }[] {
  const l = label.trim() || 'com.example.job';
  const path = `~/Library/LaunchAgents/${l}.plist`;
  return [
    { title: 'Check the file after saving it as', cmd: `plutil -lint ${path}` },
    { title: 'Load it (starts the schedule now and at every login)', cmd: `launchctl bootstrap gui/$(id -u) ${path}` },
    { title: 'See its status, last exit code and next run', cmd: `launchctl print gui/$(id -u)/${l}` },
    { title: 'Run it right now', cmd: `launchctl kickstart -k gui/$(id -u)/${l}` },
    { title: 'Unload it (do this before editing, then load again)', cmd: `launchctl bootout gui/$(id -u)/${l}` },
  ];
}

/* ---------- Explain ---------- */

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const two = (n: number) => String(n).padStart(2, '0');

export function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th';
  return `${n}${s}`;
}

/** "every Monday at 09:30", "every hour at minute 15", "every day at 09:00". Missing keys are wildcards. */
export function describeCalendar(c: Calendar): string {
  const { Minute: mi, Hour: hr, Day: d, Weekday: wd, Month: mo } = c;
  let when: string;
  if (mi === undefined && hr === undefined) when = 'every minute';
  else if (mi === undefined) when = `every minute from ${two(hr!)}:00 to ${two(hr!)}:59`;
  else if (hr === undefined) when = `every hour at minute ${mi}`;
  else when = `at ${two(hr)}:${two(mi)}`;
  const days: string[] = [];
  if (wd !== undefined && d !== undefined) days.push(`on ${WEEKDAYS[wd] || `weekday ${wd}`}s and on the ${ordinal(d)} of the month`);
  else if (wd !== undefined) days.push(`every ${WEEKDAYS[wd] || `weekday ${wd}`}`);
  else if (d !== undefined) days.push(`on the ${ordinal(d)} of every month`);
  else if (hr !== undefined) days.push('every day');
  const inMonth = mo !== undefined ? ` in ${MONTHS[mo - 1] || `month ${mo}`}` : '';
  if (days.length && days[0].startsWith('on the') && inMonth) return `${when} on the ${ordinal(d!)} of ${MONTHS[mo! - 1] || `month ${mo}`}`;
  return [days[0], when].filter(Boolean).join(' ').replace(/^every day every minute/, 'every minute') + inMonth;
}

export function humanSeconds(s: number): string {
  if (s % 86400 === 0) return s === 86400 ? 'day' : `${s / 86400} days`;
  if (s % 3600 === 0) return s === 3600 ? 'hour' : `${s / 3600} hours`;
  if (s % 60 === 0) return s === 60 ? 'minute' : `${s / 60} minutes`;
  return s === 1 ? 'second' : `${s} seconds`;
}

/** Quote an argument for display the way a shell would need it. */
export function shellQuote(a: string): string { return /^[\w@%+=:,./-]+$/.test(a) ? a : `'${a.replace(/'/g, `'\\''`)}'`; }

const asNum = (v: PValue | undefined): number | undefined => (typeof v === 'bigint' ? Number(v) : typeof v === 'number' ? v : undefined);
const asStr = (v: PValue | undefined) => (typeof v === 'string' ? v : undefined);

export interface Explanation { title: string; lines: string[]; warnings: string[]; other: string[] }

export function explainAgent(v: PValue): Explanation {
  if (!(v instanceof Map)) throw new Error('A launchd job is a <dict> at the top of the plist. This one starts with something else.');
  const lines: string[] = [], warnings: string[] = [];
  const known = new Set<string>();
  const get = (k: string) => { known.add(k); return v.get(k); };
  const label = asStr(get('Label'));
  if (!label) warnings.push('It has no Label, which launchd requires.');
  const prog = asStr(get('Program'));
  const args = get('ProgramArguments');
  const argv = Array.isArray(args) ? args.filter((a): a is string => typeof a === 'string') : [];
  if (prog || argv.length) lines.push(`It runs: ${[prog || argv[0], ...argv.slice(1)].filter(Boolean).map((a) => shellQuote(a!)).join(' ')}`);
  else warnings.push('It has neither Program nor ProgramArguments, so there is nothing to run.');
  const wd = asStr(get('WorkingDirectory')); if (wd) lines.push(`It runs inside the folder ${wd}.`);
  const env = get('EnvironmentVariables');
  if (env instanceof Map && env.size) lines.push(`It sets ${env.size === 1 ? 'one environment variable' : `${env.size} environment variables`}: ${[...env.keys()].join(', ')}.`);
  const user = asStr(get('UserName')); if (user) lines.push(`It runs as the user ${user} (this only applies to daemons run by root).`);
  let triggers = 0;
  if (get('RunAtLoad') === true) { triggers++; lines.push('It starts as soon as it is loaded, which for a LaunchAgent means at login.'); }
  const si = asNum(get('StartInterval'));
  if (si !== undefined && si > 0) { triggers++; lines.push(`It runs every ${humanSeconds(si)}. If the Mac is asleep when a run is due, that run is skipped.`); }
  const cal = get('StartCalendarInterval');
  const cals = cal instanceof Map ? [cal] : Array.isArray(cal) ? cal.filter((c): c is PDict => c instanceof Map) : [];
  if (cals.length) {
    triggers++;
    const parts = cals.map((c) => describeCalendar(Object.fromEntries(CAL_KEYS.filter((k) => c.has(k)).map((k) => [k, asNum(c.get(k))])) as Calendar));
    lines.push(`It runs ${parts.length === 1 ? parts[0] : parts.map((p, i) => (i === parts.length - 1 ? `and ${p}` : p)).join(parts.length > 2 ? ', ' : ' ')}. If the Mac is asleep at that time, it runs when the Mac wakes.`);
  }
  const ka = get('KeepAlive');
  if (ka === true) { triggers++; lines.push('launchd keeps it running: whenever it exits, it is started again.'); }
  else if (ka instanceof Map) {
    triggers++;
    const conds: string[] = [];
    if (ka.get('SuccessfulExit') === false) conds.push('it exits with an error');
    if (ka.get('SuccessfulExit') === true) conds.push('it exits cleanly');
    if (ka.get('Crashed') === true) conds.push('it crashes');
    const ps = ka.get('PathState'); if (ps instanceof Map) conds.push(`certain paths exist or not (${[...ps.keys()].join(', ')})`);
    const oj = ka.get('OtherJobEnabled'); if (oj instanceof Map) conds.push(`other jobs are loaded (${[...oj.keys()].join(', ')})`);
    lines.push(conds.length ? `launchd starts it again when ${conds.join(' or ')}.` : 'launchd keeps it alive under the conditions in its KeepAlive dictionary.');
  }
  const wp = get('WatchPaths'); if (Array.isArray(wp) && wp.length) { triggers++; lines.push(`It runs whenever any of these change: ${wp.filter((x) => typeof x === 'string').join(', ')}.`); }
  const qd = get('QueueDirectories'); if (Array.isArray(qd) && qd.length) { triggers++; lines.push(`It runs while any of these folders are not empty: ${qd.filter((x) => typeof x === 'string').join(', ')}.`); }
  if (get('StartOnMount') === true) { triggers++; lines.push('It runs every time a disk is mounted.'); }
  if (get('MachServices') instanceof Map) { triggers++; lines.push('It starts on demand when another program talks to its Mach services.'); }
  if (get('Sockets') instanceof Map) { triggers++; lines.push('It starts on demand when a connection arrives on its sockets.'); }
  if (!triggers) warnings.push('Nothing starts it on its own: no RunAtLoad, schedule, KeepAlive or watch paths. It runs only when started by hand, for example with launchctl kickstart.');
  const out = asStr(get('StandardOutPath')), err = asStr(get('StandardErrorPath'));
  if (out && err && out === err) lines.push(`Its output and errors go to ${out}.`);
  else { if (out) lines.push(`Its output goes to ${out}.`); if (err) lines.push(`Its errors go to ${err}.`); }
  if (!out && !err) lines.push('Its output is not saved anywhere.');
  const th = asNum(get('ThrottleInterval')); if (th !== undefined) lines.push(`launchd waits at least ${humanSeconds(th)} between starts.`);
  const nice = asNum(get('Nice')); if (nice !== undefined) lines.push(`It runs at nice level ${nice} (${nice > 0 ? 'lower priority' : nice < 0 ? 'higher priority' : 'normal priority'}).`);
  const pt = asStr(get('ProcessType')); if (pt) lines.push(`Its process type is ${pt}, which tells macOS how much to limit its resources.`);
  if (get('LowPriorityIO') === true) lines.push('Its disk access runs at low priority.');
  if (get('Disabled') === true) warnings.push('It is marked Disabled, so launchd will not load it.');
  const lim = get('LimitLoadToSessionType'); if (lim !== undefined) lines.push(`It loads only in these sessions: ${Array.isArray(lim) ? lim.join(', ') : String(lim)}.`);
  for (const k of ['Program', 'ProgramArguments', 'Label']) known.add(k);
  const other = [...v.keys()].filter((k) => !known.has(k));
  return { title: label ? `${label}` : 'This job', lines, warnings, other };
}
