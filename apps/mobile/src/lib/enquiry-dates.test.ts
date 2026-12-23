import { describe, expect, it } from 'vitest';

import { isCalendarDate, toLocalCalendarDate } from './enquiry-dates';

describe('rental calendar dates', () => {
  it('keeps the selected local day at either end of the day', () => {
    expect(toLocalCalendarDate(new Date(2028, 1, 29, 0, 1))).toBe('2028-02-29');
    expect(toLocalCalendarDate(new Date(2028, 1, 29, 23, 59))).toBe(
      '2028-02-29',
    );
  });
  it.each(['2028-02-29', '2026-12-03'])('accepts %s', (value) => {
    expect(isCalendarDate(value)).toBe(true);
  });

  it.each([
    '',
    '2026-2-03',
    '2026-02-29',
    '2026-04-31',
    '2026-13-01',
    '0000-01-01',
  ])('rejects %s', (value) => {
    expect(isCalendarDate(value)).toBe(false);
  });
});
