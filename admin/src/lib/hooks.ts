import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { keepPreviousData, useQuery, type QueryKey } from '@tanstack/react-query';
import { api, type Query } from './api';
import type { Meta, OfficeSettings } from './types';

/** Categories, departments, localities, staff and workflows in one cached call. */
export function useMeta() {
  return useQuery({
    queryKey: ['meta'],
    queryFn: () => api.get<Meta>('/admin/masters/meta'),
    staleTime: 10 * 60_000,
  });
}

export function useOffice() {
  return useQuery({
    queryKey: ['settings', 'office'],
    queryFn: () => api.get<OfficeSettings>('/admin/settings/office'),
    staleTime: 10 * 60_000,
  });
}

/** A list query that keeps the previous page on screen while the next one loads. */
export function useList<T>(key: QueryKey, path: string, query: Query, enabled = true) {
  return useQuery({
    queryKey: [...key, query],
    queryFn: ({ signal }) => api.get<T>(path, query, signal),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/**
 * Filter state kept in the URL so lists can be shared and survive reloads.
 * Setting any key other than `page` resets the page to 1.
 */
export function useUrlFilters<K extends string>(defaults: Record<K, string>) {
  const [params, setParams] = useSearchParams();
  const values = useMemo(() => {
    const out = {} as Record<K, string>;
    for (const key of Object.keys(defaults) as K[]) out[key] = params.get(key) ?? defaults[key];
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const set = useCallback(
    (patch: Partial<Record<K, string>>) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [k, v] of Object.entries(patch) as [K, string | undefined][]) {
            if (v === undefined || v === '' || v === defaults[k]) next.delete(k);
            else next.set(k, v);
          }
          if (!('page' in patch)) next.delete('page');
          return next;
        },
        { replace: true },
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setParams],
  );

  const reset = useCallback(() => setParams(new URLSearchParams(), { replace: true }), [setParams]);
  const active = (Object.keys(defaults) as K[]).filter((k) => k !== ('page' as K) && values[k] !== defaults[k]).length;

  return { values, set, reset, active };
}

/** Field errors from the API, plus a setter for client-side checks. */
export function useFieldErrors() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const clear = useCallback((field?: string) => {
    setErrors((prev) => {
      if (!field) return {};
      if (!(field in prev)) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }, []);
  return { errors, setErrors, clear };
}
