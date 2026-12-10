import { getNextBirthdayCountdown } from '@/lib/birthdays-utils';
import { getEcuadorDateParts } from '@/lib/date-utils';
import { Timestamp } from 'firebase/firestore';

// A calendar day in Ecuador, regardless of the computer running the tests.
const ecuadorNoon = (year: number, month: number, day: number): Date =>
  new Date(Date.UTC(year, month - 1, day, 17));

const birthday = (year: number, month: number, day: number) =>
  Timestamp.fromDate(ecuadorNoon(year, month, day));

describe('getNextBirthdayCountdown (America/Guayaquil)', () => {
  it('counts down the days left to the birthday', () => {
    const ana = birthday(2000, 5, 20);

    const cases: Array<[Date, number]> = [
      [ecuadorNoon(2026, 5, 6), 14],
      [ecuadorNoon(2026, 5, 13), 7],
      [ecuadorNoon(2026, 5, 17), 3],
      [ecuadorNoon(2026, 5, 19), 1],
      [ecuadorNoon(2026, 5, 20), 0],
    ];

    for (const [today, expectedDaysUntil] of cases) {
      const countdown = getNextBirthdayCountdown(ana, today);
      expect(countdown?.daysUntil).toBe(expectedDaysUntil);
      expect(countdown?.turnsAge).toBe(26);
    }
  });

  it('counts a January birthday down in December of the previous year', () => {
    // 14 days before Jan 5, 2027 is Dec 22, 2026: the countdown must roll
    // over to next year instead of pointing at Jan 5, 2026 (already passed).
    const countdown = getNextBirthdayCountdown(birthday(2000, 1, 5), ecuadorNoon(2026, 12, 22));

    expect(countdown?.daysUntil).toBe(14);
    expect(countdown?.turnsAge).toBe(27);
    expect(getEcuadorDateParts(countdown?.nextBirthday ?? null)).toEqual({
      year: 2027,
      month: 1,
      day: 5,
    });
  });

  it('returns null when there is no valid birth date', () => {
    expect(getNextBirthdayCountdown(null, ecuadorNoon(2026, 5, 6))).toBeNull();
    expect(getNextBirthdayCountdown(undefined, ecuadorNoon(2026, 5, 6))).toBeNull();
  });
});
