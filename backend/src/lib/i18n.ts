import type { Request } from 'express';
import type { Language } from '../generated/prisma/enums.js';

export type Lang = 'en' | 'hi' | 'mr';

const toLang = (value: string | undefined | null): Lang | undefined => {
  const v = value?.toLowerCase().slice(0, 2);
  return v === 'en' || v === 'hi' || v === 'mr' ? v : undefined;
};

export const langFromEnum = (language: Language): Lang => language.toLowerCase() as Lang;

/** Resolves the response language: ?lang= → signed-in user's preference → Accept-Language → English. */
export function requestLang(req: Request): Lang {
  const query = typeof req.query.lang === 'string' ? toLang(req.query.lang) : undefined;
  if (query) return query;
  if (req.user) return langFromEnum(req.user.language);
  const header = req.headers['accept-language'];
  if (header) {
    for (const part of header.split(',')) {
      const lang = toLang(part.trim());
      if (lang) return lang;
    }
  }
  return 'en';
}

/** Picks nameHi / nameMr when present, falling back to the English name. */
export function localizedName<T extends { name: string; nameHi?: string | null; nameMr?: string | null }>(
  entity: T,
  lang: Lang,
): string {
  if (lang === 'hi' && entity.nameHi) return entity.nameHi;
  if (lang === 'mr' && entity.nameMr) return entity.nameMr;
  return entity.name;
}

/**
 * Overlays translated fields from a `translations` JSON column onto an entity.
 * Only keys present in the translation are replaced; everything else stays English.
 */
export function applyTranslations<T extends { translations?: unknown }>(entity: T, lang: Lang): Omit<T, 'translations'> & { language: Lang } {
  const { translations, ...rest } = entity;
  if (lang !== 'en' && translations && typeof translations === 'object') {
    const t = (translations as Record<string, Record<string, unknown> | undefined>)[lang];
    if (t) {
      const merged = { ...rest } as Record<string, unknown>;
      for (const [key, value] of Object.entries(t)) {
        if (value !== undefined && value !== null && value !== '') merged[key] = value;
      }
      return { ...(merged as Omit<T, 'translations'>), language: lang };
    }
  }
  return { ...rest, language: 'en' };
}
