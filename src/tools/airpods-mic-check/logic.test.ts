import { describe, it, expect } from 'vitest';
import { rmsDb, meterPos, realName, isBluetoothHeadset, verdict } from './logic';

describe('mic check', () => {
  it('measures RMS in dBFS', () => {
    expect(rmsDb(new Float32Array([1, -1, 1, -1]))).toBeCloseTo(0, 6);
    expect(rmsDb(new Float32Array([0.1, -0.1]))).toBeCloseTo(-20, 6);
    expect(rmsDb(new Float32Array(8))).toBe(-Infinity);
    expect(rmsDb(new Float32Array())).toBe(-Infinity);
  });
  it('maps levels onto a 60 dB meter', () => {
    expect(meterPos(0)).toBe(1);
    expect(meterPos(-30)).toBe(0.5);
    expect(meterPos(-90)).toBe(0);
    expect(meterPos(-Infinity)).toBe(0);
  });
  it('cleans default labels and spots headsets', () => {
    expect(realName('Default - MacBook Pro Microphone (Built-in)')).toBe('MacBook Pro Microphone (Built-in)');
    expect(isBluetoothHeadset("Default - Sam's AirPods Pro (Bluetooth)")).toBe(true);
    expect(isBluetoothHeadset('MacBook Pro Microphone (Built-in)')).toBe(false);
  });
  it('judges a take', () => {
    expect(verdict(-Infinity, -Infinity)).toBe('silent');
    expect(verdict(-20, -50)).toBe('quiet');
    expect(verdict(-6, -24)).toBe('good');
    expect(verdict(-0.2, -12)).toBe('loud');
  });
});
