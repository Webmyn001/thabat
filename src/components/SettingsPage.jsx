import React, { useEffect, useState } from 'react';
import { 
  Settings as SettingsIcon, 
  Calendar, 
  CheckCircle2, 
  Search, 
  Save, 
  Globe, 
  Check, 
  User, 
  RotateCcw,
  BookOpen
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useProgram } from '../context/ProgramContext';
import { 
  formatDisplayDate, 
  formatDate,
  TOTAL_QURAN_PAGES,
  normalizeDailyPages,
  describePlan
} from '../utils/scheduleEngine.js';
import SupportSection from './SupportSection';

export default function SettingsPage() {
  const { currentUser, refreshUser } = useAuth();
  const { t, language, toggleLanguage } = useLanguage();
  const { 
    enrolment, 
    metrics, 
    sessions, 
    updateStartDate, 
    markSessionComplete, 
    undoSessionComplete,
    isDayUnlocked,
    getDayScheduledDate,
    programDays,
    plan,
    totalDays,
    totalSessions,
    updatePlan
  } = useProgram();

  const [startDateInput, setStartDateInput] = useState(enrolment?.startDate || formatDate(new Date()));
  const [startDateError, setStartDateError] = useState('');
  const [dateUpdatedSuccess, setDateUpdatedSuccess] = useState(false);
  const todayStr = formatDate(new Date());
  const [filterPhase, setFilterPhase] = useState('all');
  const [searchDay, setSearchDay] = useState('');
  const [planMode, setPlanMode] = useState(plan?.planType || 'custom_pages');
  const [dailyPagesInput, setDailyPagesInput] = useState(String(plan?.dailyPages || 10));
  const [planMsg, setPlanMsg] = useState('');
  const [planErr, setPlanErr] = useState('');
  const [isSavingPlan, setIsSavingPlan] = useState(false);

  useEffect(() => {
    if (enrolment?.startDate) setStartDateInput(enrolment.startDate);
  }, [enrolment?.startDate]);

  useEffect(() => {
    setPlanMode(plan?.planType || 'custom_pages');
    if (plan?.dailyPages) setDailyPagesInput(String(plan.dailyPages));
  }, [plan?.planType, plan?.dailyPages]);

  const handleDateUpdate = async (e) => {
    e.preventDefault();
    setDateUpdatedSuccess(false);
    if (!startDateInput) {
      setStartDateError(language === 'ar' ? 'يرجى اختيار تاريخ البدء.' : 'Please choose a start date.');
      return;
    }
    if (startDateInput < todayStr) {
      setStartDateError(language === 'ar' ? 'لا يمكن أن يكون تاريخ البدء قبل اليوم.' : 'The programme start date cannot be earlier than today.');
      return;
    }

    try {
      setStartDateError('');
      await updateStartDate(startDateInput);
      setDateUpdatedSuccess(true);
      setTimeout(() => setDateUpdatedSuccess(false), 3000);
    } catch (err) {
      setStartDateError(err.message || (language === 'ar' ? 'تعذر تحديث تاريخ البدء.' : 'Could not update the start date.'));
    }
  };

  const handlePlanSave = async () => {
    setPlanMsg('');
    setPlanErr('');

    const nextPlanType = planMode === 'canonical90' ? 'canonical90' : 'custom_pages';
    const nextDaily = nextPlanType === 'custom_pages' ? normalizeDailyPages(dailyPagesInput) : null;
    if (nextPlanType === 'custom_pages' && !nextDaily) {
      setPlanErr(language === 'ar' ? 'أدخل رقماً صحيحاً بين 1 و60.' : 'Enter a valid number between 1 and 60.');
      return;
    }

    const hasProgress = (metrics?.totalSessionsCompleted || 0) > 0;
    const samePlan = nextPlanType === (plan?.planType || 'canonical90') && Number(nextDaily || 0) === Number(plan?.dailyPages || 0);
    if (samePlan) {
      setPlanMsg(language === 'ar' ? 'هذه الخطة مفعّلة بالفعل.' : 'This plan is already active.');
      return;
    }

    let resetProgress = false;
    if (hasProgress) {
      const ok = window.confirm(
        language === 'ar'
          ? 'تغيير الخطة سيعيد ضبط تقدمك الحالي (سجل الجلسات المكتملة). هل تريد المتابعة؟'
          : 'Changing your reading plan will reset your existing progress (completed session logs). Do you want to continue?'
      );
      if (!ok) return;
      resetProgress = true;
    }

    setIsSavingPlan(true);
    try {
      await updatePlan({ planType: nextPlanType, dailyPages: nextDaily, resetProgress });
      setPlanMsg(language === 'ar' ? 'تم تحديث خطة القراءة بنجاح.' : 'Reading plan updated successfully.');
      setTimeout(() => setPlanMsg(''), 3500);
    } catch (err) {
      // Handle server-side confirmation requirement
      if (err?.data?.requiresResetConfirmation && !resetProgress) {
        const ok = window.confirm(
          language === 'ar'
            ? 'تغيير الخطة سيعيد ضبط تقدمك الحالي. هل تريد المتابعة؟'
            : 'Changing your reading plan will reset your existing progress. Continue?'
        );
        if (ok) {
          try {
            await updatePlan({ planType: nextPlanType, dailyPages: nextDaily, resetProgress: true });
            setPlanMsg(language === 'ar' ? 'تم تحديث خطة القراءة بنجاح.' : 'Reading plan updated successfully.');
          } catch (e2) {
            setPlanErr(e2.message || 'Failed to update plan.');
          }
        }
      } else {
        setPlanErr(err.message || (language === 'ar' ? 'تعذر تحديث الخطة.' : 'Failed to update plan.'));
      }
    } finally {
      setIsSavingPlan(false);
    }
  };

  const normalizedDailyPages = normalizeDailyPages(dailyPagesInput);
  const customTotalDays = normalizedDailyPages ? Math.ceil(TOTAL_QURAN_PAGES / normalizedDailyPages) : null;

  const filteredDays = (programDays || []).filter(day => {
    if (filterPhase !== 'all' && day.phase !== parseInt(filterPhase, 10)) return false;
    if (searchDay && !day.dayNumber.toString().includes(searchDay)) return false;
    return true;
  });

  const canShowPhaseFilter = (plan?.planType || 'canonical90') === 'canonical90';

  return (
    <div className="space-y-8 pb-16">
      
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700 shadow-xl text-white">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-white/10 rounded-2xl border border-white/10">
            <SettingsIcon className="w-6 h-6 text-slate-200" />
          </div>
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold">{t('settingsTitle')}</h2>
            <p className="text-slate-300 mt-1 text-sm sm:text-base">{t('settingsDesc')}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Reading Plan */}
        <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-xs lg:col-span-2">
          <div className="flex items-center gap-3 mb-6">
            <BookOpen className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">{language === 'ar' ? 'خطة القراءة' : 'Reading Plan'}</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">{language === 'ar' ? 'الخطة الحالية' : 'Current plan'}</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">{describePlan(plan, language)}</div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">{language === 'ar' ? 'المدة' : 'Duration'}</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">{totalDays || plan?.totalDays || 90} {language === 'ar' ? 'يوماً' : 'days'}</div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">{language === 'ar' ? 'إجمالي الجلسات' : 'Total sessions'}</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">{metrics?.totalSessionsTarget || totalSessions || 0}</div>
            </div>
          </div>

          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-4">
            <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">{language === 'ar' ? 'تغيير الخطة' : 'Change plan'}</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className={`flex items-start gap-2 p-3 rounded-xl border cursor-pointer transition-colors ${planMode === 'custom_pages' ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30' : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'}`}>
                <input type="radio" name="planModeSettings" value="custom_pages" checked={planMode === 'custom_pages'} onChange={() => setPlanMode('custom_pages')} className="mt-0.5 accent-emerald-600" />
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">{language === 'ar' ? 'خطة مرنة (صفحات يومياً)' : 'Flexible plan (pages per day)'}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{language === 'ar' ? 'تحدد الصفحات وتحسب المدة تلقائياً' : 'Choose pages/day; duration is auto-calculated'}</div>
                </div>
              </label>
              <label className={`flex items-start gap-2 p-3 rounded-xl border cursor-pointer transition-colors ${planMode === 'canonical90' ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30' : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'}`}>
                <input type="radio" name="planModeSettings" value="canonical90" checked={planMode === 'canonical90'} onChange={() => setPlanMode('canonical90')} className="mt-0.5 accent-emerald-600" />
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">{language === 'ar' ? 'برنامج 90 يوماً الكلاسيكي' : 'Classic 90-day programme'}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{language === 'ar' ? 'الجدول الأصلي لثبات' : 'The original THABĀT schedule'}</div>
                </div>
              </label>
            </div>

            {planMode === 'custom_pages' && (
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">{language === 'ar' ? 'صفحات يومياً' : 'Pages per day'}</label>
                  <input type="number" min="1" max="60" value={dailyPagesInput} onChange={(e) => setDailyPagesInput(e.target.value)} className="w-28 px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" />
                </div>
                <div className={`text-[11px] rounded-lg px-3 py-2 border ${normalizedDailyPages ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border-rose-200 dark:border-rose-800'}`}>
                  {normalizedDailyPages
                    ? (language === 'ar' ? `604 صفحة ÷ ${normalizedDailyPages} = ${customTotalDays} يوماً` : `604 pages ÷ ${normalizedDailyPages} = ${customTotalDays} days`)
                    : (language === 'ar' ? 'أدخل رقماً بين 1 و60.' : 'Enter a number between 1 and 60.')}
                </div>
              </div>
            )}

            {planErr && <p className="text-sm text-rose-600 dark:text-rose-400 font-medium">{planErr}</p>}
            {planMsg && <p className="text-sm text-emerald-600 dark:text-emerald-400 font-medium">{planMsg}</p>}

            <div className="flex items-center gap-3 flex-wrap">
              <button type="button" onClick={handlePlanSave} disabled={isSavingPlan} className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold text-sm shadow-sm transition-colors">
                {isSavingPlan ? (language === 'ar' ? 'جارٍ الحفظ...' : 'Saving...') : (language === 'ar' ? 'حفظ الخطة' : 'Save plan')}
              </button>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {language === 'ar' ? 'ملاحظة: تغيير الخطة بعد البدء سيعيد ضبط سجل الإنجاز بعد التأكيد.' : 'Note: changing plan after progress starts will reset completion logs after confirmation.'}
              </p>
            </div>
          </div>
        </section>
        
        {/* Profile Information */}
        <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-xs">
          <div className="flex items-center gap-3 mb-6">
            <User className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">{t('profileSettings')}</h3>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 uppercase tracking-wider">{t('fullName')}</label>
              <div className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300 font-medium">
                {currentUser?.fullName || "—"}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 uppercase tracking-wider">{t('emailAddress')}</label>
              <div className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300 font-medium">
                {currentUser?.email || "—"}
              </div>
            </div>
            <div className="pt-2">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-400 text-xs font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{t('hifzDeclaration')} {t('accepted')}</span>
              </div>
            </div>
          </div>
        </section>

        {/* Programme Preferences */}
        <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-xs">
          <div className="flex items-center gap-3 mb-6">
            <Calendar className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">{t('programmePreferences')}</h3>
          </div>

          <div className="space-y-6">
            <form onSubmit={handleDateUpdate}>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                {t('programmeStartDate')}
              </label>
              <div className="flex gap-3">
                <input
                  type="date"
                  value={startDateInput}
                  min={todayStr}
                  onChange={(e) => {
                    setStartDateInput(e.target.value);
                    setStartDateError('');
                    setDateUpdatedSuccess(false);
                  }}
                  className="flex-1 min-w-0 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none text-sm"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-white font-bold text-sm shadow-sm transition-colors flex items-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  {t('save')}
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                {startDateError ? (
                  <span className="text-rose-600 dark:text-rose-400 font-medium">{startDateError}</span>
                ) : (
                  <>
                    {t('currentStartDate')}: <span className="font-medium text-slate-700 dark:text-slate-300">{formatDisplayDate(enrolment?.startDate, language)}</span>
                  </>
                )}
              </p>
              {dateUpdatedSuccess && (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium mt-2 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {t('startDateUpdated')}
                </p>
              )}
            </form>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                {t('languagePreference')}
              </label>
              <button
                onClick={toggleLanguage}
                className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <Globe className="w-5 h-5 text-slate-400" />
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                    {language === 'ar' ? 'العربية (Arabic)' : 'English'}
                  </span>
                </div>
                <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-1 rounded-md">
                  {t('switchTo')}
                </div>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Session Correction / Manual Edit */}
      <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">{t('sessionCorrection')}</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{t('sessionCorrectionDesc')}</p>
          </div>
          
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="number"
                placeholder={t('dayNumber')}
                value={searchDay}
                onChange={(e) => setSearchDay(e.target.value)}
                className="pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm w-28 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
            {canShowPhaseFilter && (
              <select
                value={filterPhase}
                onChange={(e) => setFilterPhase(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none text-slate-700 dark:text-slate-300"
              >
                <option value="all">{t('allPhases')}</option>
                <option value="1">{t('phase1')}</option>
                <option value="2">{t('phase2')}</option>
                <option value="3">{t('phase3')}</option>
                <option value="4">{t('phase4')}</option>
                <option value="5">{t('phase5')}</option>
              </select>
            )}
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-2xl">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-5 py-3 font-semibold">{t('day')}</th>
                <th className="px-5 py-3 font-semibold">{t('target')}</th>
                <th className="px-5 py-3 font-semibold">{language === 'ar' ? 'الجلسة' : 'Session'}</th>
                <th className="px-5 py-3 font-semibold">{t('status')}</th>
                <th className="px-5 py-3 font-semibold text-right">{t('action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredDays.slice(0, 15).map(day => {
                const daySessions = day.sessions || [];
                return daySessions.map((session) => {
                  const record = sessions[session.id];
                  const isDone = record?.isCompleted;
                  const dayUnlocked = isDayUnlocked(day.dayNumber);
                  const scheduledDate = getDayScheduledDate(day.dayNumber);
                  
                  return (
                    <tr key={session.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">
                        {t('day')} {day.dayNumber}
                        {day.phase ? <span className="ml-2 text-[10px] text-slate-400 font-normal">P{day.phase}</span> : null}
                      </td>
                      <td className="px-5 py-3 text-slate-600 dark:text-slate-300">
                        {language === 'ar' ? (day.pageLabelAr || day.juzLabelAr) : (day.pageLabelEn || day.juzLabelEn)}
                      </td>
                      <td className="px-5 py-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                          session.type === 'morning' ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400' :
                          session.type === 'evening' ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-400' :
                          session.type === 'reading' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400' :
                          'bg-teal-100 text-teal-800 dark:bg-teal-900/30 dark:text-teal-400'
                        }`}>
                          {session.type}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        {isDone ? (
                          <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium text-xs">
                            <CheckCircle2 className="w-3.5 h-3.5" /> {t('completedStatus')}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-slate-400 dark:text-slate-500 font-medium text-xs">
                            <div className="w-3.5 h-3.5 rounded-full border-2 border-slate-300 dark:border-slate-600" /> {t('pendingStatus')}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {isDone ? (
                          <button
                            onClick={() => {
                              if (window.confirm(t('confirmUndo'))) {
                                undoSessionComplete(day.dayNumber, session.type);
                              }
                            }}
                            className="text-xs font-semibold text-rose-600 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300 px-2 py-1"
                          >
                            {t('undo')}
                          </button>
                        ) : (
                          <button
                            onClick={() => {
                              if (!dayUnlocked) {
                                alert(language === 'ar'
                                  ? `هذا اليوم مجدول بتاريخ ${formatDisplayDate(scheduledDate, language)}. لا يمكن تعليمه إلا في ذلك اليوم أو بعده.`
                                  : `This day is scheduled for ${formatDisplayDate(scheduledDate, language)}. You can only mark it on or after that date.`);
                                return;
                              }
                              markSessionComplete(day.dayNumber, session.type);
                            }}
                            disabled={!dayUnlocked}
                            title={!dayUnlocked ? (language === 'ar' ? `يفتح في ${formatDisplayDate(scheduledDate, language)}` : `Unlocks on ${formatDisplayDate(scheduledDate, language)}`) : undefined}
                            className={`text-xs font-semibold px-2 py-1 ${dayUnlocked ? 'text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300' : 'text-slate-400 dark:text-slate-600 cursor-not-allowed'}`}
                          >
                            {t('markDone')}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                });
              })}
              {filteredDays.length === 0 && (
                <tr>
                  <td colSpan="5" className="px-5 py-8 text-center text-slate-500 dark:text-slate-400">
                    No days found matching your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {filteredDays.length > 15 && (
            <div className="p-3 text-center border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500">
              Showing first 15 matching days. Refine search to see others.
            </div>
          )}
        </div>
      </section>

      {/* Support Section */}
      <SupportSection />

    </div>
  );
}
