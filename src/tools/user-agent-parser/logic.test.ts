import { describe, it, expect } from 'vitest';
import { parseUA } from './logic';

describe('user agent parser', () => {
  it('reads an iPhone', () => {
    const r = parseUA('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1')!;
    expect([r.browser, r.engine, r.os, r.device, r.deviceType, r.bot]).toEqual(['Mobile Safari 17.5', 'WebKit 605.1.15', 'iOS 17.5', 'Apple iPhone', 'mobile', false]);
    expect(r.summary).toBe('Mobile Safari 17 on iOS 17.5, mobile');
  });
  it('reads Edge on Windows', () => {
    const r = parseUA('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0')!;
    expect([r.browser, r.engine, r.os, r.cpu, r.deviceType]).toEqual(['Edge 131.0.0.0', 'Blink 131.0.0.0', 'Windows 10', 'amd64', 'desktop']);
    expect(r.summary).toBe('Edge 131 on Windows 10, desktop');
  });
  it('spots crawlers and tools', () => {
    const g = parseUA('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')!;
    expect(g.bot).toBe(true);
    expect(g.summary).toBe('Googlebot 2, an automated crawler');
    expect(parseUA('curl/8.7.1')!.bot).toBe(true);
  });
  it('empty and unknown', () => {
    expect(parseUA('  ')).toBeNull();
    expect(parseUA('hello world')!.summary).toBe('');
  });
});
