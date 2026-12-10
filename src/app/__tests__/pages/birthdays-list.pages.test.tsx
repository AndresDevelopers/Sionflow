import '@/test-support/page-mocks';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, renderWithProviders, screen, waitFor } from '@/test-support/render';
import { fetchBirthdays } from '@/lib/birthdays-data';
import { getEcuadorDateParts } from '@/lib/date-utils';
import type { Birthday } from '@/lib/types';

import BirthdaysPage from '@/app/(main)/birthdays/page';

function buildBirthdays(count: number): Birthday[] {
  const now = new Date();
  return Array.from({ length: count }, (_, index) => ({
    id: `birthday-${index + 1}`,
    name: `Cumpleañero ${index + 1}`,
    // One day apart so the order is stable regardless of the current date.
    birthDate: {
      toDate: () => new Date(now.getFullYear() - 30, now.getMonth(), now.getDate() + index + 1),
    },
    isMember: true,
    memberId: `member-${index + 1}`,
    memberStatus: index === 0 ? 'inactive' : 'active',
  })) as unknown as Birthday[];
}

describe('birthdays page list', () => {
  beforeEach(() => {
    localStorage.setItem('language', 'es');
    vi.mocked(fetchBirthdays).mockResolvedValue(buildBirthdays(10));
  });

  it('shows member status and loads birthdays 8 at a time', async () => {
    renderWithProviders(<BirthdaysPage />);

    await waitFor(() => {
      expect(screen.queryAllByText('Cumpleañero 1').length).toBeGreaterThan(0);
    });

    expect(screen.queryAllByText('Cumpleañero 8').length).toBeGreaterThan(0);
    expect(screen.queryAllByText('Cumpleañero 9').length).toBe(0);
    expect(screen.getAllByText('Inactivo').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: 'Cargar más' }));

    expect(screen.queryAllByText('Cumpleañero 9').length).toBeGreaterThan(0);
    expect(screen.queryAllByText('Cumpleañero 10').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Cargar más' })).toBeNull();
  });

  it('highlights the birthday celebrated today', async () => {
    const today = getEcuadorDateParts(new Date());
    if (!today) throw new Error('Could not resolve today in Ecuador');

    vi.mocked(fetchBirthdays).mockResolvedValue([
      {
        id: 'birthday-today',
        name: 'Cumpleañero Hoy',
        // Noon UTC keeps the same civil day in Ecuador regardless of the host timezone.
        birthDate: {
          toDate: () => new Date(Date.UTC(today.year - 30, today.month - 1, today.day, 12)),
        },
        isMember: true,
        memberId: 'member-today',
        memberStatus: 'active',
      } as unknown as Birthday,
    ]);

    renderWithProviders(<BirthdaysPage />);

    await waitFor(() => {
      expect(screen.getAllByLabelText('¡Feliz cumpleaños!').length).toBeGreaterThan(0);
    });
  });
});
