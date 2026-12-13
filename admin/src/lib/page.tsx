import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

/** Breadcrumb trail shown in the top bar. The last crumb is the page title. */
export interface Crumb {
  label: string;
  to?: string;
  /** Render in mono, for docket numbers. */
  mono?: boolean;
}

interface PageContextValue {
  crumbs: Crumb[];
  setCrumbs: (c: Crumb[]) => void;
}

const PageContext = createContext<PageContextValue | null>(null);

export function PageProvider({ children }: { children: ReactNode }) {
  const [crumbs, setCrumbs] = useState<Crumb[]>([]);
  return <PageContext.Provider value={{ crumbs, setCrumbs }}>{children}</PageContext.Provider>;
}

export function useCrumbs() {
  return useContext(PageContext)?.crumbs ?? [];
}

/** Sets the top-bar breadcrumbs and the document title for the current page. */
export function usePage(...crumbs: Crumb[]) {
  const ctx = useContext(PageContext);
  const key = JSON.stringify(crumbs);
  useEffect(() => {
    const list = JSON.parse(key) as Crumb[];
    ctx?.setCrumbs(list);
    const last = list[list.length - 1];
    document.title = last ? `${last.label} · Jan Sampark` : 'Jan Sampark';
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
