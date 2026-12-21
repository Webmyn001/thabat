import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, BookOpen, AlertCircle, Loader2, Type, FileText, Image as ImageIcon } from 'lucide-react';
import { formatRepetitionLabel, normalizeRepetitionsPerPage } from '../utils/scheduleEngine';

const pageCache = new Map();

const MUSHAF_FONTS = [
  {
    key: 'amiri_quran',
    label: 'Amiri Quran',
    labelAr: 'أميري قرآن',
    css: "'Amiri Quran', 'Amiri', 'Scheherazade New', serif",
    note: 'Amiri Quran',
  },
  {
    key: 'uthmanic_hafs',
    label: 'Uthmanic Hafs',
    labelAr: 'عثماني حفص',
    css: "'Uthmanic Hafs', 'Amiri Quran', 'Scheherazade New', serif",
    note: 'KFGQPC-style',
  },
  {
    key: 'scheherazade',
    label: 'Scheherazade New',
    labelAr: 'شهرزاد',
    css: "'Scheherazade New', 'Amiri Quran', serif",
    note: 'SIL',
  },
  {
    key: 'noto_naskh',
    label: 'Noto Naskh Arabic',
    labelAr: 'نوتو نسخ',
    css: "'Noto Naskh Arabic', 'Scheherazade New', serif",
    note: 'Noto Naskh',
  },
  {
    key: 'lateef',
    label: 'Lateef',
    labelAr: 'لطيف',
    css: "'Lateef', 'Scheherazade New', serif",
    note: 'Lateef',
  },
];

const FONT_STORAGE_KEY = 'thabat_mushaf_font';
const VIEW_STORAGE_KEY = 'thabat_mushaf_view';
const FONT_SAMPLE = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ۝١';

function getInitialFontKey() {
  if (typeof window === 'undefined') return MUSHAF_FONTS[0].key;
  const saved = localStorage.getItem(FONT_STORAGE_KEY);
  return MUSHAF_FONTS.some((font) => font.key === saved) ? saved : MUSHAF_FONTS[0].key;
}

function getInitialViewMode() {
  if (typeof window === 'undefined') return 'paper';
  const saved = localStorage.getItem(VIEW_STORAGE_KEY);
  return saved === 'text' ? 'text' : 'paper';
}

function getMushafImageUrl(pageNumber) {
  // King Saud University Madani Mushaf page image (standard 15-line layout).
  return `https://quran.ksu.edu.sa/ayat/safahat1/${Number(pageNumber)}.png`;
}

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
  return String(num).split('').map((ch) => map[Number(ch)] ?? ch).join('');
}

export default function MushafReader({ pages = [], repetitionsPerPage = 5, sessionType = 'morning', language = 'en' }) {
  const safePages = useMemo(() => {
    const cleaned = (Array.isArray(pages) ? pages : [])
      .map((n) => Number(n))
      .filter((n) => Number.isFinite(n) && n >= 1 && n <= 604);
    return cleaned.length ? [...new Set(cleaned)].sort((a, b) => a - b) : [];
  }, [pages]);

  const safeRepetitions = useMemo(
    () => normalizeRepetitionsPerPage(repetitionsPerPage) || 1,
    [repetitionsPerPage]
  );

  // Expand every page into its repetition steps. A plan of 10 pages × 5
  // repetitions yields 50 steps, so the participant sees "1st time" through
  // "5th time" on a page before moving on to the next page.
  const steps = useMemo(() => safePages.flatMap((page, pageIndex) =>
    Array.from({ length: safeRepetitions }, (_, repetitionIndex) => ({
      key: `${page}_${repetitionIndex + 1}`,
      page,
      pageIndex,
      repetition: repetitionIndex + 1,
    }))
  ), [safePages, safeRepetitions]);

  const [index, setIndex] = useState(0);
  const [pageData, setPageData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fontKey, setFontKey] = useState(getInitialFontKey);
  const [showFontPicker, setShowFontPicker] = useState(false);
  const [viewMode, setViewMode] = useState(getInitialViewMode);
  const [imageLoading, setImageLoading] = useState(true);
  const [imageError, setImageError] = useState(false);
  const touchStartRef = useRef(null);

  useEffect(() => {
    setIndex(0);
  }, [steps]);

  useEffect(() => {
    try {
      localStorage.setItem(FONT_STORAGE_KEY, fontKey);
    } catch {
      // ignore storage errors
    }
  }, [fontKey]);

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, viewMode);
    } catch {
      // ignore storage errors
    }
  }, [viewMode]);

  const currentStep = steps[index] || steps[0] || null;
  const currentPage = currentStep?.page || null;
  const selectedFont = MUSHAF_FONTS.find((font) => font.key === fontKey) || MUSHAF_FONTS[0];
  const [toast, setToast] = useState(null);
  const prevStepKeyRef = useRef('');

  useEffect(() => {
    if (!currentStep) return;
    const key = `${currentStep.page}-${currentStep.repetition}-${index}`;
    if (!prevStepKeyRef.current) {
      prevStepKeyRef.current = key;
      return;
    }
    if (prevStepKeyRef.current === key) return;
    prevStepKeyRef.current = key;
    const label = formatRepetitionLabel(currentStep.repetition, language);
    setToast(language === 'ar'
      ? `${label} — اقرأ صفحة ${toArabicIndic(currentStep.page)}`
      : `${label} — read page ${currentStep.page}`);
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [index, currentStep, language]);

  useEffect(() => {
    let cancelled = false;
    if (!currentPage) return undefined;
    if (viewMode !== 'text') return undefined;
    setLoading(true);
    setError('');
    fetchMushafPage(currentPage)
      .then((data) => { if (!cancelled) setPageData(data); })
      .catch((err) => { if (!cancelled) setError(err.message || 'Failed to load page.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [currentPage, viewMode]);

  // Prefetch adjacent pages (text data in text mode, images in paper mode).
  useEffect(() => {
    const next = steps[index + 1]?.page;
    const prev = steps[index - 1]?.page;
    if (viewMode === 'text') {
      if (next) fetchMushafPage(next).catch(() => {});
      if (prev) fetchMushafPage(prev).catch(() => {});
    } else {
      [next, prev].forEach((p) => {
        if (!p) return;
        const img = new window.Image();
        img.src = getMushafImageUrl(p);
      });
    }
  }, [index, steps, viewMode]);

  useEffect(() => {
    setImageLoading(true);
    setImageError(false);
  }, [currentPage, viewMode]);

  if (!safePages.length) {
    return (
      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-sm text-slate-500">
        {language === 'ar' ? 'لا توجد صفحات مخصصة لهذا اليوم.' : 'No pages assigned for this day.'}
      </div>
    );
  }

  const isRtl = language === 'ar';
  const atStart = index === 0;
  const atEnd = index === steps.length - 1;
  const sessionLabel = sessionType === 'evening'
    ? (language === 'ar' ? 'جلسة المساء' : 'Evening session')
    : (language === 'ar' ? 'جلسة الصباح' : 'Morning session');

  const goPrev = () => setIndex((i) => Math.max(0, i - 1));
  const goNext = () => setIndex((i) => Math.min(steps.length - 1, i + 1));

  const handleTouchStart = (event) => {
    const touch = event.touches?.[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event) => {
    const start = touchStartRef.current;
    const touch = event.changedTouches?.[0];
    touchStartRef.current = null;
    if (!start || !touch) return;

    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 45 || Math.abs(deltaX) < Math.abs(deltaY) * 1.2) return;

    // Swipe left goes next, swipe right goes previous (natural for page content).
    if (deltaX < 0) goNext();
    else goPrev();
  };

  const navButtonClass = 'inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-emerald-50 dark:hover:bg-emerald-950/40 font-semibold text-sm transition-colors min-h-[48px]';

  return (
    <div className="rounded-3xl border border-emerald-200 dark:border-emerald-800/60 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
      <div className="px-4 sm:px-5 py-3 bg-emerald-50/80 dark:bg-emerald-950/30 border-b border-emerald-100 dark:border-emerald-800/50 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-emerald-900 dark:text-emerald-100">
              {sessionLabel} · {language === 'ar' ? 'المصحف (رسم عثماني)' : 'Mushaf (Uthmani)'}
            </div>
            <div className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
              {language === 'ar'
                ? `${formatRepetitionLabel(currentStep.repetition, 'ar')} · صفحة ${toArabicIndic(currentPage)} من ${toArabicIndic(safePages.length)}`
                : `${formatRepetitionLabel(currentStep.repetition, 'en')} · page ${currentPage} of ${safePages.length}`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('paper')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${viewMode === 'paper' ? 'bg-emerald-600 text-white' : 'text-emerald-800 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'}`}
              title={language === 'ar' ? 'عرض صفحة المصحف الورقية (15 سطرًا ثابتًا)' : 'Paper Mushaf view (fixed 15 lines)'}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>{language === 'ar' ? 'ورقي' : 'Paper'}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('text')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${viewMode === 'text' ? 'bg-emerald-600 text-white' : 'text-emerald-800 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'}`}
              title={language === 'ar' ? 'عرض نصي' : 'Text view'}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{language === 'ar' ? 'نص' : 'Text'}</span>
            </button>
          </div>
          {viewMode === 'text' && (
            <button
              type="button"
              onClick={() => setShowFontPicker((value) => !value)}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-xs font-semibold"
              aria-expanded={showFontPicker}
              aria-controls="mushaf-font-picker"
            >
              <Type className="w-4 h-4" />
              {language === 'ar' ? 'الخط' : 'Font'}
            </button>
          )}
          <div className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold">
            {formatRepetitionLabel(currentStep.repetition, language)}
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-900 dark:text-emerald-100 min-w-[72px] text-center">
            {language === 'ar'
              ? `ص ${toArabicIndic(currentPage)} · ${toArabicIndic(safeRepetitions)} تكرارات`
              : `p. ${currentPage} · ${safeRepetitions}×`}
          </div>
        </div>
      </div>

      {showFontPicker && viewMode === 'text' && (
        <div id="mushaf-font-picker" className="px-4 sm:px-5 py-4 border-b border-emerald-100 dark:border-emerald-800/50 bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {language === 'ar' ? 'اختر خط الرسم العثماني' : 'Choose a Uthmani script font'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {language === 'ar'
                  ? 'اختر الخط الأنسب لك. يتم حفظ اختيارك على هذا الجهاز.'
                  : 'Pick the style you prefer. Your choice is saved on this device.'}
              </p>
            </div>
            <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium">
              {selectedFont.label}
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {MUSHAF_FONTS.map((font) => {
              const active = font.key === fontKey;
              return (
                <button
                  key={font.key}
                  type="button"
                  onClick={() => setFontKey(font.key)}
                  className={`text-right rounded-2xl border px-3 py-3 transition-colors ${
                    active
                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 ring-1 ring-emerald-500/30'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 hover:border-emerald-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      {language === 'ar' ? font.labelAr : font.label}
                    </span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full ${active ? 'bg-emerald-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>
                      {active ? (language === 'ar' ? 'المحدد' : 'Selected') : font.note}
                    </span>
                  </div>
                  <div
                    dir="rtl"
                    className="text-[24px] sm:text-[28px] leading-[1.9] text-slate-900 dark:text-slate-100"
                    style={{ fontFamily: font.css }}
                  >
                    {FONT_SAMPLE}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="relative p-3 sm:p-5" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
        {toast && (
          <div className="pointer-events-none fixed left-1/2 top-4 sm:top-6 z-[70] -translate-x-1/2 w-[min(92vw,420px)] animate-fadeIn">
            <div className="rounded-2xl bg-emerald-700 text-white px-4 py-3 shadow-2xl shadow-emerald-950/30 border border-emerald-500/40 text-center">
              <div className="text-[11px] uppercase tracking-wide text-emerald-100/90 font-semibold mb-0.5">
                {language === 'ar' ? 'تنبيه التكرار' : 'Tikrar reminder'}
              </div>
              <div className="text-sm sm:text-base font-extrabold leading-snug">{toast}</div>
            </div>
          </div>
        )}
        <div className="mx-auto max-w-3xl rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-4 py-2.5 text-center text-xs font-bold text-emerald-900 dark:text-emerald-200 mb-4">
          {language === 'ar'
            ? `${formatRepetitionLabel(currentStep.repetition, 'ar')} — اقرأ صفحة المصحف ${toArabicIndic(currentPage)} كما هي في الورق (١٥ سطرًا ثابتًا) قبل الانتقال للتالية.`
            : `${formatRepetitionLabel(currentStep.repetition, 'en')} — read Mushaf page ${currentPage} as on paper (fixed 15 lines) before moving to the next step.`}
        </div>

        {viewMode === 'paper' ? (
          <div className="mx-auto max-w-3xl">
            <div className="relative rounded-2xl bg-[#fbfaf6] dark:bg-slate-950/40 border border-amber-100 dark:border-slate-800 overflow-hidden">
              {imageLoading && !imageError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400 bg-[#fbfaf6]/90 dark:bg-slate-950/70 z-10">
                  <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
                  <span className="text-xs font-medium">{language === 'ar' ? 'جارٍ تحميل صفحة المصحف...' : 'Loading Mushaf page...'}</span>
                </div>
              )}
              {imageError ? (
                <div className="p-6">
                  <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                    <div>
                      <div className="font-semibold">{language === 'ar' ? 'تعذر تحميل صورة الصفحة' : 'Could not load the Mushaf page image'}</div>
                      <div className="text-xs mt-1 opacity-90">
                        {language === 'ar' ? 'تحقق من الاتصال بالإنترنت أو استخدم العرض النصي.' : 'Check your connection, or switch to Text view.'}
                      </div>
                      <button
                        type="button"
                        onClick={() => setViewMode('text')}
                        className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        {language === 'ar' ? 'التحويل إلى العرض النصي' : 'Switch to text view'}
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}
              <img
                src={getMushafImageUrl(currentPage)}
                alt={language === 'ar' ? `صفحة المصحف ${currentPage}` : `Mushaf page ${currentPage}`}
                className="w-full h-auto block select-none"
                style={{ minHeight: imageLoading ? 420 : undefined }}
                loading="eager"
                draggable={false}
                onLoad={() => { setImageLoading(false); setImageError(false); }}
                onError={() => { setImageLoading(false); setImageError(true); }}
              />
            </div>
            <div className="mt-3 flex items-center justify-between gap-3 text-[11px] text-slate-500 dark:text-slate-400">
              <span>{language === 'ar' ? 'صفحة مصحف المدينة (١٥ سطرًا ثابتًا) — نفس التخطيط على كل الشاشات.' : 'Madani Mushaf page (fixed 15 lines) — same layout on every screen size.'}</span>
              <span>{language === 'ar' ? `صفحة ${toArabicIndic(currentPage)} / ${toArabicIndic(604)}` : `Page ${currentPage} / 604`}</span>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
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

            {!loading && !error && pageData?.page === currentPage && (
              <>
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

                      {group.ayahs.some((a) => a.numberInSurah === 1) && group.surahNum !== 1 && group.surahNum !== 9 && (
                        <div
                          className="text-center text-2xl sm:text-3xl leading-loose text-slate-800 dark:text-slate-100 mb-4"
                          dir="rtl"
                          style={{ fontFamily: selectedFont.css }}
                        >
                          بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                        </div>
                      )}

                      <div
                        dir="rtl"
                        className="text-[28px] sm:text-[34px] leading-[2.2] sm:leading-[2.25] text-slate-900 dark:text-slate-100 text-justify"
                        style={{ wordSpacing: '0.08em', fontFamily: selectedFont.css }}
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

                <div className="mx-auto max-w-3xl flex items-center justify-between gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>{language === 'ar' ? 'نص عثماني (عرض نصي) — قد يختلف ترتيب الأسطر حسب حجم الشاشة.' : 'Uthmani text (text view) — line wrapping may vary by screen size.'}</span>
                  <span>{language === 'ar' ? `صفحة المصحف ${currentPage} / 604` : `Mushaf page ${currentPage} / 604`}</span>
                </div>
              </>
            )}
          </div>
        )}

        <div className="mx-auto max-w-3xl grid grid-cols-2 gap-3 pt-4">
          <button
            type="button"
            onClick={goPrev}
            disabled={atStart}
            className={navButtonClass}
            aria-label={isRtl ? 'السابق' : 'Previous'}
          >
            <ChevronLeft className="w-4 h-4 rtl:rotate-180" />
            <span>{language === 'ar' ? 'السابق' : 'Previous'}</span>
          </button>
          <button
            type="button"
            onClick={goNext}
            disabled={atEnd}
            className={`${navButtonClass} !bg-emerald-600 !text-white !border-emerald-600 hover:!bg-emerald-700 dark:!bg-emerald-600 dark:hover:!bg-emerald-500`}
            aria-label={isRtl ? 'التالي' : 'Next'}
          >
            <span>{language === 'ar' ? 'التالي' : 'Next'}</span>
            <ChevronRight className="w-4 h-4 rtl:rotate-180" />
          </button>
        </div>

        <p className="text-center text-[11px] text-slate-400 dark:text-slate-500 mt-3">
          {language === 'ar'
            ? 'يمكنك أيضًا السحب يمينًا أو يسارًا للتنقل بين خطوات التكرار.'
            : 'You can also swipe left or right to move between repetition steps.'}
        </p>
      </div>

      {safePages.length > 1 && (
        <div className="px-4 sm:px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {safePages.map((p) => {
              const isCurrentPage = currentStep.page === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setIndex(Math.max(0, steps.findIndex((step) => step.page === p)))}
                  title={language === 'ar'
                    ? `الصفحة ${toArabicIndic(p)} · ${safeRepetitions} تكرارات`
                    : `Page ${p} · ${safeRepetitions} repetitions`}
                  className={`min-w-[36px] h-9 px-2 rounded-lg text-xs font-bold border transition-colors ${
                    isCurrentPage
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-300'
                  }`}
                >
                  {p}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
