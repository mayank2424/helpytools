import { describe, it, expect } from 'vitest';
import { toTypeScript, pascal, singular } from './logic';

describe('json to typescript', () => {
  it('nested objects, arrays and optional keys', () => {
    const v = { id: 1, name: 'Asha', tags: ['a'], address: { city: 'Pune', zip: null }, orders: [{ sku: 'A', qty: 2 }, { sku: 'B', qty: 1, gift: true }], 'first-name': 'x', empty: [] };
    expect(toTypeScript(v)).toBe(`export interface Root {
  id: number;
  name: string;
  tags: string[];
  address: Address;
  orders: Order[];
  "first-name": string;
  empty: unknown[];
}

export interface Address {
  city: string;
  zip: null;
}

export interface Order {
  sku: string;
  qty: number;
  gift?: boolean;
}
`);
  });
  it('type style, readonly, no export, custom root', () => {
    expect(toTypeScript({ a: 1, b: {} }, { style: 'type', readonly: true, exported: false, rootName: 'user profile' })).toBe('type UserProfile = {\n  readonly a: number;\n  readonly b: B;\n};\n\ntype B = {};\n');
  });
  it('unions and mixed arrays', () => {
    expect(toTypeScript({ v: [1, 'x', null], w: [[1, 2]] })).toBe('export interface Root {\n  v: (string | number | null)[];\n  w: number[][];\n}\n');
  });
  it('root arrays and scalars', () => {
    expect(toTypeScript([{ id: 1 }, { id: 2, n: 'x' }])).toBe('export type Root = RootItem[];\n\nexport interface RootItem {\n  id: number;\n  n?: string;\n}\n');
    expect(toTypeScript('hi')).toBe('export type Root = string;\n');
    expect(toTypeScript([{ id: 1 }], { optional: false, rootName: 'users' })).toBe('export type Users = User[];\n\nexport interface User {\n  id: number;\n}\n');
  });
  it('reuses identical shapes and renames clashes', () => {
    expect(toTypeScript({ from: { lat: 1, lng: 2 }, to: { lat: 3, lng: 4 }, item: { x: 1 }, items: [{ y: 'a' }] })).toBe(
      'export interface Root {\n  from: From;\n  to: From;\n  item: Item;\n  items: Item2[];\n}\n\nexport interface From {\n  lat: number;\n  lng: number;\n}\n\nexport interface Item {\n  x: number;\n}\n\nexport interface Item2 {\n  y: string;\n}\n');
  });
  it('names', () => {
    expect(pascal('user_profile')).toBe('UserProfile');
    expect(pascal('createdAt')).toBe('CreatedAt');
    expect(pascal('2fa')).toBe('T2fa');
    expect(singular('categories')).toBe('category');
    expect(singular('status')).toBe('status');
    expect(singular('orders')).toBe('order');
  });
});
