import React, { useEffect, useState } from 'react';
import { AlertCircle, Award, BarChart3, Flame, Trophy, Users } from 'lucide-react';
import { API_BASE, useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export default function LeaderboardPage() {
  const { token, currentUser } = useAuth();
  const { t, language } = useLanguage();
  const [entries, setEntries] = useState([]);
  const [updatedAt, setUpdatedAt] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    setError('');

    fetch(`${API_BASE}/program/leaderboard`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Failed to load leaderboard.');
        return data;
      })
      .then((data) => {
        if (cancelled) return;
        setEntries(Array.isArray(data.leaderboard) ? data.leaderboard : []);
        setUpdatedAt(data.updatedAt || '');
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Failed to load leaderboard.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [token]);

  const rankBadge = (rank) => {
    if (rank === 1) return 'bg-amber-400 text-amber-950';
    if (rank === 2) return 'bg-slate-300 text-slate-800';
    if (rank === 3) return 'bg-orange-300 text-orange-950';
    return 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300';
  };

  return (
    <div className="space-y-8 pb-16">
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-emerald-800 via-emerald-900 to-teal-950 border border-emerald-700 shadow-xl text-white">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-white/10 rounded-2xl border border-white/10">
            <Trophy className="w-6 h-6 text-amber-300" />
          </div>
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold">{t('leaderboardTitle')}</h2>
            <p className="text-emerald-100 mt-1 text-sm sm:text-base">{t('leaderboardDesc')}</p>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm flex items-start gap-2">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-xs">
        <div className="flex items-center justify-between gap-3 flex-wrap mb-5">
          <div className="flex items-center gap-3">
            <Users className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              {t('leaderboardTitle')}
            </h3>
          </div>
          {updatedAt && (
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {language === 'ar' ? 'آخر تحديث' : 'Updated'}: {new Date(updatedAt).toLocaleString()}
            </span>
          )}
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
            <BarChart3 className="w-6 h-6 animate-pulse text-emerald-600" />
            <span className="text-xs font-medium">
              {language === 'ar' ? 'جارٍ تحميل الترتيب...' : 'Loading leaderboard...'}
            </span>
          </div>
        ) : entries.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            {t('leaderboardEmpty')}
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-2xl">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3 font-semibold">{t('leaderboardRank')}</th>
                  <th className="px-4 py-3 font-semibold">{t('leaderboardParticipant')}</th>
                  <th className="px-4 py-3 font-semibold">{t('leaderboardDaily')}</th>
                  <th className="px-4 py-3 font-semibold">{t('leaderboardRepetitions')}</th>
                  <th className="px-4 py-3 font-semibold">{t('leaderboardSessions')}</th>
                  <th className="px-4 py-3 font-semibold">{t('leaderboardConsistency')}</th>
                  <th className="px-4 py-3 font-semibold">{t('streak')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {entries.map((entry) => {
                  const isMe = currentUser && (
                    entry.userId === currentUser.id || entry.userId === currentUser._id
                  );
                  const consistency = Math.max(0, Math.min(100, Number(entry.consistencyPercent) || 0));
                  return (
                    <tr
                      key={entry.userId}
                      className={`transition-colors ${isMe ? 'bg-emerald-50/70 dark:bg-emerald-950/30' : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/40'}`}
                    >
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center justify-center w-8 h-8 rounded-xl text-xs font-black ${rankBadge(entry.rank)}`}>
                          {entry.rank}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          {entry.rank === 1 && <Award className="w-4 h-4 text-amber-500" />}
                          <span className="truncate max-w-[180px]">{entry.fullName}</span>
                        </div>
                        {isMe && (
                          <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            {language === 'ar' ? 'أنت' : 'You'}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        {entry.dailyPages || 0}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        {entry.repetitionsPerPage || 0}×
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {entry.completedSessions || 0} / {entry.expectedSessionsToDate || 0}
                      </td>
                      <td className="px-4 py-3 min-w-[150px]">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-emerald-500"
                              style={{ width: `${consistency}%` }}
                            />
                          </div>
                          <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 w-10 text-right">
                            {consistency}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 dark:text-amber-300">
                          <Flame className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                          {entry.currentStreak || 0}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="mt-4 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
          {t('leaderboardNote')}
        </p>
      </section>
    </div>
  );
}
