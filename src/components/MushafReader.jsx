import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, BookOpen, AlertCircle, Loader2 } from 'lucide-react';

const pageCache = new Map();

async function fetchMushafPage(pageNumber) {
  const key = Number(pageNumber);
  if (pageCache.has(key)) return pageCache.get(key);

  const res = await fetch(`https://api.alquran.cloud/v1/page/${key}/quran-uthmani`);
  if (!res.ok) throw new Error('Failed to load Mushaf page.');
  const json = await res.json();
  const ayahs = Array.isArray(json?.data?.ayahs) ? json.data.ayahs : [];

  // Group ayahs by surah for nicer rendering
  const groups = [];
  for (const ayah of ayahs) {
    const surahNum = ayah?.surah?.number;
    const surahName = ayah?.surah?.name || '';
    const surahEnglish = ayah?.surah?.englishName || '';
    const last = groups[groups.length - 1];
    if (!last || last.surahNum !== surahNum) {
      groups.push({
        surahNum,
        surahName,
        surahEnglish,
        ayahs: [{ numberInSurah: ayah.numberInSurah, text: ayah.text || '' }],
      });
    } else {
      last.ayahs.push({ numberInSurah: ayah.numberInSurah, text: ayah.text || '' });
    }
  }

  const payload = { page: key, groups, ayahsCount: ayahs.length };
  pageCache.set(key, payload);
  return payload;
}

function toArabicIndic(num) {
  const map = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(num).split('').map(ch => map[Number(ch)] ?? ch).join('');
}

export default function MushafReader({ pages = [], language = 'en' }) {
  const safePages = useMemo(() => {
    const cleaned = (Array.isArray(pages) ? pages : [])
      .map(n => Number(n))
      .filter(n => Number.isFinite(n) && n >= 1 && n <= 604);
    return cleaned.length ? [...new Set(cleaned)].sort((a, b) => a - b) : [];
  }, [pages]);

  const [index, setIndex] = useState(0);
  const [pageData, setPageData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setIndex(0);
  }, [safePages.join(',')]);

  const currentPage = safePages[index] || safePages[0];

  useEffect(() => {
    let cancelled = false;
    if (!currentPage) return;
    setLoading(true);
    setError('');
    fetchMushafPage(currentPage)
      .then((data) => { if (!cancelled) setPageData(data); })
      .catch((err) => { if (!cancelled) setError(err.message || 'Failed to load page.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [currentPage]);

  // Prefetch neighbors
  useEffect(() => {
    const next = safePages[index + 1];
    const prev = safePages[index - 1];
    if (next) fetchMushafPage(next).catch(() => {});
    if (prev) fetchMushafPage(prev).catch(() => {});
  }, [index, safePages]);

  if (!safePages.length) {
    return (
      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-sm text-slate-500">
        {language === 'ar' ? 'لا توجد صفحات مخصصة لهذا اليوم.' : 'No pages assigned for this day.'}
      </div>
    );
  }

  const isRtl = language === 'ar';
  const atStart = index === 0;
  const atEnd = index === safePages.length - 1;

  return (
    <div className="rounded-3xl border border-emerald-200 dark:border-emerald-800/60 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
      <div className="px-4 sm:px-5 py-3 bg-emerald-50/80 dark:bg-emerald-950/30 border-b border-emerald-100 dark:border-emerald-800/50 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-emerald-900 dark:text-emerald-100">
              {language === 'ar' ? 'مصحف القراءة (عثماني)' : 'Mushaf Reading (Uthmani)'}
            </div>
            <div className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
              {language === 'ar'
                ? `صفحة ${currentPage} من ${safePages.length} (ضمن نطاق اليوم)`
                : `Page ${currentPage} · ${index + 1} of ${safePages.length} assigned page${safePages.length === 1 ? '' : 's'}`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIndex(i => Math.max(0, i - 1))}
            disabled={atStart}
            className="p-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
            aria-label={isRtl ? 'الصفحة السابقة' : 'Previous page'}
          >
            <ChevronLeft className="w-4 h-4 rtl:rotate-180" />
          </button>
          <div className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-900 dark:text-emerald-100 min-w-[72px] text-center">
            {language === 'ar' ? `ص ${toArabicIndic(currentPage)}` : `p. ${currentPage}`}
          </div>
          <button
            type="button"
            onClick={() => setIndex(i => Math.min(safePages.length - 1, i + 1))}
            disabled={atEnd}
            className="p-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
            aria-label={isRtl ? 'الصفحة التالية' : 'Next page'}
          >
            <ChevronRight className="w-4 h-4 rtl:rotate-180" />
          </button>
        </div>
      </div>

      <div className="p-4 sm:p-6">
        {loading && (
          <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
            <span className="text-xs font-medium">{language === 'ar' ? 'جارٍ تحميل صفحة المصحف...' : 'Loading Mushaf page...'}</span>
          </div>
        )}

        {!loading && error && (
          <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <div>
              <div className="font-semibold">{language === 'ar' ? 'تعذر تحميل الصفحة' : 'Could not load this page'}</div>
              <div className="text-xs mt-1 opacity-90">{error}</div>
            </div>
          </div>
        )}

        {!loading && !error && pageData && (
          <div className="space-y-5">
            <div className="mx-auto max-w-3xl rounded-2xl bg-[#fbfaf6] dark:bg-slate-950/40 border border-amber-100 dark:border-slate-800 px-4 sm:px-8 py-6 sm:py-8">
              {pageData.groups.map((group, gi) => (
                <div key={`${group.surahNum}-${gi}`} className="mb-6 last:mb-0">
                  <div className="mb-4 flex items-center justify-center">
                    <div className="px-4 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100 text-sm font-semibold" dir="rtl">
                      <span className="font-arabic">{group.surahName}</span>
                      <span className="mx-2 text-emerald-400">•</span>
                      <span className="text-xs font-sans text-emerald-700 dark:text-emerald-300">{group.surahEnglish}</span>
                    </div>
                  </div>

                  {/* Bismillah (except Al-Fatiha and At-Tawbah, and not for mid-surah continuation) */}
                  {group.ayahs.some(a => a.numberInSurah === 1) && group.surahNum !== 1 && group.surahNum !== 9 && (
                    <div className="text-center font-arabic text-2xl sm:text-3xl leading-loose text-slate-800 dark:text-slate-100 mb-4" dir="rtl">
                      بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                    </div>
                  )}

                  <div
                    dir="rtl"
                    className="font-arabic text-[28px] sm:text-[34px] leading-[2.2] sm:leading-[2.25] text-slate-900 dark:text-slate-100 text-justify"
                    style={{ wordSpacing: '0.08em' }}
                  >
                    {group.ayahs.map((ayah) => (
                      <span key={`${group.surahNum}-${ayah.numberInSurah}`}>
                        <span>{ayah.text} </span>
                        <span className="inline-flex items-center justify-center align-middle mx-1 text-emerald-700 dark:text-emerald-400 text-[0.72em] font-sans whitespace-nowrap">
                          ﴿{toArabicIndic(ayah.numberInSurah)}﴾
                        </span>{' '}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span>{language === 'ar' ? 'المصدر: نص عثماني من واجهة AlQuran.cloud' : 'Source: Uthmani text via AlQuran.cloud API'}</span>
              <span>{language === 'ar' ? `صفحة المصحف ${currentPage} / 604` : `Mushaf page ${currentPage} / 604`}</span>
            </div>
          </div>
        )}
      </div>

      {safePages.length > 1 && (
        <div className="px-4 sm:px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {safePages.map((p, i) => (
              <button
                key={p}
                type="button"
                onClick={() => setIndex(i)}
                className={`min-w-[36px] h-9 px-2 rounded-lg text-xs font-bold border transition-colors ${
                  i === index
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-300'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
