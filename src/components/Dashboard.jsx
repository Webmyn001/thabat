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
                {language === 'ar' ? 'مبارك! لقد أتممت خطتك' : 'Congratulations! You completed your plan'}
              </h3>
              <p className="text-sm text-emerald-800/90 dark:text-emerald-200/90 mt-1 leading-relaxed">
                {language === 'ar'
                  ? ('أتممت ' + metrics.totalSessionsCompleted + ' جلسة من أصل ' + metrics.totalSessionsTarget + ' (' + describePlan(plan, 'ar') + '). يمكنك تنزيل شهادتك باللغة العربية والإنجليزية.')
                  : ('You completed ' + metrics.totalSessionsCompleted + ' of ' + metrics.totalSessionsTarget + ' sessions (' + describePlan(plan, 'en') + '). You can download your certificate in Arabic and English.')}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button onClick={() => openCertificate('en')} className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold shadow-sm">{language === 'ar' ? 'تحميل الشهادة (English)' : 'Download Certificate (English)'}</button>
            <button onClick={() => openCertificate('ar')} className="px-4 py-2.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-sm font-bold border border-emerald-300">{language === 'ar' ? 'تحميل الشهادة (العربية)' : 'Download Certificate (Arabic)'}</button>
            <button onClick={() => setShowNewPlan(v => !v)} className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-bold shadow-sm">{language === 'ar' ? 'ابدأ برنامجًا جديدًا' : 'Start another plan'}</button>
          </div>
          {showNewPlan && (
            <div className="mt-2 p-4 rounded-2xl bg-white/80 dark:bg-slate-900/60 border border-emerald-200 dark:border-emerald-800 space-y-3">
              <div className="text-sm font-bold text-slate-900 dark:text-white">{language === 'ar' ? 'برنامج جديد' : 'New plan'}</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 space-y-1"><span>{language === 'ar' ? 'صفحات يوميًا (1-60)' : 'Pages per day (1-60)'}</span><input type="number" min="1" max="60" value={newDailyPages} onChange={(e)=>setNewDailyPages(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" /></label>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 space-y-1"><span>{language === 'ar' ? 'تكرارات لكل صفحة (1-20)' : 'Repetitions per page (1-20)'}</span><input type="number" min="1" max="20" value={newRepetitions} onChange={(e)=>setNewRepetitions(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" /></label>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 space-y-1"><span>{language === 'ar' ? 'صفحة البداية (1-604)' : 'Start page (1-604)'}</span><input type="number" min="1" max="604" value={newStartPage} onChange={(e)=>setNewStartPage(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" /></label>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 space-y-1"><span>{language === 'ar' ? 'صفحة النهاية (1-604)' : 'End page (1-604)'}</span><input type="number" min="1" max="604" value={newEndPage} onChange={(e)=>setNewEndPage(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" /></label>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 space-y-1 sm:col-span-2"><span>{language === 'ar' ? 'تاريخ البدء' : 'Start date'}</span><input type="date" value={newStartDate} onChange={(e)=>setNewStartDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" /></label>
              </div>
              {newPlanErr && <p className="text-xs text-rose-600 font-medium">{newPlanErr}</p>}
              {newPlanMsg && <p className="text-xs text-emerald-700 font-medium">{newPlanMsg}</p>}
              <div className="flex gap-2"><button onClick={handleStartNewPlan} disabled={startingNewPlan} className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-bold">{startingNewPlan ? (language==='ar'?'جارٍ البدء...':'Starting...') : (language==='ar'?'تأكيد وبدء البرنامج':'Confirm & start')}</button><button onClick={() => setShowNewPlan(false)} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200">{language==='ar'?'إلغاء':'Cancel'}</button></div>
            </div>
          )}
        </section>
      )}

      {/* Today's task CTA */}
      <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">{language === 'ar' ? 'مهمة اليوم' : "Today's task"}</div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">{language === 'ar' ? ('اليوم ' + (displayedDay?.dayNumber || 1) + ' — جاهز للقراءة؟') : ('Day ' + (displayedDay?.dayNumber || 1) + ' — ready for your reading?')}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">{language === 'ar' ? 'افتح صفحة المهمة لبدء جلسة الصباح أو المساء، وقراءة الورد المطلوب من المصحف، ثم تأكيد الإكمال.' : 'Open the task page to start your morning or evening session, read the assigned Mushaf portion, then mark it complete.'}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              {daySessions.map((session) => {
                const done = !!getSessionState(session.id).isCompleted;
                const isMorning = session.type === 'morning';
                return (
                  <span key={session.id} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border ${done ? 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-800' : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'}`}>
                    {isMorning ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                    <span>{isMorning ? t('morningSession') : t('eveningSession')}</span>
                    <span>{done ? '✓' : '•'}</span>
                  </span>
                );
              })}
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <button onClick={() => setActiveTab('today')} className="px-5 py-3 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2">
              <BookOpen className="w-4 h-4" />
              <span>{language === 'ar' ? 'ابدأ مهمة اليوم' : "Start today's task"}</span>
            </button>
            <button onClick={() => setActiveTab('progress')} className="px-5 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm hover:bg-slate-50 dark:hover:bg-slate-800">
              {language === 'ar' ? 'عرض التقدم' : 'View progress'}
            </button>
          </div>
        </div>
      </section>

    </div>
  );
}
