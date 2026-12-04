import { describe, it, expect } from 'vitest';
import { tokenize, parseCurl, toFetch, toPython } from './logic';

describe('tokenizer', () => {
  it('handles quotes, escapes, continuations and $\'..\'', () => {
    expect(tokenize(`curl -H 'A: b c' \\\n  -d "x=\\"1\\"" $'line\\nnext' plain\\ word`)).toEqual(['curl', '-H', 'A: b c', '-d', 'x="1"', 'line\nnext', 'plain word']);
    expect(() => tokenize("curl 'open")).toThrow('A single quote is never closed. Check the quotes in your command.');
  });
});

describe('curl to fetch', () => {
  it('JSON POST with headers', () => {
    const r = parseCurl(`curl -X POST https://api.example.com/v1/items -H 'Authorization: Bearer abc' -H 'Content-Type: application/json' -d '{"name":"mug","qty":2,"ok":true,"tag":null}'`);
    expect(r.method).toBe('POST');
    expect(toFetch(r)).toBe(`const response = await fetch('https://api.example.com/v1/items', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer abc',
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    "name": "mug",
    "qty": 2,
    "ok": true,
    "tag": null
  }),
});
const text = await response.text();
console.log(response.status, text);`);
    expect(toPython(r)).toBe(`import requests

headers = {
    'Authorization': 'Bearer abc',
}

json_data = {
    'name': 'mug',
    'qty': 2,
    'ok': True,
    'tag': None,
}

response = requests.post('https://api.example.com/v1/items', headers=headers, json=json_data)
print(response.status_code)
print(response.text)`);
  });
  it('plain GET, bundled flags, user, -G and timeout', () => {
    const r = parseCurl('curl -sSL -u alice:pw -G https://example.com/search -d q=fn%20row -d page=2 -m 5 -k');
    expect(r.method).toBe('GET');
    expect(r.url).toBe('https://example.com/search?q=fn%20row&page=2');
    expect(toFetch(r)).toBe(`// curl -k skipped certificate checks. fetch always checks certificates, and that cannot be turned off.
const response = await fetch('https://example.com/search?q=fn%20row&page=2', {
  headers: {
    'Authorization': 'Basic YWxpY2U6cHc='
  },
  signal: AbortSignal.timeout(5000),
});
const text = await response.text();
console.log(response.status, text);`);
    expect(toPython(r)).toBe(`import requests

response = requests.get('https://example.com/search?q=fn%20row&page=2', auth=('alice', 'pw'), verify=False, timeout=5)
print(response.status_code)
print(response.text)`);
  });
  it('form data, urlencode, cookies and -XPUT', () => {
    const f = parseCurl('curl https://x.test/up -F name=Asha -F photo=@me.jpg -b "sid=1" -A fnrow/1');
    expect(f.method).toBe('POST');
    expect(toFetch(f)).toContain("form.append('photo', fileInput.files[0]); // the file me.jpg");
    expect(toPython(f)).toContain("files = {\n    'photo': open('me.jpg', 'rb'),\n}");
    const u = parseCurl("curl -XPUT x.test/a --data-urlencode 'msg=hi there&more'");
    expect(u.method).toBe('PUT');
    expect(u.url).toBe('http://x.test/a');
    expect(u.body).toBe('msg=hi%20there%26more');
    expect(u.headers).toEqual([['Content-Type', 'application/x-www-form-urlencoded']]);
  });
  it('--json sets headers', () => {
    const r = parseCurl(`curl --json '{"a":1}' https://x.test`);
    expect(r.headers).toEqual([['Content-Type', 'application/json'], ['Accept', 'application/json']]);
    expect(r.method).toBe('POST');
  });
  it('explains bad input', () => {
    expect(() => parseCurl('wget https://x.test')).toThrow('Expected a command that starts with curl, but it starts with "wget".');
    expect(() => parseCurl('curl -H "A: b"')).toThrow('No URL found');
    expect(() => parseCurl('curl -X')).toThrow('-X needs a value after it.');
  });
});
