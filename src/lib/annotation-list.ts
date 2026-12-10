import type { Annotation } from '@/lib/types';
import { normalizeRole } from '@/lib/roles';

/** Cantidad de anotaciones que se muestran por carga en el listado. */
export const ANNOTATIONS_PAGE_SIZE = 4;

export type AnnotationCouncilFilter = 'all' | 'marked' | 'unmarked';

export interface AnnotationListFilters {
  /** Texto libre: busca en el contenido de la anotación y en el nombre del usuario. */
  search: string;
  /** 'all' o el uid del usuario. */
  userId: string;
  /** 'all' o el año (yyyy). */
  year: string;
  /** '' o fecha exacta (yyyy-MM-dd). */
  date: string;
  /** 'all' o la hora en formato HH (24h). */
  hour: string;
  council: AnnotationCouncilFilter;
}

export const EMPTY_ANNOTATION_FILTERS: AnnotationListFilters = {
  search: '',
  userId: 'all',
  year: 'all',
  date: '',
  hour: 'all',
  council: 'all',
};

export interface AnnotationFilterOptions {
  userIds: string[];
  years: string[];
  hours: string[];
}

const pad = (value: number) => String(value).padStart(2, '0');

/** Fecha local en formato yyyy-MM-dd (independiente del idioma). */
export function toAnnotationDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Hora local en formato HH (24h). */
export function toAnnotationHourKey(date: Date): string {
  return pad(date.getHours());
}

/** Obtiene la fecha de creación soportando Timestamp de Firestore, Date o { seconds }. */
export function getAnnotationCreatedAt(annotation: Annotation): Date | null {
  const value = annotation.createdAt as unknown;
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof (value as { toDate?: unknown }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate();
  }
  if (typeof (value as { seconds?: unknown }).seconds === 'number') {
    return new Date((value as { seconds: number }).seconds * 1000);
  }
  return null;
}

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

/** Opciones disponibles para los filtros, calculadas a partir de las anotaciones cargadas. */
export function getAnnotationFilterOptions(
  annotations: Annotation[]
): AnnotationFilterOptions {
  const userIds = new Set<string>();
  const years = new Set<string>();
  const hours = new Set<string>();

  for (const annotation of annotations) {
    if (annotation.userId) userIds.add(annotation.userId);
    const createdAt = getAnnotationCreatedAt(annotation);
    if (createdAt) {
      years.add(String(createdAt.getFullYear()));
      hours.add(toAnnotationHourKey(createdAt));
    }
  }

  return {
    userIds: Array.from(userIds).sort(),
    years: Array.from(years).sort((a, b) => b.localeCompare(a)),
    hours: Array.from(hours).sort(),
  };
}

/**
 * El filtro por usuario no lista a quienes tienen rol Miembro (`user`).
 * Un rol desconocido (documento sin rol) se mantiene visible.
 */
export function isMemberRole(role?: string | null): boolean {
  return typeof role === 'string' && normalizeRole(role) === 'user';
}

export function hasActiveAnnotationFilters(filters: AnnotationListFilters): boolean {
  return (
    filters.search.trim() !== '' ||
    filters.userId !== 'all' ||
    filters.year !== 'all' ||
    filters.date !== '' ||
    filters.hour !== 'all' ||
    filters.council !== 'all'
  );
}

/** Aplica buscador y filtros opcionales sobre las anotaciones ya cargadas. */
export function filterAnnotations(
  annotations: Annotation[],
  filters: AnnotationListFilters,
  userNames: Record<string, string> = {}
): Annotation[] {
  const searchTerms = normalize(filters.search).split(/\s+/).filter(Boolean);

  return annotations.filter((annotation) => {
    if (searchTerms.length > 0) {
      const haystack = normalize(
        `${annotation.text} ${userNames[annotation.userId] ?? ''}`
      );
      if (!searchTerms.every((term) => haystack.includes(term))) return false;
    }

    if (filters.userId !== 'all' && annotation.userId !== filters.userId) {
      return false;
    }

    const createdAt = getAnnotationCreatedAt(annotation);
    if (filters.year !== 'all') {
      if (!createdAt || String(createdAt.getFullYear()) !== filters.year) return false;
    }
    if (filters.date !== '') {
      if (!createdAt || toAnnotationDateKey(createdAt) !== filters.date) return false;
    }
    if (filters.hour !== 'all') {
      if (!createdAt || toAnnotationHourKey(createdAt) !== filters.hour) return false;
    }

    if (filters.council === 'marked' && !annotation.isCouncilAction) return false;
    if (filters.council === 'unmarked' && annotation.isCouncilAction) return false;

    return true;
  });
}
