/** User agent parsing with ua-parser-js v2 and its bot extensions. */
import { UAParser } from 'ua-parser-js';
import { Bots, CLIs, Crawlers, Fetchers, InApps, Emails, MediaPlayers, Libraries } from 'ua-parser-js/extensions';

export interface UAInfo {
  browser: string; engine: string; os: string; device: string; deviceType: string; cpu: string; bot: boolean; summary: string;
  raw: ReturnType<typeof UAParser>;
}

const join = (...p: (string | undefined)[]) => p.filter(Boolean).join(' ');
const BOT_TYPES = new Set(['crawler', 'fetcher', 'cli', 'library']);

export function parseUA(ua: string): UAInfo | null {
  const s = ua.trim();
  if (!s) return null;
  const r = UAParser(s, [Bots, CLIs, Crawlers, Fetchers, InApps, Emails, MediaPlayers, Libraries] as never);
  const btype = (r.browser as { type?: string }).type || '';
  const bot = BOT_TYPES.has(btype) || /bot|crawler|spider|slurp|crawl/i.test(s);
  const browser = join(r.browser.name, r.browser.version);
  const engine = join(r.engine.name, r.engine.version);
  const os = join(r.os.name, r.os.version);
  const device = join(r.device.vendor, r.device.model);
  const deviceType = r.device.type || (bot ? 'bot' : r.os.name && /Windows|Mac OS|macOS|Linux|Chrom|Ubuntu|Fedora|Debian/.test(r.os.name) ? 'desktop' : '');
  const cpu = r.cpu.architecture || '';
  if (!browser && !engine && !os && !device && !cpu) return { browser, engine, os, device, deviceType, cpu, bot, summary: '', raw: r };
  const bShort = join(r.browser.name, r.browser.major);
  const summary = bot
    ? `${bShort || 'A bot'}, an automated ${btype || 'bot'}`
    : `${bShort || 'Unknown browser'}${os ? ` on ${os}` : ''}${deviceType ? `, ${deviceType}` : ''}`;
  return { browser, engine, os, device, deviceType, cpu, bot, summary, raw: r };
}
