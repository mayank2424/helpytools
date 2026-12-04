import { describe, it, expect } from 'vitest';
import { escapeWifi, wifiString, wifiWarnings } from './logic';

describe('WIFI QR payload', () => {
  it('escapes the special characters', () => {
    expect(escapeWifi('a\\b;c,d:e"f')).toBe('a\\\\b\\;c\\,d\\:e\\"f');
    expect(escapeWifi('plain name')).toBe('plain name');
  });
  it('builds WPA, WEP, open and hidden networks', () => {
    expect(wifiString({ ssid: 'Home', password: 'correct horse', security: 'WPA', hidden: false })).toBe('WIFI:T:WPA;S:Home;P:correct horse;;');
    expect(wifiString({ ssid: 'Cafe; "Free"', password: 'a:b,c\\d', security: 'WPA', hidden: true })).toBe('WIFI:T:WPA;S:Cafe\\; \\"Free\\";P:a\\:b\\,c\\\\d;H:true;;');
    expect(wifiString({ ssid: 'Old', password: '12345', security: 'WEP', hidden: false })).toBe('WIFI:T:WEP;S:Old;P:12345;;');
    expect(wifiString({ ssid: 'Guest', password: 'ignored', security: 'nopass', hidden: false })).toBe('WIFI:T:nopass;S:Guest;;');
    expect(wifiString({ ssid: 'Café ☕', password: 'pässwörd1', security: 'WPA', hidden: false })).toBe('WIFI:T:WPA;S:Café ☕;P:pässwörd1;;');
  });
  it('warns about values phones reject', () => {
    expect(wifiWarnings({ ssid: 'Home', password: 'longenough', security: 'WPA', hidden: false })).toEqual([]);
    expect(wifiWarnings({ ssid: 'Home', password: 'short', security: 'WPA', hidden: false })).toEqual(['WPA passwords are 8 to 63 characters long. This one has 5.']);
    expect(wifiWarnings({ ssid: 'Home', password: 'z'.repeat(64), security: 'WPA', hidden: false })).toHaveLength(1);
    expect(wifiWarnings({ ssid: 'Home', password: 'ABCDEF0123'.repeat(6) + 'ABCD', security: 'WPA', hidden: false })).toEqual([]);
    expect(wifiWarnings({ ssid: '', password: '', security: 'nopass', hidden: false })).toEqual(['Enter the network name (SSID) exactly as it appears on your devices.']);
    expect(wifiWarnings({ ssid: 'x'.repeat(33), password: '', security: 'nopass', hidden: false })).toEqual(['Network names can be at most 32 bytes long. This one is 33.']);
    expect(wifiWarnings({ ssid: 'Old', password: '0123456789', security: 'WEP', hidden: false })).toEqual([]);
    expect(wifiWarnings({ ssid: 'Old', password: '123', security: 'WEP', hidden: false })).toHaveLength(1);
  });
});
