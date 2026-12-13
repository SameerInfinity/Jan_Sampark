import { useState } from 'react';
import { ImageIcon, Pin } from 'lucide-react';
import { ANNOUNCEMENT_TYPE } from '@/lib/status';
import { fmtDate } from '@/lib/format';
import type { AnnouncementType, Translations } from '@/lib/types';
import { Segmented, cx } from '@/components/ui';
import { LANG_LABEL, inLanguage, languagesOf, type Lang } from './util';

export interface PreviewData {
  type: AnnouncementType;
  title: string;
  body: string;
  translations: Translations<'title' | 'body'> | null;
  imageUrl: string | null;
  isPinned: boolean;
  audience: string;
  publishedAt?: string | null;
}

/**
 * The announcement as a citizen reads it in the app feed, with a switch for
 * each language it has been written in.
 */
export function AnnouncementPreview({ data, draft, className }: { data: PreviewData; draft?: boolean; className?: string }) {
  const langs = languagesOf(data.translations);
  const [picked, setLang] = useState<Lang>('en');
  const lang = langs.includes(picked) ? picked : 'en';
  const t = inLanguage({ title: data.title, body: data.body }, data.translations, lang);

  return (
    <div className={cx('flex flex-col gap-3', className)}>
      {langs.length > 1 && (
        <div className="self-start">
          <Segmented label="Language" value={lang} onChange={setLang} options={langs.map((l) => ({ value: l, label: LANG_LABEL[l] }))} />
        </div>
      )}
      <article lang={lang} className="overflow-hidden rounded-lg border border-line bg-card shadow-xs">
        {data.imageUrl ? (
          <img src={data.imageUrl} alt="" className="aspect-[16/9] w-full bg-raised object-cover" />
        ) : (
          draft && (
            <div className="flex aspect-[16/6] w-full items-center justify-center gap-2 border-b border-dashed border-line bg-page text-sm text-ink-4">
              <ImageIcon aria-hidden />
              No image
            </div>
          )
        )}
        <div className="flex flex-col gap-2 px-4 pt-3.5 pb-4">
          <p className="flex items-center gap-2 text-xs text-ink-3">
            <span>{ANNOUNCEMENT_TYPE[data.type]}</span>
            {data.isPinned && (
              <span className="inline-flex items-center gap-1 text-accent">
                <Pin size={12} aria-hidden />
                Pinned
              </span>
            )}
          </p>
          <h3 className={cx('text-lg leading-6 font-medium text-pretty', t.title ? 'text-ink' : 'text-ink-4')}>{t.title || 'Title'}</h3>
          <p className={cx('text-base leading-6 whitespace-pre-line', t.body ? 'text-ink-2' : 'text-ink-4')}>
            {t.body || 'The message citizens will read.'}
          </p>
          <p className="mt-1 text-xs text-ink-3 tabular-nums">
            {data.publishedAt ? fmtDate(data.publishedAt) : 'Not published'} · {data.audience}
          </p>
        </div>
      </article>
    </div>
  );
}
