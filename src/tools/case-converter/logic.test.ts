import { describe, it, expect } from 'vitest';
import { convertCase, titleCase, sentenceCase, splitWords } from './logic';

describe('case converter', () => {
  it('title case keeps small words lower except first and last', () => {
    expect(titleCase('the lord of the rings: the return of the king')).toBe('The Lord of the Rings: The Return of the King');
    expect(titleCase('what are you looking at')).toBe('What Are You Looking At');
    expect(titleCase('how to build a website with HTML and CSS')).toBe('How to Build a Website With HTML and CSS');
    expect(titleCase('THE QUICK BROWN FOX')).toBe('The Quick Brown Fox');
    expect(titleCase('iPhone sales rose')).toBe('iPhone Sales Rose');
    expect(titleCase('a well-known fact')).toBe('A Well-Known Fact');
  });
  it('sentence case', () => {
    expect(sentenceCase('HELLO THERE. HOW ARE YOU? i AM FINE')).toBe('Hello there. How are you? I am fine');
    expect(sentenceCase('HELLO THERE. HOW ARE YOU')).toBe('Hello there. How are you');
    expect(sentenceCase('HELLO THERE. HOW ARE YOU')).toBe('Hello there. How are you');
    expect(sentenceCase('we use NASA data. it works')).toBe('We use NASA data. It works');
  });
  it('splits identifiers into words', () => {
    expect(splitWords('userAccountID')).toEqual(['user', 'Account', 'ID']);
    expect(splitWords('XMLHttpRequest')).toEqual(['XML', 'Http', 'Request']);
    expect(splitWords("it's a user_name-field")).toEqual(['its', 'a', 'user', 'name', 'field']);
  });
  it('code styles per line', () => {
    const t = 'user account id\nHTTP status code';
    expect(convertCase(t, 'camel')).toBe('userAccountId\nhttpStatusCode');
    expect(convertCase(t, 'pascal')).toBe('UserAccountId\nHttpStatusCode');
    expect(convertCase(t, 'snake')).toBe('user_account_id\nhttp_status_code');
    expect(convertCase(t, 'kebab')).toBe('user-account-id\nhttp-status-code');
    expect(convertCase(t, 'constant')).toBe('USER_ACCOUNT_ID\nHTTP_STATUS_CODE');
    expect(convertCase('Straße', 'upper')).toBe('STRASSE');
    expect(convertCase('ÉCOLE', 'lower')).toBe('école');
  });
});
