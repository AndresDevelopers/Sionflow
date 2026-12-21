/**
 * Historial de sincronizaciones del header (fecha/hora · zona · qué llegó).
 * Se guarda por barrioOrg en localStorage y se expone vía suscripción para
 * que el diálogo del header se actualice sin recargar la página.
 */
import { getAppStoragePrefix } from '@/lib/app-config';

/** Cómo se disparó la sincronización registrada */
export type SyncHistorySource = 'manual' | 'automatic';

export type SyncHistoryEntry = {
  id: string;
  /** Momento de la sincronización (ms epoch) */
  at: number;
  source: SyncHistorySource;
  /** Colección/zona que originó el cambio (p. ej. c_miembros) */
  collection?: string;
  changeType?: string;
  docId?: string;
};

/** Cuántas entradas se conservan por barrio */
export const SYNC_HISTORY_LIMIT = 40;

type Listener = () => void;

let cachedEntries: SyncHistoryEntry[] = [];
let cachedRaw: string | null = null;
let cachedScope: string | null = null;
const listeners = new Set<Listener>();

/**
 * Referencia estable para ámbitos sin historial (SSR o barrioOrg todavía vacío).
 * useSyncExternalStore exige que getSnapshot devuelva la misma referencia cuando
 * no hay cambios: devolver un `[]` nuevo cada llamada provoca un bucle infinito
 * de renders (React error #185) durante el arranque de sesión.
 */
const EMPTY_ENTRIES: SyncHistoryEntry[] = [];

function historyStorageKey(barrioOrg: string) {
  const prefix =
    typeof window !== 'undefined' ? getAppStoragePrefix() : 'sionflow';
  return `${prefix}_sync_history_${barrioOrg}`;
}

function isEntry(value: unknown): value is SyncHistoryEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.id === 'string' &&
    typeof entry.at === 'number' &&
    Number.isFinite(entry.at) &&
    entry.at > 0 &&
    (entry.source === 'manual' || entry.source === 'automatic') &&
    (entry.collection === undefined || typeof entry.collection === 'string') &&
    (entry.changeType === undefined || typeof entry.changeType === 'string') &&
    (entry.docId === undefined || typeof entry.docId === 'string')
  );
}

/** Entradas válidas y ordenadas (más reciente primero). */
export function parseSyncHistory(raw: string | null): SyncHistoryEntry[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isEntry)
      .sort((a, b) => b.at - a.at)
      .slice(0, SYNC_HISTORY_LIMIT);
  } catch {
    return [];
  }
}

function emit(entries: SyncHistoryEntry[]) {
  cachedEntries = entries;
  listeners.forEach((listener) => listener());
}

/** Últimas entradas del barrio, leídas de localStorage (con cache en memoria). */
export function readSyncHistory(
  barrioOrg: string | null | undefined
): SyncHistoryEntry[] {
  if (!barrioOrg || typeof window === 'undefined') return EMPTY_ENTRIES;
  try {
    const raw = localStorage.getItem(historyStorageKey(barrioOrg));
    if (raw === cachedRaw && barrioOrg === cachedScope) return cachedEntries;
    cachedRaw = raw;
    cachedScope = barrioOrg;
    cachedEntries = parseSyncHistory(raw);
    return cachedEntries;
  } catch {
    return EMPTY_ENTRIES;
  }
}

/**
 * Agrega una sincronización al historial. Una sincronización dentro de
 * `COALESCE_MS` de la anterior se fusiona (la señal y el refresco que dispara
 * describen el mismo evento; el de zona no debe perderse).
 */
const COALESCE_MS = 2_000;

export function recordSyncHistory(
  barrioOrg: string | null | undefined,
  entry: Omit<SyncHistoryEntry, 'id'>
): void {
  if (!barrioOrg || typeof window === 'undefined') return;
  try {
    const previous = readSyncHistory(barrioOrg);
    const newest = previous[0];
    let next: SyncHistoryEntry[];

    if (newest && Math.abs(newest.at - entry.at) <= COALESCE_MS) {
      const merged: SyncHistoryEntry = {
        ...newest,
        at: Math.max(newest.at, entry.at),
        // Conserva la zona conocida: la senal de CF llega antes que el refresco.
        collection: entry.collection ?? newest.collection,
        changeType: entry.changeType ?? newest.changeType,
        docId: entry.docId ?? newest.docId,
        // Un refresco manual no debe perderse por la senal automatica.
        source:
          newest.source === 'manual' || entry.source === 'manual'
            ? 'manual'
            : entry.source,
      };
      next = [merged, ...previous.slice(1)];
    } else {
      next = [
        { ...entry, id: `${entry.at}-${Math.random().toString(36).slice(2, 8)}` },
        ...previous,
      ].slice(0, SYNC_HISTORY_LIMIT);
    }

    const raw = JSON.stringify(next);
    localStorage.setItem(historyStorageKey(barrioOrg), raw);
    cachedRaw = raw;
    cachedScope = barrioOrg;
    emit(next);
  } catch {
    // quota / private mode
  }
}

/** Suscribe al historial del barrio; devuelve la función para desuscribirse. */
export function subscribeSyncHistory(
  barrioOrg: string | null | undefined,
  listener: Listener
): () => void {
  if (!barrioOrg) return () => {};
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
