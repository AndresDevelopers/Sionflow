import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  parseSyncHistory,
  readSyncHistory,
  recordSyncHistory,
} from '@/lib/sync-history';

const barrioOrg = 'test-barrio|test-org';

describe('sync-history', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('records entries newest-first and persists them', () => {
    recordSyncHistory(barrioOrg, { at: 1_000, source: 'manual' });
    recordSyncHistory(barrioOrg, { at: 60_000, source: 'automatic' });

    const entries = readSyncHistory(barrioOrg);
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({ at: 60_000, source: 'automatic' });
    expect(entries[1]).toMatchObject({ at: 1_000, source: 'manual' });
  });

  it('coalesces a signal and the refresh it triggers within 2s', () => {
    recordSyncHistory(barrioOrg, {
      at: 10_000,
      source: 'automatic',
      collection: 'c_miembros',
      changeType: 'create',
      docId: 'doc-1',
    });
    recordSyncHistory(barrioOrg, { at: 11_000, source: 'automatic' });

    const entries = readSyncHistory(barrioOrg);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      at: 11_000,
      collection: 'c_miembros',
      changeType: 'create',
      docId: 'doc-1',
    });
  });

  it('keeps manual source when merging a CF echo', () => {
    recordSyncHistory(barrioOrg, { at: 20_000, source: 'manual' });
    recordSyncHistory(barrioOrg, {
      at: 21_000,
      source: 'automatic',
      collection: 'c_conversos',
    });

    const entries = readSyncHistory(barrioOrg);
    expect(entries).toHaveLength(1);
    expect(entries[0].source).toBe('manual');
    expect(entries[0].collection).toBe('c_conversos');
  });

  it('caps history at 40 entries', () => {
    for (let i = 0; i < 45; i += 1) {
      recordSyncHistory(barrioOrg, { at: 100_000 + i * 3_000, source: 'manual' });
    }
    expect(readSyncHistory(barrioOrg)).toHaveLength(40);
  });

  it('ignores records without a barrioOrg', () => {
    recordSyncHistory(undefined, { at: 1_000, source: 'manual' });
    recordSyncHistory('', { at: 1_000, source: 'manual' });
    expect(readSyncHistory(undefined)).toEqual([]);
  });

  it('drops malformed entries when parsing stored data', () => {
    const raw = JSON.stringify([
      { id: 'ok', at: 5_000, source: 'manual' },
      { id: 'bad-source', at: 6_000, source: 'nope' },
      { id: 'bad-at', at: '6000', source: 'manual' },
      'not-an-object',
    ]);
    expect(parseSyncHistory(raw)).toHaveLength(1);
    expect(parseSyncHistory(raw)[0]?.id).toBe('ok');
    expect(parseSyncHistory('not json')).toEqual([]);
    expect(parseSyncHistory(null)).toEqual([]);
  });
});
