import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SyncHistoryDialog } from '@/components/sync-history-dialog';
import { recordSyncHistory } from '@/lib/sync-history';
import { renderWithProviders, screen } from '@/test-support/render';

const barrioOrg = 'test-barrio|test-org';

vi.mock('@/contexts/auth-context', () => ({
  useAuth: () => ({ barrioOrg, user: { uid: 'test-user-1' } }),
}));

describe('SyncHistoryDialog', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('language', 'es');
  });

  it('lists the zone, change type, source and doc for each sync', () => {
    recordSyncHistory(barrioOrg, {
      at: new Date('2026-12-10T16:00:00').getTime(),
      source: 'automatic',
      collection: 'c_miembros',
      changeType: 'create',
      docId: 'doc-123',
    });
    recordSyncHistory(barrioOrg, {
      at: new Date('2026-12-10T17:00:00').getTime(),
      source: 'manual',
    });

    renderWithProviders(
      <SyncHistoryDialog open onOpenChange={() => {}} />
    );

    expect(screen.getByText('Historial de sincronización')).toBeInTheDocument();
    expect(screen.getByText(/Miembros/)).toBeInTheDocument();
    expect(screen.getByText(/se creó un registro nuevo/)).toBeInTheDocument();
    expect(screen.getByText('doc-123')).toBeInTheDocument();
    expect(screen.getByText('Automática')).toBeInTheDocument();
    expect(screen.getByText('Manual')).toBeInTheDocument();
    expect(screen.getByText('Actualización manual de datos')).toBeInTheDocument();
  });

  it('shows an empty state when there is no history', () => {
    renderWithProviders(
      <SyncHistoryDialog open onOpenChange={() => {}} />
    );

    expect(
      screen.getByText('Aún no hay sincronizaciones registradas.')
    ).toBeInTheDocument();
  });

  it('renders nothing while closed', () => {
    recordSyncHistory(barrioOrg, { at: 1_000, source: 'manual' });
    renderWithProviders(
      <SyncHistoryDialog open={false} onOpenChange={() => {}} />
    );

    expect(
      screen.queryByText('Historial de sincronización')
    ).not.toBeInTheDocument();
  });
});
