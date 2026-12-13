import { useQueryClient } from '@tanstack/react-query';
import { AUDIENCE } from '@/lib/status';
import type { Announcement, Audience, Translations } from '@/lib/types';

export type Lang = 'en' | 'hi' | 'mr';
export const LANG_LABEL: Record<Lang, string> = { en: 'English', hi: 'हिन्दी', mr: 'मराठी' };

/** Languages that have at least one translated field, English first. */
export function languagesOf(t: Translations<string> | null | undefined): Lang[] {
  const has = (l: 'hi' | 'mr') => Object.values(t?.[l] ?? {}).some((v) => typeof v === 'string' && v.trim() !== '');
  return ['en', ...(['hi', 'mr'] as const).filter(has)];
}

/** Overlays translated fields the way the app does: blank fields fall back to English. */
export function inLanguage<T extends Record<string, unknown>>(base: T, t: Translations<string> | null | undefined, lang: Lang): T {
  if (lang === 'en' || !t?.[lang]) return base;
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(t[lang] ?? {})) if (typeof v === 'string' ? v.trim() !== '' : v != null) out[k] = v;
  return out as T;
}

export const isExpired = (expiresAt: string | null) => !!expiresAt && new Date(expiresAt).getTime() < Date.now();

/** The audience as it reads mid-sentence: "Published to everyone", "Published to Ambegaon". */
export const audienceShort = (audience: Audience, locality?: { name: string } | null) =>
  audience === 'LOCALITY' ? (locality?.name ?? 'the chosen village or ward') : { ALL: 'everyone', CITIZENS: 'citizens', STUDENTS: 'students' }[audience];

export const audienceLabel = (audience: Audience, locality?: { name: string } | null) =>
  audience === 'LOCALITY' ? (locality?.name ?? AUDIENCE.LOCALITY) : AUDIENCE[audience];

/** Who sees a published announcement, in a sentence. Mirrors the API's audience filter. */
export function audiencePhrase(audience: Audience, localityName?: string | null) {
  switch (audience) {
    case 'ALL':
      return 'everyone who opens the app';
    case 'CITIZENS':
      return 'citizens and students signed in to the app';
    case 'STUDENTS':
      return 'students signed in to the app';
    case 'LOCALITY':
      return `people registered in ${localityName ?? 'the chosen village or ward'}`;
  }
}

/** Writes a fresh announcement into the cache and refreshes the register. */
export function useAnnouncementCache() {
  const qc = useQueryClient();
  return (a: Announcement) => {
    qc.setQueryData(['announcement', a.id], a);
    void qc.invalidateQueries({ queryKey: ['announcements'] });
  };
}
