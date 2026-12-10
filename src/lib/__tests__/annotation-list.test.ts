import { describe, expect, it } from 'vitest';
import type { Annotation } from '@/lib/types';
import {
  EMPTY_ANNOTATION_FILTERS,
  filterAnnotations,
  getAnnotationFilterOptions,
  hasActiveAnnotationFilters,
  isMemberRole,
  toAnnotationDateKey,
  toAnnotationHourKey,
} from '@/lib/annotation-list';

function makeAnnotation(overrides: Partial<Annotation> & { id: string }): Annotation {
  const createdAt = new Date('2026-03-15T14:30:00');
  return {
    text: 'Nota de prueba',
    isCouncilAction: false,
    isResolved: false,
    source: 'dashboard',
    createdAt: { toDate: () => createdAt } as unknown as Annotation['createdAt'],
    userId: 'user-1',
    ...overrides,
  };
}

const annotations: Annotation[] = [
  makeAnnotation({ id: 'a1', text: 'Reunión con la familia Pérez', userId: 'user-1' }),
  makeAnnotation({
    id: 'a2',
    text: 'Llamar al obispo',
    userId: 'user-2',
    isCouncilAction: true,
    createdAt: { toDate: () => new Date('2025-12-01T09:05:00') } as unknown as Annotation['createdAt'],
  }),
  makeAnnotation({
    id: 'a3',
    text: 'Visita de orientación',
    userId: 'user-2',
    isResolved: true,
    createdAt: { toDate: () => new Date('2026-03-15T18:00:00') } as unknown as Annotation['createdAt'],
  }),
];

const filters = (overrides: Partial<typeof EMPTY_ANNOTATION_FILTERS> = {}) => ({
  ...EMPTY_ANNOTATION_FILTERS,
  ...overrides,
});

describe('annotation-list helpers', () => {
  it('genera claves de fecha y hora locales', () => {
    const date = new Date(2026, 2, 5, 7, 15);
    expect(toAnnotationDateKey(date)).toBe('2026-03-05');
    expect(toAnnotationHourKey(date)).toBe('07');
  });

  it('busca por texto sin distinguir mayúsculas ni acentos', () => {
    const result = filterAnnotations(annotations, filters({ search: 'reunion perez' }));
    expect(result.map((item) => item.id)).toEqual(['a1']);
  });

  it('busca también por el nombre del usuario', () => {
    const result = filterAnnotations(
      annotations,
      filters({ search: 'juan' }),
      { 'user-2': 'Juan' }
    );
    expect(result.map((item) => item.id)).toEqual(['a2', 'a3']);
  });

  it('filtra por usuario, año, fecha y hora', () => {
    expect(
      filterAnnotations(annotations, filters({ userId: 'user-2' })).map((item) => item.id)
    ).toEqual(['a2', 'a3']);
    expect(
      filterAnnotations(annotations, filters({ year: '2025' })).map((item) => item.id)
    ).toEqual(['a2']);
    expect(
      filterAnnotations(annotations, filters({ date: '2026-03-15' })).map((item) => item.id)
    ).toEqual(['a1', 'a3']);
    expect(
      filterAnnotations(annotations, filters({ hour: '18' })).map((item) => item.id)
    ).toEqual(['a3']);
  });

  it('filtra por marca de consejo', () => {
    expect(
      filterAnnotations(annotations, filters({ council: 'marked' })).map((item) => item.id)
    ).toEqual(['a2']);
    expect(
      filterAnnotations(annotations, filters({ council: 'unmarked' })).map((item) => item.id)
    ).toEqual(['a1', 'a3']);
  });

  it('combina varios filtros', () => {
    const result = filterAnnotations(
      annotations,
      filters({ userId: 'user-2', date: '2026-03-15' })
    );
    expect(result.map((item) => item.id)).toEqual(['a3']);
  });

  it('calcula las opciones disponibles de los filtros', () => {
    expect(getAnnotationFilterOptions(annotations)).toEqual({
      userIds: ['user-1', 'user-2'],
      years: ['2026', '2025'],
      hours: ['09', '14', '18'],
    });
  });

  it('identifica el rol Miembro para ocultarlo del filtro de usuarios', () => {
    expect(isMemberRole('user')).toBe(true);
    expect(isMemberRole('Miembro')).toBe(true);
    expect(isMemberRole('secretary')).toBe(false);
    expect(isMemberRole('president')).toBe(false);
    expect(isMemberRole(undefined)).toBe(false);
  });

  it('detecta si hay algún filtro activo', () => {
    expect(hasActiveAnnotationFilters(filters())).toBe(false);
    expect(hasActiveAnnotationFilters(filters({ search: ' ' }))).toBe(false);
    expect(hasActiveAnnotationFilters(filters({ hour: '14' }))).toBe(true);
  });
});
