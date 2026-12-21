import React, { useState } from 'react';
import { 
  CheckCircle2, 
  Circle, 
  RotateCcw, 
  Clock, 
  Sparkles, 
  Flame, 
  BookOpen, 
  ChevronRight, 
  ChevronLeft, 
  Copy, 
  Check, 
  Sun, 
  Moon, 
  AlertCircle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useProgram } from '../context/ProgramContext';
import { 
  formatDisplayDate, 
  formatDate,
  getJuzDetails, 
  diffDays,
  describePlan,
  TOTAL_QURAN_PAGES,
  normalizeDailyPages,
  normalizeRepetitionsPerPage,
  normalizePageRange,
} from '../utils/scheduleEngine.js';
import MushafReader from './MushafReader.jsx';

export default function Dashboard({ setActiveTab }) {
  const { currentUser } = useAuth();
  const { t, isRtl, language } = useLanguage();
  const { 
    sessions, 
    metrics, 
    activeDay, 
    startDate,
    getDayScheduledDate,
    isDayUnlocked,
    dailyInspiration, 
    markSessionComplete, 
    undoSessionComplete,
    currentDateStr,
    programDays,
    plan,
    totalDays,
    totalSessions,
    startNewPlan
  } = useProgram();

  const [copiedQuote, setCopiedQuote] = useState(false);
  const [viewedDayOffset, setViewedDayOffset] = useState(0); // 0 means the current programme day
  const [selectedSessionId, setSelectedSessionId] = useState(null);
  const [actionError, setActionError] = useState('');
  const [showNewPlan, setShowNewPlan] = useState(false);
  const [newDailyPages, setNewDailyPages] = useState(String(plan?.dailyPages || 10));
  const [newRepetitions, setNewRepetitions] = useState(String(plan?.repetitionsPerPage || 5));
  const [newStartPage, setNewStartPage] = useState('1');
  const [newEndPage, setNewEndPage] = useState(String(TOTAL_QURAN_PAGES));
  const [newStartDate, setNewStartDate] = useState(formatDate(new Date()));
  const [newPlanMsg, setNewPlanMsg] = useState('');
  const [newPlanErr, setNewPlanErr] = useState('');
  const [startingNewPlan, setStartingNewPlan] = useState(false);

  // Default to the earliest unfinished day, but if that day is still in the
  // future, show today's scheduled day instead so we never present a locked
  // next-day task as the active card.
  const safeProgramDays = programDays?.length ? programDays : [];
  const planDayCount = safeProgramDays.length || totalDays || 0;
  const todayProgramDayNumber = Math.min(planDayCount, Math.max(1, diffDays(startDate, currentDateStr) + 1));
  const defaultDayNumber = isDayUnlocked(activeDay?.dayNumber || 1)
    ? (activeDay?.dayNumber || 1)
    : todayProgramDayNumber;
  const currentDayIndex = defaultDayNumber - 1;
  const targetIndex = Math.max(0, Math.min(planDayCount - 1, currentDayIndex + viewedDayOffset));
  const displayedDay = safeProgramDays[targetIndex] || activeDay || safeProgramDays[0] || {
    dayNumber: 1,
    sessions: [],
    assignedJuz: []
  };

  const isLookingAtFutureOrPast = viewedDayOffset !== 0;
  const isFutureDay = !isDayUnlocked(displayedDay?.dayNumber || 1);
  const nextDayUnlocked = displayedDay?.dayNumber < planDayCount && isDayUnlocked(displayedDay.dayNumber + 1);
  const displayedDayDate = getDayScheduledDate(displayedDay.dayNumber);

  // Session status helpers for the displayed day
  const getSessionState = (sessionId) => sessions[sessionId] || { isCompleted: false };
  const daySessions = Array.isArray(displayedDay.sessions) ? displayedDay.sessions : [];
  const isDayFullyFinished = daySessions.length > 0
    && daySessions.every(sess => !!getSessionState(sess.id).isCompleted);

  const selectedSession = daySessions.find(sess => sess.id === selectedSessionId) || daySessions[0] || null;

  // Assigned Juz details with exact Arabic opening verse incipits
  const juzDetailsList = getJuzDetails(displayedDay.assignedJuz);

  // Handlers for marking sessions
  const handleMarkSession = async (dayNumber, sessionType) => {
    setActionError('');
    try {
      await markSessionComplete(dayNumber, sessionType);
    } catch (err) {
      setActionError(err.message || "Failed to confirm session.");
    }
  };

  const handleUndoSession = async (dayNumber, sessionType) => {
    setActionError('');
    try {
      await undoSessionComplete(dayNumber, sessionType);
    } catch (err) {
      setActionError(err.message || "Failed to undo confirmation.");
    }
  };

  const handleStartNewPlan = async () => {
    setNewPlanErr('');
    setNewPlanMsg('');
    const dp = normalizeDailyPages(newDailyPages);
    const rp = normalizeRepetitionsPerPage(newRepetitions);
    const range = normalizePageRange(newStartPage || 1, newEndPage || TOTAL_QURAN_PAGES);
    if (!dp || !rp) {
      setNewPlanErr(language === 'ar' ? 'أدخل عدد صفحات بين 1 و60 وتكرارات بين 1 و20.' : 'Enter 1-60 pages per day and 1-20 repetitions per page.');
      return;
    }
    if ((newStartPage !== '' && (Number(newStartPage) < 1 || Number(newStartPage) > TOTAL_QURAN_PAGES)) ||
        (newEndPage !== '' && (Number(newEndPage) < 1 || Number(newEndPage) > TOTAL_QURAN_PAGES))) {
      setNewPlanErr(language === 'ar' ? 'نطاق الصفحات يجب أن يكون بين 1 و604.' : 'Page range must be between 1 and 604.');
      return;
    }
    const ok = window.confirm(language === 'ar'
      ? 'سيبدأ برنامج جديد وسيتم إعادة ضبط سجل الجلسات الحالية (مع الاحتفاظ بالشهادات السابقة). هل تريد المتابعة؟'
      : 'This will start a new plan and reset current session logs (your previous certificates will be kept). Continue?');
    if (!ok) return;
    setStartingNewPlan(true);
    try {
      await startNewPlan({ dailyPages: dp, repetitionsPerPage: rp, startPage: range.startPage, endPage: range.endPage, startDate: newStartDate || formatDate(new Date()) });
      setNewPlanMsg(language === 'ar' ? 'تم بدء البرنامج الجديد. بالتوفيق!' : 'New plan started. Best wishes!');
      setShowNewPlan(false);
      setViewedDayOffset(0);
    } catch (err) {
      setNewPlanErr(err.message || (language === 'ar' ? 'تعذر بدء البرنامج الجديد.' : 'Failed to start new plan.'));
    } finally {
      setStartingNewPlan(false);
    }
  };

  const openCertificate = (lang) => {
    try { localStorage.setItem('thabat_cert_lang', lang); } catch {}
    setActiveTab('certificate');
  };

  // Copy motivation quote
  const handleCopyQuote = () => {
    if (!dailyInspiration) return;
    const text = `« ${dailyInspiration.arabicText} »\n"${dailyInspiration.englishText}"\n— ${dailyInspiration.sourceReference || dailyInspiration.attribution}`;
    navigator.clipboard.writeText(text);
    setCopiedQuote(true);
    setTimeout(() => setCopiedQuote(false), 2000);
  };

  return (
    <div className="space-y-8 pb-16">
      
      {/* 1. Header & Welcome Greeting */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-950 text-white p-6 sm:p-8 shadow-xl border border-emerald-700/40">
        <div className="absolute right-0 top-0 w-80 h-80 bg-white/5 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
                <span>{t('descriptor')}</span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/30 text-amber-200 text-xs font-bold">
                <span>{t('freeBadge')}</span>
              </div>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white break-words">
              {t('greeting')}, {currentUser?.fullName}
            </h1>
            <p className="mt-2 text-emerald-100/90 text-xs sm:text-base max-w-2xl font-light leading-relaxed">
              {t('todayIs')} <strong className="font-semibold text-white">{formatDisplayDate(currentDateStr, language)}</strong>. 
              {metrics.isAllCompleted ? (
                <span className="font-bold text-emerald-300"> {language === 'ar' ? `مبارك! لقد أتممت خطة القراءة كاملة (${planDayCount} يوماً) بنجاح.` : `Ma sha Allah! You have completed your full reading plan (${planDayCount} days)!`}</span>
              ) : (
                <span> {language === 'ar' ? "اجعل نيتك خالصة، واعلم أن كل آية تكررها اليوم بصبر تثبت في صدرك كالجبل الراسخ." : "Keep your intention sincere. Every verse repeated with steadfast Tikrar anchors your Hifz like a steady mountain."}</span>
              )}
            </p>
          </div>

          {/* Quick Metrics Bar */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
            <div className="bg-white/10 dark:bg-slate-900/40 backdrop-blur-md rounded-2xl p-4 border border-white/10 flex items-center gap-3 min-w-[130px]">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center font-bold">
                <Flame className="w-5 h-5 text-amber-400 fill-amber-400" />
              </div>
              <div>
                <div className="text-xl font-extrabold text-white">{metrics.currentStreak} <span className="text-xs font-normal text-emerald-200">{t('day')}</span></div>
                <div className="text-[11px] text-emerald-200 uppercase tracking-wider font-semibold">{t('streak')}</div>
              </div>
            </div>

            <div className="bg-white/10 dark:bg-slate-900/40 backdrop-blur-md rounded-2xl p-4 border border-white/10 flex items-center gap-3 min-w-[140px]">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center font-bold">
                <span className="text-base font-bold">{metrics.overallPercentage}%</span>
              </div>
              <div>
                <div className="text-xl font-extrabold text-white">{metrics.totalSessionsCompleted} <span className="text-xs font-normal text-emerald-200">/ {metrics.totalSessionsTarget || 0}</span></div>
                <div className="text-[11px] text-emerald-200 uppercase tracking-wider font-semibold">{t('sessionsCompleted')}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Reading Plan Miniature Progress Bar */}
        <div className="mt-6 pt-5 border-t border-emerald-700/50">
          <div className="flex items-center justify-between text-xs text-emerald-200 mb-2">
            <span><strong>{metrics.fullyCompletedDays} {t('of')} {planDayCount} {t('daysCompleted')}</strong></span>
            <span>{metrics.overallPercentage}%</span>
          </div>
          <div className="w-full bg-emerald-950/60 rounded-full h-2.5 overflow-hidden p-0.5 border border-emerald-700/40">
            <div 
              className="bg-gradient-to-r from-emerald-400 to-teal-300 h-full rounded-full transition-all duration-500"
              style={{ width: `${Math.max(2, metrics.overallPercentage)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Active plan summary */}
      <div className="bg-gradient-to-r from-amber-500/10 via-emerald-500/10 to-teal-500/10 dark:from-amber-950/30 dark:via-emerald-950/30 dark:to-teal-950/30 rounded-3xl p-5 border-2 border-amber-300/40 dark:border-amber-700/40 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 flex items-center justify-center font-black text-xl shadow-md shrink-0">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-emerald-100 flex flex-wrap items-center gap-2">
              <span>{describePlan(plan, language)}</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold">
                {language === 'ar'
                  ? `${plan?.dailyPages || 0} صفحة/يوم · ${plan?.repetitionsPerPage || 0} تكرار`
                  : `${plan?.dailyPages || 0} pages/day · ${plan?.repetitionsPerPage || 0}× tikrar`}
              </span>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              {language === 'ar'
                ? 'كل يوم جلستان: صباحية ومسائية. عدد خطوات التصفح لكل جلسة = عدد الصفحات × عدد التكرارات.'
                : 'Every day has two sessions: morning and evening. Pagination steps per session = pages × repetitions.'}
            </div>
          </div>
        </div>
        <div className="px-4 py-2 rounded-xl bg-amber-500/20 dark:bg-amber-500/30 border border-amber-400/30 text-amber-900 dark:text-amber-200 font-bold text-xs tracking-wide shrink-0">
          {language === 'ar' ? `${planDayCount} يوماً` : `${planDayCount} days`}
        </div>
      </div>


      {metrics.isAllCompleted && (
        <section className="rounded-3xl border border-emerald-300 dark:border-emerald-700 bg-gradient-to-br from-emerald-50 to-amber-50 dark:from-emerald-950/40 dark:to-amber-950/20 p-6 sm:p-8 shadow-sm space-y-4">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-md">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div className="flex-1">
              <h3 className="text-xl sm:text-2xl font-extrabold text-emerald-900 dark:text-emerald-100">
                {language === 'ar' ? 'مبارك! لقد أتممت خطتك بنجاح' : 'Congratulations! You completed your plan'}
              </h3>
              <p className="text-sm text-emerald-800/90 dark:text-emerald-200/90 mt-1 leading-relaxed">
                {language === 'ar'
                  ? `أتممت ${metrics.totalSessionsCompleted} جلسة من أصل ${metrics.totalSessionsTarget} (${describePlan(plan, 'ar')}). يمكنك تنزيل شهادتك باللغتين العربية والإنجليزية.`
                  : `You completed ${metrics.totalSessionsCompleted} of ${metrics.totalSessionsTarget} sessions (${describePlan(plan, 'en')}). You can download your certificate in Arabic and English.`}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button onClick={() => openCertificate('en')} className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold shadow-sm">
              {language === 'ar' ? 'تحميل الشهادة (English)' : 'Download Certificate (English)'}
            </button>
            <button onClick={() => openCertificate('ar')} className="px-4 py-2.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-sm font-bold border border-emerald-300">
              {language === 'ar' ? 'تحميل الشهادة (العربية)' : 'Download Certificate (Arabic)'}
            </button>
            <button onClick={() => setShowNewPlan(v => !v)} className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold shadow-sm">
              {language === 'ar' ? 'ابدأ برنامجًا جديدًا' : 'Start another plan'}
            </button>
          </div>

          {showNewPlan && (
            <div className="mt-2 p-4 rounded-2xl bg-white/80 dark:bg-slate-900/60 border border-emerald-200 dark:border-emerald-800 space-y-3">
              <div className="text-sm font-bold text-slate-900 dark:text-white">{language === 'ar' ? 'برنامج جديد' : 'New plan'}</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 space-y-1">
                  <span>{language === 'ar' ? 'صفحات يوميًا (1-60)' : 'Pages per day (1-60)'}</span>
                  <input type="number" min="1" max="60" value={newDailyPages} onChange={(e)=>setNewDailyPages(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
                </label>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 space-y-1">
                  <span>{language === 'ar' ? 'تكرارات لكل صفحة (1-20)' : 'Repetitions per page (1-20)'}</span>
                  <input type="number" min="1" max="20" value={newRepetitions} onChange={(e)=>setNewRepetitions(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
                </label>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 space-y-1">
                  <span>{language === 'ar' ? 'صفحة البداية (1-604)' : 'Start page (1-604)'}</span>
                  <input type="number" min="1" max="604" value={newStartPage} onChange={(e)=>setNewStartPage(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
                </label>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 space-y-1">
                  <span>{language === 'ar' ? 'صفحة النهاية (1-604)' : 'End page (1-604)'}</span>
                  <input type="number" min="1" max="604" value={newEndPage} onChange={(e)=>setNewEndPage(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
                </label>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 space-y-1 sm:col-span-2">
                  <span>{language === 'ar' ? 'تاريخ البدء' : 'Start date'}</span>
                  <input type="date" value={newStartDate} onChange={(e)=>setNewStartDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
                </label>
              </div>
              {(() => { const dp=normalizeDailyPages(newDailyPages); const rp=normalizeRepetitionsPerPage(newRepetitions); const r=normalizePageRange(newStartPage||1,newEndPage||TOTAL_QURAN_PAGES); const pages=(r.endPage-r.startPage+1); const days=dp?Math.ceil(pages/dp):null; if(!dp||!rp) return null; return <p className="text-[11px] text-emerald-800 dark:text-emerald-300">{language==='ar' ? `النطاق ${r.startPage}-${r.endPage} (${pages} صفحة) — ${days} يومًا، ${rp} تكرار لكل صفحة.` : `Range ${r.startPage}-${r.endPage} (${pages} pages) — ${days} days, ${rp} repetition(s) per page.`}</p>; })()}
              {newPlanErr && <p className="text-xs text-rose-600 font-medium">{newPlanErr}</p>}
              {newPlanMsg && <p className="text-xs text-emerald-700 font-medium">{newPlanMsg}</p>}
              <div className="flex gap-2">
                <button onClick={handleStartNewPlan} disabled={startingNewPlan} className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-bold">{startingNewPlan ? (language==='ar'?'جارٍ البدء...':'Starting...') : (language==='ar'?'تأكيد بدء البرنامج':'Confirm & start')}</button>
                <button onClick={() => setShowNewPlan(false)} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200">{language==='ar'?'إلغاء':'Cancel'}</button>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{language==='ar'?'سيتم الاحتفاظ بالشهادات السابقة، وسيبدأ سجل جديد لهذه الخطة.':'Previous certificates are kept. A fresh session log starts for this new plan.'}</p>
            </div>
          )}
        </section>
      )}
      {/* 2. SPECIFIC USER REQUIREMENT: Daily Islamic Inspiration ON TOP of the task marking area */}
      {dailyInspiration && (
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-800/60 p-6 sm:p-8 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between gap-4 mb-3">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </span>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  {t('dailyInspirationTitle')}
                </span>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {dailyInspiration.attribution || dailyInspiration.category}
                </div>
              </div>
            </div>

            <button
              onClick={handleCopyQuote}
              title={t('copyQuote')}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1 text-xs font-semibold"
            >
              {copiedQuote ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              <span className="hidden sm:inline">{copiedQuote ? t('copied') : t('copyQuote')}</span>
            </button>
          </div>

          {/* Arabic Text (Amiri / Scheherazade font) */}
          <div 
            dir="rtl"
            className="font-arabic text-xl sm:text-2xl lg:text-3xl font-bold text-slate-900 dark:text-emerald-100 leading-loose py-2 text-center sm:text-right"
          >
            « {dailyInspiration.arabicText} »
          </div>

          {/* English Translation */}
          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 italic font-serif leading-relaxed mt-2 text-center sm:text-left">
            "{dailyInspiration.englishText}"
          </p>

          {/* Reference Citation */}
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] font-semibold text-emerald-800 dark:text-emerald-400 flex items-center justify-between">
            <span>{t('source')}: {dailyInspiration.sourceReference}</span>
            <span className="text-slate-400 text-[10px] font-normal hidden sm:inline">Verified Library</span>
          </div>
        </section>
      )}

      {/* 3. HERO: Today's Assigned Revision Section */}
      <section className="bg-white dark:bg-slate-900 rounded-3xl border-2 border-emerald-600/30 dark:border-emerald-500/30 p-6 sm:p-8 shadow-lg relative overflow-hidden">
        
        {/* Top bar with day navigation */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                {language === 'ar' ? displayedDay.phaseTitleAr : displayedDay.phaseTitleEn}
              </span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t('cycleInfo')} {displayedDay.cycleNumber} {t('of')} {displayedDay.totalCyclesInPhase} ({t('day')} {displayedDay.dayInCycle} {t('of')} {displayedDay.cycleLength})
              </span>
            </div>
            
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white flex items-center gap-3">
              <span>{isLookingAtFutureOrPast ? `${t('day')} ${displayedDay.dayNumber}` : `${t('activeRevisionCard')}: ${t('day')} ${displayedDay.dayNumber}`}</span>
              {isDayFullyFinished && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500 text-white shadow-xs">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {t('completed')}
                </span>
              )}
            </h2>
          </div>

          {/* Day switcher controls */}
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              onClick={() => setViewedDayOffset(prev => Math.max(-(currentDayIndex), prev - 1))}
              disabled={displayedDay.dayNumber <= 1}
              title="Previous Day"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none text-slate-700 dark:text-slate-200 transition-colors"
            >
              <ChevronLeft className="w-4 h-4 rtl:rotate-180" />
            </button>
            
            {isLookingAtFutureOrPast && (
              <button
                onClick={() => setViewedDayOffset(0)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200 hover:bg-emerald-200 transition-colors"
              >
                {language === 'ar' ? "العودة لليوم المستحق" : "Return to Active Day"}
              </button>
            )}

            <button
              onClick={() => setViewedDayOffset(prev => Math.min(planDayCount - 1 - currentDayIndex, prev + 1))}
              disabled={!nextDayUnlocked}
              title={nextDayUnlocked
                ? "Next Day"
                : `${language === 'ar' ? 'يفتح في' : 'Unlocks on'} ${formatDisplayDate(getDayScheduledDate(displayedDay.dayNumber + 1), language)}`}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none text-slate-700 dark:text-slate-200 transition-colors"
            >
              <ChevronRight className="w-4 h-4 rtl:rotate-180" />
            </button>
          </div>
        </div>

        {/* Action Error Callout */}
        {actionError && (
          <div className="mt-4 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {/* SPECIFIC USER REQUIREMENT: Show the portion the user is to read, ie juz 16 qala alam aqul lakum in arabic for the three juz */}
        <div className="my-6 p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 dark:from-emerald-950/40 dark:via-teal-950/30 dark:to-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
            <div>
              <div className="text-xs uppercase tracking-wider font-bold text-emerald-800 dark:text-emerald-300 mb-1">
                {t('assignedPortion')} ({t('day')} {displayedDay.dayNumber})
              </div>
              <div className="text-2xl sm:text-4xl font-black text-emerald-900 dark:text-emerald-100 tracking-tight">
                {language === 'ar' ? displayedDay.juzLabelAr : displayedDay.juzLabelEn}
              </div>
            </div>

            {/* Quick Juz Badges */}
            <div className="flex flex-wrap items-center gap-2">
              {juzDetailsList.map((j) => (
                <div 
                  key={j.juz} 
                  className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-emerald-300/80 dark:border-emerald-700/60 shadow-xs flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-200"
                >
                  <span>{language === 'ar' ? `الجزء ${j.juz}` : `Juz ${j.juz}`}</span>
                  <span className="font-arabic font-bold text-slate-800 dark:text-slate-100">({j.arabic})</span>
                </div>
              ))}
            </div>
          </div>

          {/* REQUIRED OPENING VERSES IN ARABIC (Responsive on Mobile & Desktop) */}
          <div className="pt-4 border-t border-emerald-200/60 dark:border-emerald-800/60 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
              {t('openingVerses')}
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {juzDetailsList.map((j) => (
                <div 
                  key={j.juz}
                  className="p-3.5 rounded-xl bg-white/90 dark:bg-slate-800/80 border border-emerald-200 dark:border-emerald-800/80 shadow-xs flex flex-col justify-between space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    <span>{language === 'ar' ? `الجزء ${j.juz}` : `Juz ${j.juz}`}</span>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400 truncate max-w-[140px]">{j.surahs.split('–')[0].trim()}</span>
                  </div>
                  
                  {/* Exact Beginning of the verse in Arabic */}
                  <div dir="rtl" className="font-arabic text-sm sm:text-base font-bold text-emerald-900 dark:text-emerald-200 leading-relaxed text-right py-1">
                    « {j.verseStartAr} »
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Future Day Warning Notice */}
        {isFutureDay && (
          <div className="mb-6 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              {language === 'ar'
                ? `هذا اليوم مجدول بتاريخ ${formatDisplayDate(displayedDayDate, 'ar')}. لا يمكنك تأكيد أوراده قبل ذلك التاريخ.`
                : `This day is scheduled for ${formatDisplayDate(displayedDayDate, 'en')}. You can only mark its sessions on or after that date.`}
            </span>
          </div>
        )}

        {/* Session cards generated from the active plan (morning + evening) */}
        {daySessions.length > 0 ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {daySessions.map((session) => {
                const isMorningSession = session.type === 'morning';
                const SessionIcon = isMorningSession ? Sun : Moon;
                const sessionRecord = getSessionState(session.id);
                const isSessionDone = !!sessionRecord.isCompleted;
                const accent = isMorningSession
                  ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                  : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300';
                const buttonClass = isMorningSession
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-teal-600 hover:bg-teal-700';
                const sessionTitle = language === 'ar' ? session.titleAr : session.titleEn;
                const sessionPages = language === 'ar'
                  ? (session.pageLabelAr || displayedDay.pageLabelAr || '')
                  : (session.pageLabelEn || displayedDay.pageLabelEn || '');
                const sessionJuz = language === 'ar' ? session.juzLabelAr : session.juzLabelEn;
                const markLabel = isMorningSession ? t('markMorning') : t('markEvening');

                return (
                  <div
                    key={session.id}
                    className={`p-6 rounded-2xl border transition-all ${
                      isSessionDone
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-400 dark:border-emerald-600/60 shadow-sm'
                        : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 shadow-xs hover:border-emerald-400'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4 mb-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                          isSessionDone ? 'bg-emerald-600 text-white' : accent
                        }`}>
                          <SessionIcon className="w-6 h-6" />
                        </div>
                        <div>
                          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                            {isMorningSession ? t('morningSession') : t('eveningSession')}
                          </div>
                          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                            {sessionTitle || (isMorningSession ? t('sessionMorning') : t('sessionEvening'))}
                          </h3>
                        </div>
                      </div>

                      <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                        isSessionDone ? 'bg-emerald-600 text-white' : accent
                      }`}>
                        {isSessionDone ? t('completed') : t('pending')}
                      </span>
                    </div>

                    <div className="text-xs text-slate-500 dark:text-slate-400 mb-6 space-y-1">
                      <p>
                        <strong>{language === 'ar' ? 'الصفحات:' : 'Pages:'}</strong>{' '}
                        {sessionPages || '—'} {sessionJuz ? `(${sessionJuz})` : ''}
                      </p>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500">
                        {language === 'ar'
                          ? `${session.pageCount || 0} صفحة × ${session.repetitionsPerPage || plan?.repetitionsPerPage || 0} تكرار = ${session.stepCount || 0} خطوة تصفح`
                          : `${session.pageCount || 0} page${session.pageCount === 1 ? '' : 's'} × ${session.repetitionsPerPage || plan?.repetitionsPerPage || 0} repetition${session.repetitionsPerPage === 1 ? '' : 's'} = ${session.stepCount || 0} pagination steps`}
                      </p>
                      {isSessionDone && sessionRecord.completedAt && (
                        <p className="text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1 pt-1">
                          <Clock className="w-3.5 h-3.5" />
                          {t('completedAt')} {new Date(sessionRecord.completedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} ({formatDisplayDate(sessionRecord.completedDate, language)})
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      {isSessionDone ? (
                        <button
                          onClick={() => handleUndoSession(displayedDay.dayNumber, session.type)}
                          className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{t('undoConfirmation')}</span>
                        </button>
                      ) : (
                        <button
                          disabled={isFutureDay}
                          onClick={() => handleMarkSession(displayedDay.dayNumber, session.type)}
                          className={`flex-1 py-3.5 px-4 rounded-xl ${buttonClass} disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs sm:text-sm shadow-md flex items-center justify-center gap-2 group transition-all`}
                        >
                          <CheckCircle2 className="w-4 h-4 group-hover:scale-110 transition-transform" />
                          <span>{markLabel}</span>
                        </button>
                      )}
                      
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
            {language === 'ar'
              ? 'لا توجد جلسات مخصصة لهذا اليوم.'
              : 'No sessions are assigned for this day.'}
          </div>
        )}

        {/* Day Completed Banner */}
        {isDayFullyFinished && (
          <div className="mt-8 p-5 rounded-2xl bg-emerald-100/90 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-100 flex items-center gap-4 animate-fadeIn">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-md">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <h4 className="text-sm sm:text-base font-extrabold">
                {t('dayCompletedBanner')}
              </h4>
              <p className="text-xs text-emerald-800 dark:text-emerald-200 mt-0.5">
                {language === 'ar' ? 'تقبل الله طاعتكم وبارك في سعيكم. تتابعك محفوظ في سجلات البرنامج.' : 'May Allah accept your devotion and anchor this memorisation deeply in your heart.'}
              </p>
            </div>
          </div>
        )}

        {/* Mushaf reader for the selected morning/evening session */}
        {(selectedSession?.assignedPages?.length > 0 || displayedDay?.assignedPages?.length > 0) && (
          <div className="pt-5 mt-5 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  {language === 'ar' ? 'اقرأ من المصحف مع التكرار' : 'Read from the Mushaf with Tikrar'}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {language === 'ar'
                    ? 'اختر الجلسة، ثم تابع التكرار صفحة بصفحة قبل الانتقال للصفحة التالية.'
                    : 'Choose a session, then follow the repetitions page by page before moving to the next page.'}
                </p>
              </div>
              <div className="text-[11px] font-semibold px-3 py-1.5 rounded-full bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                {selectedSession?.stepCount || 0} {language === 'ar' ? 'خطوة تصفح' : 'pagination steps'}
              </div>
            </div>

            {daySessions.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {daySessions.map((session) => {
                  const isMorningTab = session.type === 'morning';
                  const isActiveTab = selectedSession?.id === session.id;
                  return (
                    <button
                      key={session.id}
                      onClick={() => setSelectedSessionId(session.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1.5 ${
                        isActiveTab
                          ? 'border-emerald-500 bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {isMorningTab ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                      <span>{isMorningTab ? t('morningSession') : t('eveningSession')}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <MushafReader
              pages={selectedSession?.assignedPages || displayedDay.assignedPages}
              repetitionsPerPage={selectedSession?.repetitionsPerPage || plan?.repetitionsPerPage || 5}
              sessionType={selectedSession?.type || 'morning'}
              language={language}
            />
          </div>
        )}

      </section>

      {/* 4. Reading Plan Roadmap */}
      <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {language === 'ar' ? `خارطة خطة القراءة (${planDayCount} يوماً)` : `Reading Plan Map (${planDayCount} days)`}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {language === 'ar'
                ? "انقر على أي يوم لاستعراض ورده القرآني وأوائل آياته."
                : "Click any day to view its assigned reading and opening verses."}
            </p>
          </div>
          <button
            onClick={() => setActiveTab('progress')}
            className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1"
          >
            <span>{t('navProgress')}</span>
            <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" />
          </button>
        </div>

        <div className="grid grid-cols-10 sm:grid-cols-15 md:grid-cols-18 gap-1.5 sm:gap-2">
          {safeProgramDays.map((day) => {
            const isDayFinished = day.sessions.every(sess => !!sessions[sess.id]?.isCompleted);
            const isDayPartial = !isDayFinished && day.sessions.some(sess => !!sessions[sess.id]?.isCompleted);
            const isLocked = !isDayUnlocked(day.dayNumber);

            const isCurrentActive = day.dayNumber === defaultDayNumber;

            return (
              <button
                key={day.dayNumber}
                onClick={() => setViewedDayOffset(day.dayNumber - defaultDayNumber)}
                disabled={isLocked}
                title={isLocked
                  ? `${language === 'ar' ? 'مجدول في' : 'Scheduled for'} ${formatDisplayDate(getDayScheduledDate(day.dayNumber), language)}`
                  : `${language === 'ar' ? 'اليوم' : 'Day'} ${day.dayNumber}`}
                className={`h-7 sm:h-8 rounded-lg text-[10px] font-bold flex items-center justify-center transition-all ${
                  isCurrentActive
                    ? 'ring-2 ring-emerald-500 scale-105 z-10 bg-emerald-600 text-white shadow-xs'
                    : isDayFinished
                    ? 'bg-emerald-500 text-white'
                    : isDayPartial
                    ? 'bg-amber-400 text-slate-900 font-extrabold'
                    : isLocked
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 opacity-50 cursor-not-allowed'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-200'
                }`}
              >
                {day.dayNumber}
              </button>
            );
          })}
        </div>
      </section>

    </div>
  );
}
