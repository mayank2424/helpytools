/** Turn a curl command into fetch() and Python requests code. */

export class CurlError extends Error {}

/** Split a shell command line like a POSIX shell would (quotes, escapes, $'..', line continuations). */
export function tokenize(cmd: string): string[] {
  const s = cmd.replace(/\r\n?/g, '\n');
  const out: string[] = [];
  let cur = '';
  let has = false;
  let i = 0;
  const push = () => { if (has) out.push(cur); cur = ''; has = false; };
  while (i < s.length) {
    const c = s[i];
    if (c === '\\' && s[i + 1] === '\n') { i += 2; continue; }
    if (c === '^' && s[i + 1] === '\n') { i += 2; continue; } // Windows cmd continuation
    if (c === ' ' || c === '\t' || c === '\n') { push(); i++; continue; }
    if (c === "'") {
      const end = s.indexOf("'", i + 1);
      if (end < 0) throw new CurlError('A single quote is never closed. Check the quotes in your command.');
      cur += s.slice(i + 1, end); has = true; i = end + 1; continue;
    }
    if (c === '$' && s[i + 1] === "'") {
      i += 2; has = true;
      for (;;) {
        if (i >= s.length) throw new CurlError("A $'...' string is never closed. Check the quotes in your command.");
        const d = s[i];
        if (d === "'") { i++; break; }
        if (d === '\\') {
          const e = s[i + 1];
          const map: Record<string, string> = { n: '\n', t: '\t', r: '\r', '\\': '\\', "'": "'", '"': '"', a: '\x07', b: '\b', e: '\x1b', f: '\f', v: '\v', '0': '\0' };
          if (e === 'x' && /^[0-9a-fA-F]{1,2}/.test(s.slice(i + 2))) { const m = s.slice(i + 2).match(/^[0-9a-fA-F]{1,2}/)![0]; cur += String.fromCharCode(parseInt(m, 16)); i += 2 + m.length; continue; }
          if (e === 'u' && /^[0-9a-fA-F]{4}/.test(s.slice(i + 2))) { cur += String.fromCharCode(parseInt(s.slice(i + 2, i + 6), 16)); i += 6; continue; }
          if (e in map) { cur += map[e]; i += 2; continue; }
          cur += d; i++; continue;
        }
        cur += d; i++;
      }
      continue;
    }
    if (c === '"') {
      i++; has = true;
      for (;;) {
        if (i >= s.length) throw new CurlError('A double quote is never closed. Check the quotes in your command.');
        const d = s[i];
        if (d === '"') { i++; break; }
        if (d === '\\' && i + 1 < s.length && '"\\$`\n'.includes(s[i + 1])) { if (s[i + 1] !== '\n') cur += s[i + 1]; i += 2; continue; }
        cur += d; i++;
      }
      continue;
    }
    if (c === '\\' && i + 1 < s.length) { cur += s[i + 1]; has = true; i += 2; continue; }
    cur += c; has = true; i++;
  }
  push();
  return out;
}

export interface CurlRequest {
  method: string;
  url: string;
  headers: [string, string][];
  body?: string;
  form?: { name: string; value: string; file?: string }[];
  auth?: { user: string; pass: string };
  insecure: boolean;
  timeout?: number;
  notes: string[];
}

const WITH_ARG = new Set(['-X', '--request', '-H', '--header', '-d', '--data', '--data-ascii', '--data-raw', '--data-binary', '--data-urlencode', '--json',
  '-F', '--form', '--form-string', '-u', '--user', '-b', '--cookie', '-A', '--user-agent', '-e', '--referer', '--url', '-o', '--output', '-m', '--max-time',
  '--connect-timeout', '-w', '--write-out', '-c', '--cookie-jar', '-x', '--proxy', '--retry', '-T', '--upload-file', '--cacert', '--cert', '--key', '-r', '--range',
  '--resolve', '--limit-rate', '-K', '--config', '--oauth2-bearer', '--user-agent']);
const SHORT_WITH_ARG = new Set(['X', 'H', 'd', 'F', 'u', 'b', 'A', 'e', 'o', 'm', 'w', 'c', 'x', 'T', 'r', 'K']);
const QUIET = new Set(['-s', '--silent', '-S', '--show-error', '-v', '--verbose', '-i', '--include', '-f', '--fail', '-O', '--remote-name', '-#', '--progress-bar', '--no-progress-meter', '-N', '--no-buffer', '-L', '--location', '--compressed', '-g', '--globoff', '--http1.1', '--http2', '--fail-with-body']);

function b64(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

export function parseCurl(cmd: string): CurlRequest {
  let t = tokenize(cmd.trim().replace(/^\$\s+/, ''));
  if (!t.length) throw new CurlError('Paste a curl command, for example: curl https://example.com');
  if (t[0] !== 'curl' && !t[0].endsWith('/curl') && t[0] !== 'curl.exe') throw new CurlError(`Expected a command that starts with curl, but it starts with "${t[0].slice(0, 30)}".`);
  t = t.slice(1);
  // Expand bundled short flags: -sSL -> -s -S -L, -XPOST -> -X POST.
  const args: string[] = [];
  let afterDashDash = false;
  for (const a of t) {
    if (afterDashDash || !/^-[^-]/.test(a) || a.length === 2) { args.push(a); if (a === '--') afterDashDash = true; continue; }
    for (let k = 1; k < a.length; k++) {
      const f = a[k];
      if (SHORT_WITH_ARG.has(f)) { args.push(`-${f}`); if (k + 1 < a.length) args.push(a.slice(k + 1)); break; }
      args.push(`-${f}`);
    }
  }
  const r: CurlRequest = { method: '', url: '', headers: [], insecure: false, notes: [] };
  const data: string[] = [];
  let get = false, head = false, json = false, binary = false;
  const header = (k: string, v: string) => r.headers.push([k, v]);
  const hasHeader = (k: string) => r.headers.some(([n]) => n.toLowerCase() === k.toLowerCase());
  const urls: string[] = [];
  for (let i = 0; i < args.length; i++) {
    let a = args[i];
    let inline: string | undefined;
    if (a.startsWith('--') && a.includes('=') && WITH_ARG.has(a.slice(0, a.indexOf('=')))) { inline = a.slice(a.indexOf('=') + 1); a = a.slice(0, a.indexOf('=')); }
    const val = () => {
      if (inline !== undefined) return inline;
      if (i + 1 >= args.length) throw new CurlError(`${a} needs a value after it.`);
      return args[++i];
    };
    if (a === '--') { urls.push(...args.slice(i + 1)); break; }
    if (!a.startsWith('-') || a === '-') { urls.push(a); continue; }
    switch (a) {
      case '-X': case '--request': r.method = val().toUpperCase(); break;
      case '-H': case '--header': {
        const v = val();
        const c = v.indexOf(':');
        if (c < 0) { r.notes.push(`Skipped the header "${v}" because it has no colon.`); break; }
        const name = v.slice(0, c).trim();
        const value = v.slice(c + 1).trim();
        if (!value && v.trim().endsWith(':')) { r.notes.push(`The header ${name} with no value tells curl to remove it; it was left out.`); break; }
        header(name, value); break;
      }
      case '-d': case '--data': case '--data-ascii': {
        const v = val();
        if (v.startsWith('@')) r.notes.push(`curl would read the body from the file ${v.slice(1)}. Replace the placeholder body with that file's contents.`);
        data.push(v.replace(/[\r\n]/g, '')); break;
      }
      case '--data-raw': data.push(val()); break;
      case '--data-binary': { const v = val(); binary = true; if (v.startsWith('@')) r.notes.push(`curl would send the file ${v.slice(1)} as the body. Replace the placeholder body with that file's contents.`); data.push(v); break; }
      case '--data-urlencode': {
        const v = val();
        const eq = v.indexOf('=');
        const at = v.indexOf('@');
        if (at > 0 && (eq < 0 || at < eq)) { r.notes.push(`curl would read and encode the file ${v.slice(at + 1)}.`); data.push(`${v.slice(0, at)}=`); }
        else if (eq < 0) data.push(encodeURIComponent(v));
        else if (eq === 0) data.push(encodeURIComponent(v.slice(1)));
        else data.push(`${v.slice(0, eq)}=${encodeURIComponent(v.slice(eq + 1))}`);
        break;
      }
      case '--json': json = true; data.push(val()); break;
      case '-F': case '--form': case '--form-string': {
        const v = val();
        const eq = v.indexOf('=');
        if (eq < 0) throw new CurlError(`The form field "${v}" needs a name=value.`);
        const name = v.slice(0, eq), value = v.slice(eq + 1);
        r.form = r.form || [];
        if (a !== '--form-string' && (value.startsWith('@') || value.startsWith('<'))) r.form.push({ name, value: '', file: value.slice(1).split(';')[0] });
        else r.form.push({ name, value: a === '--form-string' ? value : value.split(';type=')[0] });
        break;
      }
      case '-u': case '--user': {
        const v = val();
        const c = v.indexOf(':');
        r.auth = c < 0 ? { user: v, pass: '' } : { user: v.slice(0, c), pass: v.slice(c + 1) };
        if (c < 0) r.notes.push('curl would prompt for the password here; the code uses an empty password.');
        break;
      }
      case '--oauth2-bearer': header('Authorization', `Bearer ${val()}`); break;
      case '-b': case '--cookie': {
        const v = val();
        if (v.includes('=')) header('Cookie', v);
        else r.notes.push(`curl would read cookies from the file ${v}; it was left out.`);
        break;
      }
      case '-A': case '--user-agent': header('User-Agent', val()); break;
      case '-e': case '--referer': header('Referer', val()); break;
      case '--url': urls.push(val()); break;
      case '-G': case '--get': get = true; break;
      case '-I': case '--head': head = true; break;
      case '-k': case '--insecure': r.insecure = true; break;
      case '-m': case '--max-time': { const n = Number(val()); if (n > 0) r.timeout = n; break; }
      default:
        if (QUIET.has(a)) {
          if (a === '--compressed') r.notes.push('--compressed needs nothing extra: browsers and requests decompress gzip responses on their own.');
          break;
        }
        if (WITH_ARG.has(a)) { val(); r.notes.push(`Ignored ${a}, which has no equivalent here.`); break; }
        r.notes.push(`Ignored ${a}, which this converter does not know.`);
    }
  }
  if (!urls.length) throw new CurlError('No URL found. Add the address to call, for example: curl https://api.example.com/items');
  if (urls.length > 1) r.notes.push(`curl would call ${urls.length} URLs; only the first is converted.`);
  let url = urls[0];
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) url = `http://${url}`;
  try { new URL(url); } catch { throw new CurlError(`"${urls[0]}" is not a valid URL.`); }
  if (data.length) {
    const body = data.join(json ? '' : '&');
    if (get) {
      url += (url.includes('?') ? '&' : '?') + body;
    } else {
      r.body = body;
      if (json) {
        if (!hasHeader('Content-Type')) header('Content-Type', 'application/json');
        if (!hasHeader('Accept')) header('Accept', 'application/json');
      } else if (!hasHeader('Content-Type')) header('Content-Type', 'application/x-www-form-urlencoded');
    }
  }
  void binary;
  r.url = url;
  r.method = r.method || (head ? 'HEAD' : get ? 'GET' : (r.body !== undefined || r.form) ? 'POST' : 'GET');
  if (r.body !== undefined && r.form) throw new CurlError('A command cannot use both -d and -F: curl refuses that too.');
  return r;
}

const jsStr = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t')}'`;
const pyStr = jsStr;

function isJsonType(r: CurlRequest) {
  const ct = r.headers.find(([k]) => k.toLowerCase() === 'content-type')?.[1] || '';
  return /json/i.test(ct);
}

function parsedJson(r: CurlRequest): unknown | undefined {
  if (r.body === undefined || !isJsonType(r)) return undefined;
  try { return JSON.parse(r.body); } catch { return undefined; }
}

const indentRest = (s: string, pad: string) => s.split('\n').map((l, i) => (i ? pad + l : l)).join('\n');

export function toFetch(r: CurlRequest): string {
  const lines: string[] = [];
  const opts: string[] = [];
  if (r.method !== 'GET') opts.push(`method: ${jsStr(r.method)}`);
  const headers = [...r.headers];
  if (r.auth) headers.push(['Authorization', `Basic ${b64(`${r.auth.user}:${r.auth.pass}`)}`]);
  if (headers.length) opts.push(`headers: {\n${headers.map(([k, v]) => `    ${jsStr(k)}: ${jsStr(v)}`).join(',\n')}\n  }`);
  if (r.form) {
    lines.push('const form = new FormData();');
    for (const f of r.form) {
      if (f.file) lines.push(`form.append(${jsStr(f.name)}, fileInput.files[0]); // the file ${f.file}`);
      else lines.push(`form.append(${jsStr(f.name)}, ${jsStr(f.value)});`);
    }
    lines.push('');
    opts.push('body: form');
  } else if (r.body !== undefined) {
    const j = parsedJson(r);
    opts.push(j !== undefined ? `body: JSON.stringify(${indentRest(JSON.stringify(j, null, 2), '  ')})` : `body: ${jsStr(r.body)}`);
  }
  if (r.timeout) opts.push(`signal: AbortSignal.timeout(${Math.round(r.timeout * 1000)})`);
  const call = opts.length ? `await fetch(${jsStr(r.url)}, {\n  ${opts.join(',\n  ')},\n})` : `await fetch(${jsStr(r.url)})`;
  lines.push(`const response = ${call};`);
  if (r.method !== 'HEAD') lines.push('const text = await response.text();', 'console.log(response.status, text);');
  else lines.push('console.log(response.status, [...response.headers]);');
  if (r.insecure) lines.unshift('// curl -k skipped certificate checks. fetch always checks certificates, and that cannot be turned off.');
  return lines.join('\n');
}

function py(v: unknown, pad = ''): string {
  if (v === null) return 'None';
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') return pyStr(v);
  const inner = `${pad}    `;
  if (Array.isArray(v)) return v.length ? `[\n${v.map((x) => inner + py(x, inner)).join(',\n')},\n${pad}]` : '[]';
  const e = Object.entries(v as Record<string, unknown>);
  return e.length ? `{\n${e.map(([k, x]) => `${inner}${pyStr(k)}: ${py(x, inner)}`).join(',\n')},\n${pad}}` : '{}';
}

export function toPython(r: CurlRequest): string {
  const out: string[] = ['import requests', ''];
  const args: string[] = [pyStr(r.url)];
  const j = parsedJson(r);
  const headers = j !== undefined ? r.headers.filter(([k]) => k.toLowerCase() !== 'content-type') : r.headers;
  if (headers.length) { out.push(`headers = {\n${headers.map(([k, v]) => `    ${pyStr(k)}: ${pyStr(v)}`).join(',\n')},\n}`, ''); args.push('headers=headers'); }
  if (r.form) {
    const files = r.form.filter((f) => f.file);
    const fields = r.form.filter((f) => !f.file);
    if (fields.length) { out.push(`data = {\n${fields.map((f) => `    ${pyStr(f.name)}: ${pyStr(f.value)}`).join(',\n')},\n}`, ''); args.push('data=data'); }
    if (files.length) { out.push(`files = {\n${files.map((f) => `    ${pyStr(f.name)}: open(${pyStr(f.file!)}, 'rb')`).join(',\n')},\n}`, ''); args.push('files=files'); }
  } else if (j !== undefined) {
    out.push(`json_data = ${py(j)}`, ''); args.push('json=json_data');
  } else if (r.body !== undefined) {
    out.push(`data = ${pyStr(r.body)}`, ''); args.push('data=data');
  }
  if (r.auth) args.push(`auth=(${pyStr(r.auth.user)}, ${pyStr(r.auth.pass)})`);
  if (r.insecure) args.push('verify=False');
  if (r.timeout) args.push(`timeout=${r.timeout}`);
  const m = r.method.toLowerCase();
  const fn = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options'].includes(m) ? `requests.${m}(` : `requests.request(${pyStr(r.method)}, `;
  out.push(`response = ${fn}${args.join(', ')})`);
  out.push('print(response.status_code)');
  if (r.method !== 'HEAD') out.push('print(response.text)');
  return out.join('\n');
}
