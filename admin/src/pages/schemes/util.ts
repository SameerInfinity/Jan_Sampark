import { useQueryClient } from '@tanstack/react-query';
import type { Scheme } from '@/lib/types';

/**
 * The API also accepts translated eligibility and document lists, which the
 * shared `Scheme` type leaves out. Keep them so an edit never drops them.
 */
export interface SchemeTranslation {
  title?: string;
  summary?: string;
  description?: string;
  applicationProcess?: string;
  eligibility?: string[];
  documentsRequired?: string[];
}

export type SchemeRecord = Omit<Scheme, 'translations'> & {
  translations: { hi?: SchemeTranslation; mr?: SchemeTranslation } | null;
};

export function useSchemeCache() {
  const qc = useQueryClient();
  return (s: SchemeRecord) => {
    qc.setQueryData(['scheme', s.id], s);
    void qc.invalidateQueries({ queryKey: ['schemes'] });
  };
}

export const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
