/**
 * The WIFI: QR payload understood by iOS and Android cameras (the format documented by the ZXing project):
 *   WIFI:T:WPA;S:<ssid>;P:<password>;H:true;;
 * Backslash, semicolon, comma, colon and double quote inside values are escaped with a backslash.
 */

export type Security = 'WPA' | 'WEP' | 'nopass';

export interface WifiInput { ssid: string; password: string; security: Security; hidden: boolean }

export const escapeWifi = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');

export function wifiString(w: WifiInput): string {
  let s = `WIFI:T:${w.security};S:${escapeWifi(w.ssid)};`;
  if (w.security !== 'nopass') s += `P:${escapeWifi(w.password)};`;
  if (w.hidden) s += 'H:true;';
  return `${s};`;
}

/** Plain warnings about values that phones will reject. Empty when all is well. */
export function wifiWarnings(w: WifiInput): string[] {
  const out: string[] = [];
  const bytes = new TextEncoder().encode(w.ssid).length;
  if (!w.ssid) out.push('Enter the network name (SSID) exactly as it appears on your devices.');
  else if (bytes > 32) out.push(`Network names can be at most 32 bytes long. This one is ${bytes}.`);
  if (w.security === 'WPA') {
    const p = w.password;
    if (!p) out.push('Enter the WiFi password, or choose "No password" for an open network.');
    else if (!(/^[0-9a-fA-F]{64}$/.test(p) || (p.length >= 8 && p.length <= 63))) out.push(`WPA passwords are 8 to 63 characters long. This one has ${p.length}.`);
  }
  if (w.security === 'WEP') {
    const p = w.password;
    if (!([5, 13, 16, 29].includes(p.length) || /^([0-9a-fA-F]{10}|[0-9a-fA-F]{26}|[0-9a-fA-F]{32}|[0-9a-fA-F]{58})$/.test(p))) out.push('WEP keys are 5 or 13 characters, or 10 or 26 hex digits. WEP is also easy to break, so switch the router to WPA2 or WPA3 if you can.');
  }
  return out;
}

export const SECURITY_LABEL: Record<Security, string> = { WPA: 'WPA, WPA2 or WPA3', WEP: 'WEP (old)', nopass: 'No password' };
