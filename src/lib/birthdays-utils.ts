import { createEcuadorCalendarDate, getEcuadorDateParts } from '@/lib/date-utils';
import type { Birthday } from '@/lib/types';

export type BirthdayOverviewItem = Birthday & {
  nextBirthday: Date;
  turnsAge: number | null;
  daysUntil: number;
};

export type BirthdaysOverview = {
  today: BirthdayOverviewItem[];
  upcoming: BirthdayOverviewItem[];
};

type GetBirthdaysOverviewOptions = {
  today?: Date;
  daysAhead?: number;
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type NextBirthdayCountdown = {
  nextBirthday: Date;
  daysUntil: number;
  turnsAge: number | null;
};

/**
 * Próximo cumpleaños según el calendario de Ecuador y los días que faltan
 * para celebrarlo. Si el cumpleaños de este año ya pasó, se usa el del año
 * siguiente (un cumpleaños de enero se cuenta regresivamente en diciembre).
 */
export function getNextBirthdayCountdown(
  birthDate: unknown,
  today: Date = new Date()
): NextBirthdayCountdown | null {
  // All calendar comparisons use Ecuador's civil day, never the host's timezone.
  const birth = getEcuadorDateParts(birthDate);
  const todayParts = getEcuadorDateParts(today);
  if (!birth || !todayParts) return null;

  const todayUtcDay = Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day);

  let nextBirthday = createEcuadorCalendarDate(todayParts.year, birth.month, birth.day);
  let nextUtcDay = Date.UTC(
    nextBirthday.getUTCFullYear(),
    nextBirthday.getUTCMonth(),
    nextBirthday.getUTCDate()
  );

  if (nextUtcDay < todayUtcDay) {
    nextBirthday = createEcuadorCalendarDate(todayParts.year + 1, birth.month, birth.day);
    nextUtcDay = Date.UTC(
      nextBirthday.getUTCFullYear(),
      nextBirthday.getUTCMonth(),
      nextBirthday.getUTCDate()
    );
  }

  const turnsAge = nextBirthday.getUTCFullYear() - birth.year;

  return {
    nextBirthday,
    daysUntil: Math.round((nextUtcDay - todayUtcDay) / MS_PER_DAY),
    turnsAge: turnsAge >= 0 ? turnsAge : null,
  };
}

export function getBirthdaysOverview(
  birthdays: Birthday[],
  options: GetBirthdaysOverviewOptions = {}
): BirthdaysOverview {
  const daysAhead = options.daysAhead ?? 14;

  const items = birthdays
    .map((birthday): BirthdayOverviewItem | null => {
      const countdown = getNextBirthdayCountdown(birthday.birthDate, options.today ?? new Date());
      if (!countdown) return null;

      return {
        ...birthday,
        ...countdown,
      };
    })
    .filter((item): item is BirthdayOverviewItem => item !== null)
    .sort((a, b) => a.nextBirthday.getTime() - b.nextBirthday.getTime());

  return {
    today: items.filter((item) => item.daysUntil === 0),
    upcoming: items.filter((item) => item.daysUntil > 0 && item.daysUntil <= daysAhead),
  };
}
