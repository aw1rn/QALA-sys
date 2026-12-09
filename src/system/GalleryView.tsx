import { useEffect, useState } from 'react';
import { Images } from 'lucide-react';
import { ApiError, fetchGallery } from './api';
import type { GalleryItem } from './api';
import { REQUEST_CATEGORY_LABELS } from './i18n';
import { useSys } from './context';
import { Badge, card, statusTone, useToast } from './ui';

export function GalleryView() {
  const { lang, districtName } = useSys();
  const toast = useToast();
  const tr = (kk: string, ru: string) => (lang === 'ru' ? ru : kk);
  const [items, setItems] = useState<GalleryItem[]>([]);

  useEffect(() => {
    fetchGallery().then((d) => setItems(d.items)).catch((e: ApiError) => toast('error', e.message));
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <h3 className="flex items-center gap-2 text-lg font-bold text-slate-800 dark:text-slate-100">
        <Images className="h-5 w-5 text-teal-600" /> {tr('«Дейін / кейін» галереясы', 'Галерея «До / После»')}
      </h3>
      {items.length === 0 && <div className={card}>{tr('Әзірге фотолы шешілген өтініш жоқ.', 'Пока нет решённых обращений с фото.')}</div>}
      <div className="grid gap-4 md:grid-cols-2">
        {items.map((it) => (
          <article key={it.id} className={card}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                {REQUEST_CATEGORY_LABELS[it.category]?.[lang] || it.category} · {districtName(it.district)}
              </span>
              <Badge tone={statusTone(it.status)}>{it.reg_no}</Badge>
            </div>
            <p className="mb-2 line-clamp-2 text-sm text-slate-600 dark:text-slate-300">{it.address}</p>
            <div className="grid grid-cols-2 gap-2">
              <figure>
                <img src={it.photo_before || undefined} alt="before" className="h-40 w-full rounded-xl object-cover" />
                <figcaption className="mt-1 text-center text-xs font-semibold text-rose-600">{tr('Дейін', 'До')}</figcaption>
              </figure>
              <figure>
                <img src={it.photo_after || undefined} alt="after" className="h-40 w-full rounded-xl object-cover" />
                <figcaption className="mt-1 text-center text-xs font-semibold text-emerald-600">{tr('Кейін', 'После')}</figcaption>
              </figure>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
