import { describe, expect, it } from 'vitest';
import { getContactMode, validateContact } from '../../src/lib/contact';

describe('getContactMode', () => {
  it('uses the form when a key is set (even with an email)', () => {
    expect(getContactMode('abc-123', undefined)).toBe('form');
    expect(getContactMode('abc-123', 'a@b.co')).toBe('form');
  });
  it('falls back to mailto when no key but an email is set', () => {
    expect(getContactMode(undefined, 'a@b.co')).toBe('mailto');
    expect(getContactMode('', 'a@b.co')).toBe('mailto');
    expect(getContactMode('   ', 'a@b.co')).toBe('mailto');
  });
  it('renders links only (no form) with neither key nor email', () => {
    expect(getContactMode(undefined, undefined)).toBe('links');
    expect(getContactMode('', '')).toBe('links');
    expect(getContactMode(' ', ' ')).toBe('links');
  });
});

describe('validateContact', () => {
  it('flags every empty field as required', () => {
    expect(validateContact({ name: '', email: '', message: '' })).toEqual({
      name: 'required',
      email: 'required',
      message: 'required',
    });
    expect(validateContact({ name: '  ', email: ' ', message: '\n' })).toMatchObject({ name: 'required' });
  });
  it('flags a malformed email', () => {
    expect(validateContact({ name: 'A', email: 'nope', message: 'hi' })).toEqual({ email: 'email' });
    expect(validateContact({ name: 'A', email: 'a@b', message: 'hi' })).toEqual({ email: 'email' });
  });
  it('returns no errors for valid input', () => {
    expect(validateContact({ name: 'A', email: 'a@b.co', message: 'hi' })).toEqual({});
  });
});
