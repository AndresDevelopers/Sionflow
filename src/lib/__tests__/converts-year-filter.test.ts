import { Timestamp } from 'firebase/firestore';
import {
  filterConvertsByBaptismYear,
  getConvertBaptismYear,
  getConvertBaptismYears,
} from '@/lib/converts-from-members';
import { membersToRecentConverts } from '@/lib/converts-from-members';
import type { Convert, Member } from '@/lib/types';

const NOW = new Date('2026-12-10T12:00:00.000Z');

function convertAt(iso: string, id: string): Convert {
  return {
    id,
    name: `Convert ${id}`,
    baptismDate: Timestamp.fromDate(new Date(iso)),
  } as Convert;
}

function member(partial: Partial<Member>): Member {
  return {
    id: 'm1',
    firstName: 'Ana',
    lastName: 'Lopez',
    status: 'active',
    createdAt: Timestamp.fromDate(NOW),
    updatedAt: Timestamp.fromDate(NOW),
    createdBy: 'test',
    ...partial,
  } as Member;
}

const converts: Convert[] = [
  convertAt('2026-06-15T12:00:00.000Z', 'this-year'),
  convertAt('2026-01-20T12:00:00.000Z', 'this-year-early'),
  convertAt('2025-03-10T12:00:00.000Z', 'last-year'),
  convertAt('2024-12-20T12:00:00.000Z', 'two-years-ago'),
];

describe('getConvertBaptismYear', () => {
  it('returns the baptism year', () => {
    expect(getConvertBaptismYear(converts[0])).toBe(2026);
    expect(getConvertBaptismYear(converts[2])).toBe(2025);
  });

  it('returns null without a baptism date', () => {
    expect(getConvertBaptismYear(null)).toBeNull();
    expect(getConvertBaptismYear(undefined)).toBeNull();
    expect(
      getConvertBaptismYear({ baptismDate: undefined } as unknown as Convert)
    ).toBeNull();
  });
});

describe('getConvertBaptismYears', () => {
  it('lists unique years newest first', () => {
    expect(getConvertBaptismYears(converts)).toEqual([2026, 2025, 2024]);
  });

  it('returns an empty list when there are no converts', () => {
    expect(getConvertBaptismYears([])).toEqual([]);
  });
});

describe('filterConvertsByBaptismYear', () => {
  it('keeps every recent convert with "all"', () => {
    expect(filterConvertsByBaptismYear(converts, 'all')).toHaveLength(4);
  });

  it('keeps only this year\'s converts for the current year', () => {
    const visible = filterConvertsByBaptismYear(converts, NOW.getFullYear());
    expect(visible.map((c) => c.id)).toEqual(['this-year', 'this-year-early']);
  });

  it('keeps only the selected previous year', () => {
    const visible = filterConvertsByBaptismYear(converts, 2025);
    expect(visible.map((c) => c.id)).toEqual(['last-year']);
  });

  it('returns empty when nobody was baptized that year', () => {
    expect(filterConvertsByBaptismYear(converts, 2023)).toEqual([]);
  });

  it('includes a deceased member baptized this year', () => {
    const recent = membersToRecentConverts(
      [
        member({
          id: 'deceased-this-year',
          status: 'deceased',
          baptismDate: Timestamp.fromDate(new Date('2026-05-01T12:00:00.000Z')),
        }),
        member({
          id: 'alive-last-year',
          baptismDate: Timestamp.fromDate(new Date('2025-05-01T12:00:00.000Z')),
        }),
      ],
      NOW
    );
    const visibleThisYear = filterConvertsByBaptismYear(recent, 2026);
    expect(visibleThisYear.map((c) => c.memberId)).toEqual(['deceased-this-year']);
  });
});
