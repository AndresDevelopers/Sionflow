import { Timestamp } from 'firebase/firestore';
import {
  isRecentConvertMember,
  membersToRecentConverts,
} from '@/lib/converts-from-members';
import { getMemberLifecycleKind } from '@/lib/member-lifecycle';
import type { Member } from '@/lib/types';

const NOW = new Date('2026-12-10T12:00:00.000Z');
const recentBaptism = Timestamp.fromDate(new Date('2026-06-15T00:00:00.000Z'));
const oldBaptism = Timestamp.fromDate(new Date('2023-01-01T00:00:00.000Z'));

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

describe('isRecentConvertMember', () => {
  it('keeps a deceased member as a recent convert within the 24-month window', () => {
    const m = member({ status: 'deceased', baptismDate: recentBaptism });
    expect(isRecentConvertMember(m, NOW)).toBe(true);
  });

  it('does not extend the window for deceased members', () => {
    const m = member({ status: 'deceased', baptismDate: oldBaptism });
    expect(isRecentConvertMember(m, NOW)).toBe(false);
  });

  it('ignores legacy fallecido status spelling the same way', () => {
    const m = member({
      status: 'fallecido' as unknown as Member['status'],
      baptismDate: recentBaptism,
    });
    expect(isRecentConvertMember(m, NOW)).toBe(true);
  });

  it('still requires a recent baptismDate for living members', () => {
    expect(isRecentConvertMember(member({ baptismDate: recentBaptism }), NOW)).toBe(true);
    expect(isRecentConvertMember(member({ baptismDate: oldBaptism }), NOW)).toBe(false);
    expect(isRecentConvertMember(member({}), NOW)).toBe(false);
    expect(isRecentConvertMember(null, NOW)).toBe(false);
  });
});

describe('membersToRecentConverts', () => {
  it('includes deceased recent converts and excludes those outside the window', () => {
    const converts = membersToRecentConverts(
      [
        member({ id: 'alive-recent', baptismDate: recentBaptism }),
        member({ id: 'deceased-recent', status: 'deceased', baptismDate: recentBaptism }),
        member({ id: 'deceased-old', status: 'deceased', baptismDate: oldBaptism }),
      ],
      NOW
    );
    expect(converts).toHaveLength(2);
    expect(converts.map((c) => c.memberId).sort()).toEqual([
      'alive-recent',
      'deceased-recent',
    ]);
  });
});

describe('getMemberLifecycleKind', () => {
  it('keeps the recent_convert badge for a deceased new convert', () => {
    const m = member({
      status: 'deceased',
      baptismDate: recentBaptism,
      ordinances: ['baptism'],
    });
    expect(getMemberLifecycleKind(m, NOW)).toBe('recent_convert');
  });
});
