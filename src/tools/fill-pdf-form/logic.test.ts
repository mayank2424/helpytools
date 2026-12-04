import { describe, it, expect } from 'vitest';
import { fieldLabel, changedValues, type FieldInfo } from './logic';

describe('form helpers', () => {
  it('labels fields', () => {
    expect(fieldLabel('applicant.full_name')).toBe('Applicant full name');
    expect(fieldLabel('firstName[0]')).toBe('First Name');
  });
  it('sends only changes', () => {
    const fields: FieldInfo[] = [{ name: 'a', kind: 'text', value: 'x' }, { name: 'b', kind: 'checkbox', value: false }, { name: 'c', kind: 'list', value: ['1'] }];
    expect(changedValues(fields, { a: 'x', b: true, c: ['1'] })).toEqual({ b: true });
  });
});
