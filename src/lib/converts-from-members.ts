/**
 * Conversos recientes: fuente de verdad = c_miembros.baptismDate (últimos 24 meses).
 * Ya no se usan registros manuales en c_conversos.
 */

import { Timestamp } from 'firebase/firestore';
import type { Convert, Member } from '@/lib/types';
import { safeGetDate } from '@/lib/date-utils';

export const RECENT_CONVERT_MONTHS = 24;

export function memberToConvertId(memberId: string): string {
  return `member_${memberId}`;
}

export function parseMemberIdFromConvertId(convertId: string): string | null {
  if (convertId.startsWith('member_')) {
    return convertId.slice('member_'.length) || null;
  }
  return null;
}

/**
 * Fecha de bautismo del miembro como Date, o null.
 * Soporta Timestamp, Date, ISO string y objetos {seconds}/{_seconds}
 * (p. ej. tras JSON.parse del caché local de miembros).
 */
export function getMemberBaptismDate(member: Pick<Member, 'baptismDate'> | null | undefined): Date | null {
  if (!member?.baptismDate) return null;
  return safeGetDate(member.baptismDate);
}

export function getRecentConvertCutoff(now = new Date()): Date {
  const cutoff = new Date(now);
  cutoff.setMonth(cutoff.getMonth() - RECENT_CONVERT_MONTHS);
  return cutoff;
}

/**
 * ¿El miembro es converso reciente por su fecha de bautismo?
 * (baptismDate dentro de los últimos 24 meses, sin importar el estado:
 * un converso fallecido sigue siendo converso reciente durante toda su
 * ventana y solo se indica como fallecido. Quien necesite solo vivos
 * filtra el estado antes de llamar.)
 */
export function isRecentConvertMember(
  member: Pick<Member, 'baptismDate' | 'status'> | null | undefined,
  now = new Date()
): boolean {
  if (!member) return false;
  const baptismDate = getMemberBaptismDate(member);
  if (!baptismDate) return false;
  return baptismDate > getRecentConvertCutoff(now);
}

/** URL de foto de perfil usable (string no vacío). */
export function getMemberPhotoURL(
  source: { photoURL?: string | null } | null | undefined
): string | undefined {
  const url = source?.photoURL;
  if (typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/** Convierte un miembro con bautismo reciente al shape Convert usado en UI. */
export function memberToConvert(member: Member): Convert {
  return {
    id: memberToConvertId(member.id),
    name: `${member.firstName || ''} ${member.lastName || ''}`.trim(),
    baptismDate: member.baptismDate!,
    photoURL: getMemberPhotoURL(member),
    councilCompleted: (member as Member & { councilCompleted?: boolean }).councilCompleted || false,
    councilCompletedAt: (member as Member & { councilCompletedAt?: Timestamp | null }).councilCompletedAt || null,
    observation: 'Bautizado como miembro',
    missionaryReference: 'Registro de miembros',
    memberId: member.id,
  };
}

/** Filtra y ordena miembros → conversos recientes (más reciente primero). */
export function membersToRecentConverts(members: Member[], now = new Date()): Convert[] {
  return members
    .filter((m) => isRecentConvertMember(m, now))
    .map(memberToConvert)
    .sort(
      (a, b) =>
        b.baptismDate.toDate().getTime() - a.baptismDate.toDate().getTime()
    );
}

/** Año de bautismo del converso (hora local, igual que la fecha mostrada), o null. */
export function getConvertBaptismYear(
  convert: Pick<Convert, 'baptismDate'> | null | undefined
): number | null {
  if (!convert?.baptismDate) return null;
  const date = safeGetDate(convert.baptismDate);
  return date ? date.getFullYear() : null;
}

/** Años de bautismo presentes en la lista, únicos y de más reciente a más antiguo. */
export function getConvertBaptismYears(
  converts: Pick<Convert, 'baptismDate'>[]
): number[] {
  const years = converts
    .map((c) => getConvertBaptismYear(c))
    .filter((y): y is number => y !== null);
  return [...new Set(years)].sort((a, b) => b - a);
}

export type ConvertYearFilter = 'all' | number;

/**
 * Filtra conversos por año de bautismo. 'all' devuelve la lista completa
 * (ventana de 24 meses). El estado del miembro no influye: un converso
 * fallecido bautizado este año sigue apareciendo en el filtro de este año.
 */
export function filterConvertsByBaptismYear<T extends Pick<Convert, 'baptismDate'>>(
  converts: T[],
  yearFilter: ConvertYearFilter
): T[] {
  if (yearFilter === 'all') return converts;
  return converts.filter((c) => getConvertBaptismYear(c) === yearFilter);
}
