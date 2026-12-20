import React from 'react';
import { 
  Award,
  BookOpen,
  ChevronRight,
  Flame
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useProgram } from '../context/ProgramContext';
import { QURAN_JUZ } from '../data/quranData.js';

export default function ProgressPage({ setActiveTab }) {
  const { t, language } = useLanguage();
  const { metrics, plan } = useProgram();

  const totalDays = metrics.totalDays || plan?.totalDays || 0;
  const totalSessionsTarget = metrics.totalSessionsTarget || 0;
  const dailyPages = plan?.dailyPages || 0;
  const repetitionsPerPage = plan?.repetitionsPerPage || 1;
  const consistencyPercent = metrics.consistencyPercent ?? metrics.overallPercentage ?? 0;

  return (
    <div className="space-y-8 pb-16">

      {/* Top Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-emerald-950 via-teal-950 to-slate-950 text-white shadow-xl border border-emerald-700/30">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold mb-2">
              <Award className="w-3.5 h-3.5" />
              <span>{t('analyticsTitle')}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              {language === 'ar' ? 'مؤشرات التقدم والثبات' : 'Reading Progress & Consistency'}
            </h1>
            <p className="mt-1 text-emerald-100/80 text-xs sm:text-sm max-w-xl font-light">
              {language === 'ar'
                ? 'تابع تقدمك في خطة قراءة القرآن الكريم: الجلسات المكتملة، الأيام، وسلسلة الاستمرار ونسبة الثبات.'
                : "Track your Qur'an reading plan: completed sessions, days, streak, and consistency."}
            </p>
          </div>

          <div className="bg-white/10 dark:bg-slate-900/60 backdrop-blur-md rounded-2xl p-5 border border-white/10 flex items-center gap-5">
            <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                <path
                  className="text-white/10"
                  strokeWidth="3.5"
                  stroke="currentColor"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
                <path
                  className="text-emerald-400 transition-all duration-1000 ease-out"
                  strokeDasharray={`${Math.min(100, metrics.overallPercentage || 0)}, 100`}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  stroke="currentColor"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="text-xl font-black text-white">{metrics.overallPercentage || 0}%</span>
              </div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-emerald-200 font-bold">{t('descriptor')}</div>
              <div className="text-xl font-extrabold text-white">{metrics.totalSessionsCompleted || 0} / {totalSessionsTarget}</div>
              <div className="text-[11px] text-emerald-300 font-medium">{t('sessionsCompleted')}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-slate-500 mb-1">{t('sessionsCompleted')}</div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">{metrics.totalSessionsCompleted || 0} <span className="text-xs text-slate-400">/ {totalSessionsTarget}</span></div>
          <div className="text-[11px] text-emerald-600 mt-1 font-medium">{metrics.overallPercentage || 0}%</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-slate-500 mb-1">{t('daysCompleted')}</div>
          <div className="text-2xl font-black text-emerald-700 dark:text-emerald-400">{metrics.fullyCompletedDays || 0} <span className="text-xs text-slate-400">/ {totalDays}</span></div>
          <div className="text-[11px] text-slate-500 mt-1 font-medium">{totalDays ? Math.round(((metrics.fullyCompletedDays || 0) / totalDays) * 100) : 0}%</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-slate-500 mb-1">{t('missedDays')}</div>
          <div className={`text-2xl font-black ${(metrics.missedDaysCount || 0) > 0 ? 'text-rose-600' : 'text-slate-900 dark:text-white'}`}>
            {metrics.missedDaysCount || 0}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 font-medium">
            {(metrics.missedDaysCount || 0) === 0 ? (language === 'ar' ? 'لا يوجد' : 'None') : (language === 'ar' ? 'يمكنك الاستمرار' : 'Keep going')}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-slate-500 mb-1 flex items-center gap-1">
            <Flame className="w-3 h-3 text-amber-500 fill-amber-500" />
            <span>{t('streak')}</span>
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400">{metrics.currentStreak || 0} <span className="text-xs text-slate-400">{t('day')}</span></div>
          <div className="text-[11px] text-slate-500 mt-1 font-medium">{language === 'ar' ? 'سلسلة حالية' : 'Current streak'}</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-slate-500 mb-1">{language === 'ar' ? 'أطول سلسلة' : 'Longest Streak'}</div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">{metrics.longestStreak || 0} <span className="text-xs text-slate-400">{t('day')}</span></div>
          <div className="text-[11px] text-emerald-600 mt-1 font-medium">{language === 'ar' ? 'أفضل إنجاز' : 'Personal best'}</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="text-[11px] font-bold uppercase text-slate-500 mb-1">{t('consistency')}</div>
          <div className="text-2xl font-black text-teal-700 dark:text-teal-400">{consistencyPercent}%</div>
          <div className="text-[11px] text-slate-500 mt-1 font-medium">{language === 'ar' ? 'المكتمل ÷ المتوقع' : 'Completed ÷ expected'}</div>
        </div>

      </div>

      {/* Plan Summary */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">{t('planSummary')}</h3>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {language === 'ar'
            ? `خطتك الحالية: ${dailyPages || '—'} صفحة يوميًا، مع تكرار ${repetitionsPerPage} لكل صفحة، وجلستين كل يوم (صباحية ومسائية). المدة المتوقعة: ${totalDays || '—'} يومًا (${totalSessionsTarget || '—'} جلسة).`
            : `Your plan: ${dailyPages || '—'} pages per day, ${repetitionsPerPage} repetition(s) per page (Tikrar), and 2 sessions every day (morning and evening). Estimated duration: ${totalDays || '—'} days (${totalSessionsTarget || '—'} sessions).`}
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-semibold">
          <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900">
            <div className="text-slate-500 dark:text-slate-400">{t('dailyPages')}</div>
            <div className="text-lg font-black text-emerald-700 dark:text-emerald-300">{dailyPages || '—'}</div>
          </div>
          <div className="p-3 rounded-2xl bg-teal-50 dark:bg-teal-950/40 border border-teal-100 dark:border-teal-900">
            <div className="text-slate-500 dark:text-slate-400">{t('repetitionsPerPage')}</div>
            <div className="text-lg font-black text-teal-700 dark:text-teal-300">{repetitionsPerPage || '—'}</div>
          </div>
          <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900">
            <div className="text-slate-500 dark:text-slate-400">{language === 'ar' ? 'إجمالي الأيام' : 'Total Days'}</div>
            <div className="text-lg font-black text-amber-700 dark:text-amber-300">{totalDays || '—'}</div>
          </div>
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <div className="text-slate-500 dark:text-slate-400">{language === 'ar' ? 'إجمالي الجلسات' : 'Total Sessions'}</div>
            <div className="text-lg font-black text-slate-800 dark:text-slate-100">{totalSessionsTarget || '—'}</div>
          </div>
        </div>
      </div>

      {/* 30-Juz Heatmap Matrix */}
      <section className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              {t('juzMatrixTitle')}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {language === 'ar'
                ? 'عدد المرات التي قرأت فيها كل جزء خلال خطتك.'
                : 'How many times each Juz has been covered during your plan.'}
            </p>
          </div>
          <button
            onClick={() => setActiveTab('history')}
            className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1 self-start sm:self-auto"
          >
            <span>{t('navHistory')}</span>
            <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-3">
          {QURAN_JUZ.map((item) => {
            const count = (metrics.juzCountMap && metrics.juzCountMap[item.juz]) || 0;
            let intensity = 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400';
            if (count >= 10) intensity = 'bg-emerald-600 text-white border-emerald-500 shadow-xs';
            else if (count >= 6) intensity = 'bg-emerald-500 text-white border-emerald-400';
            else if (count >= 3) intensity = 'bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-200 border-emerald-300';
            else if (count >= 1) intensity = 'bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-200 border-teal-200';

            return (
              <div key={item.juz} className={`p-3 rounded-2xl border transition-all ${intensity}`}>
                <div className="flex items-center justify-between text-xs font-semibold mb-1">
                  <span>Juz {item.juz}</span>
                  <span className="font-arabic text-xs font-bold">{item.arabic}</span>
                </div>
                <div className="flex items-baseline justify-between mt-2">
                  <span className="text-xl font-black">{count}</span>
                  <span className="text-[10px] font-medium opacity-80">{t('timesRevised')}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

    </div>
  );
}
