import React, { useState } from 'react';
import { Sparkles, CheckCircle2, ArrowRight } from 'lucide-react';
import { useProgram } from '../context/ProgramContext';
import { formatDate } from '../utils/scheduleEngine';

export default function WelcomeModal() {
  const { userProfile, programConfig, initializeProgram } = useProgram();
  const todayStr = formatDate(new Date());
  const [selectedDate, setSelectedDate] = useState(programConfig.startDate || todayStr);
  const [dateError, setDateError] = useState('');

  if (programConfig.isInitialized) return null;

  const handleStart = (e) => {
    e.preventDefault();
    if (!selectedDate) {
      setDateError('Please choose a start date.');
      return;
    }
    if (selectedDate < todayStr) {
      setDateError('The programme start date cannot be earlier than today.');
      return;
    }
    setDateError('');
    initializeProgram(selectedDate);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-8">

        <div className="bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-800 text-white p-6 sm:p-8 relative overflow-hidden">
          <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-white/5 rounded-full blur-2xl pointer-events-none" />

          <div className="flex items-center gap-2 text-emerald-300 text-sm font-semibold tracking-wide uppercase mb-2">
            <Sparkles className="w-4 h-4" />
            <span>Welcome • أهلاً وسهلاً</span>
          </div>

          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Assalamu alaykum, {userProfile.name}
          </h2>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xl sm:text-2xl font-bold font-arabic text-emerald-200">
              ثبات ضبط — الدقة والإتقان والسيطرة في الحفظ
            </span>
          </div>

          <p className="mt-3 text-emerald-100/90 text-sm sm:text-base leading-relaxed">
            Welcome to Thabat Dhabt. Choose a pace that fits you, read with consistency, and build precision, accuracy, and control in your memorisation.
          </p>
        </div>

        <div className="p-6 sm:p-8 space-y-6">

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-800/50">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-xs font-semibold mb-2">
                <span>Your Daily Plan</span>
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Choose pages & Tikrar
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                Select how many pages you will read each day (1–60) and how many times you will repeat each page (Tikrar, 1–20). Your plan duration is calculated automatically from the 604-page Mushaf.
              </p>
              <div className="mt-2 text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                • Personal pace • 604-page Mushaf
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-100 dark:border-teal-800/50">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-teal-600 text-white text-xs font-semibold mb-2">
                <span>Every Day</span>
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Morning & evening sessions
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                Each day has a morning session and an evening session. Mark each session complete to build consistency and see your progress over time.
              </p>
              <div className="mt-2 text-[11px] font-medium text-teal-800 dark:text-teal-300">
                • 2 sessions per day • Consistency tracking
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
            <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Consistency, not pressure</span>
            </div>
            <p className="leading-relaxed">
              Your consistency score is based on completed sessions ÷ expected sessions to date. Missed sessions are recorded honestly, and you can keep going with your plan.
            </p>
          </div>

          <form onSubmit={handleStart} className="space-y-4 pt-2">
            <div>
              <label htmlFor="startDate" className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                Select Programme Start Date:
              </label>
              <div className="relative">
                <input
                  type="date"
                  id="startDate"
                  value={selectedDate}
                  min={todayStr}
                  onChange={(e) => {
                    setSelectedDate(e.target.value);
                    if (dateError) setDateError('');
                  }}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all"
                  required
                />
              </div>
              {dateError ? (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1.5 font-medium">{dateError}</p>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                  You can start today or choose any upcoming date. Past dates cannot be selected.
                </p>
              )}
            </div>

            <button
              type="submit"
              className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-600 hover:from-emerald-800 hover:to-teal-700 text-white font-bold text-base shadow-lg shadow-emerald-700/25 flex items-center justify-center gap-2 group transition-all"
            >
              <span>Begin My Reading Plan</span>
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </button>
          </form>

        </div>
      </div>
    </div>
  );
}
