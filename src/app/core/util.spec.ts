import { filenameFromDisposition, parseFieldErrors, uuid } from './util';

describe('util', () => {
  it('parses "field: message" details', () => {
    expect(parseFieldErrors(['username: too short', 'something odd'])).toEqual({ username: 'too short' });
  });
  it('reads the CSV filename from Content-Disposition', () => {
    expect(filenameFromDisposition('attachment; filename="daily-2026.csv"', 'x.csv')).toBe('daily-2026.csv');
    expect(filenameFromDisposition(null, 'x.csv')).toBe('x.csv');
  });
  it('makes distinct uuids', () => {
    expect(uuid()).not.toBe(uuid());
    expect(uuid()).toMatch(/^[0-9a-f-]{36}$/);
  });
});
