import '@/test-support/page-mocks';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, waitFor } from '@/test-support/render';
import { MemberForm } from '@/components/members/member-form';
import { updateMember } from '@/lib/members-data';
import type { Member } from '@/lib/types';

// Radix Select relies on pointer-capture APIs that jsdom does not implement.
beforeEach(() => {
  if (!HTMLElement.prototype.hasPointerCapture) {
    Object.defineProperty(HTMLElement.prototype, 'hasPointerCapture', {
      value: () => false,
      configurable: true,
    });
  }
  if (!HTMLElement.prototype.setPointerCapture) {
    Object.defineProperty(HTMLElement.prototype, 'setPointerCapture', {
      value: () => {},
      configurable: true,
    });
  }
  if (!HTMLElement.prototype.releasePointerCapture) {
    Object.defineProperty(HTMLElement.prototype, 'releasePointerCapture', {
      value: () => {},
      configurable: true,
    });
  }
  if (!HTMLElement.prototype.scrollIntoView) {
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      value: () => {},
      configurable: true,
    });
  }
  vi.mocked(updateMember).mockClear();
});

const deceasedMember = {
  id: 'member-deceased-1',
  firstName: 'Ana',
  lastName: 'Lopez',
  status: 'deceased',
  ordinances: [],
  templeOrdinances: ['baptism', 'initiatory', 'endowment'],
  ministeringTeachers: [],
} as unknown as Member;

describe('MemberForm status change', () => {
  it('updates a deceased member that has temple ordinances', async () => {
    const user = userEvent.setup();
    renderWithProviders(<MemberForm member={deceasedMember} onClose={vi.fn()} />);

    const submit = await screen.findByRole('button', { name: /actualizar miembro|update member/i });
    await user.click(submit);

    await waitFor(
      () => expect(updateMember).toHaveBeenCalledTimes(1),
      { timeout: 5000 }
    );

    const [, saved] = vi.mocked(updateMember).mock.calls[0];
    // Obra vicaria intacta y sin mezclarse con ordenanzas del miembro vivo
    expect(saved.templeOrdinances).toEqual(['baptism', 'initiatory', 'endowment']);
    expect(saved.ordinances).toEqual([]);
  }, 20000);

  it('can change a deceased member back to active', async () => {
    const user = userEvent.setup();
    renderWithProviders(<MemberForm member={deceasedMember} onClose={vi.fn()} />);

    const statusSelect = await screen.findByRole('combobox', { name: /estado|status/i });
    await user.click(statusSelect);
    const activeOption = await screen.findByRole('option', { name: /^activo$|^active$/i });
    await user.click(activeOption);

    const submit = await screen.findByRole('button', { name: /actualizar miembro|update member/i });
    await user.click(submit);

    await waitFor(
      () => expect(updateMember).toHaveBeenCalledTimes(1),
      { timeout: 5000 }
    );

    const [, saved] = vi.mocked(updateMember).mock.calls[0];
    expect(saved.status).toBe('active');
    expect(saved.ordinances ?? []).not.toContain('initiatory');
  }, 20000);
});
