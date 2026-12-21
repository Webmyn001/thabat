import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { useAuth, API_BASE } from './AuthContext';
import {
  addDays,
  formatDate,
  calculateScheduleMetrics,
  getProgramMeta,
  getPlanConfig,
  DEFAULT_DAILY_PAGES,
  DEFAULT_REPETITIONS_PER_PAGE,
} from '../utils/scheduleEngine.js';

const DEFAULT_PLAN = {
  planType: 'custom_pages',
  dailyPages: DEFAULT_DAILY_PAGES,
  repetitionsPerPage: DEFAULT_REPETITIONS_PER_PAGE,
  sessionsPerDay: 2,
};

const ProgramContext = createContext(null);

export function ProgramProvider({ children }) {
  const { token, isAuthenticated } = useAuth();

  const [sessions, setSessions] = useState({});
  const [enrolment, setEnrolment] = useState(null);
  const [programDays, setProgramDays] = useState(getProgramMeta(DEFAULT_PLAN).days);
  const [plan, setPlan] = useState(getPlanConfig(DEFAULT_PLAN));
  const [dailyInspiration, setDailyInspiration] = useState(null);
  const [customDayNotes, setCustomDayNotes] = useState({});
  const [isLoadingProgram, setIsLoadingProgram] = useState(true);
  const [currentDateStr, setCurrentDateStr] = useState(formatDate(new Date()));

  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('thabat_theme');
      if (saved) return saved === 'dark';
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('thabat_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('thabat_theme', 'light');
    }
  }, [darkMode]);

  const fetchDailyInspiration = useCallback(async () => {
    const FALLBACKS = [
      { category: 'hadith', arabicText: 'إِنَّمَا الْأَعْمَالُ بِالنِّيَّاتِ', englishText: 'Actions are judged by intentions.', sourceReference: 'Sahih al-Bukhari 1; Sahih Muslim 1907', attribution: 'Prophet Muhammad ﷺ' },
      { category: 'quran', arabicText: 'وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا', englishText: 'And recite the Qur’an with measured recitation.', sourceReference: "Surah Al-Muzzammil 73:4", attribution: 'Qur’an' },
      { category: 'hadith', arabicText: 'خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ', englishText: 'The best of you are those who learn the Qur’an and teach it.', sourceReference: 'Sahih al-Bukhari 5027', attribution: 'Prophet Muhammad ﷺ' },
    ];
    const pickFallback = () => {
      const d = new Date();
      const key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
      let sum = 0;
      for (let i = 0; i < key.length; i++) sum += key.charCodeAt(i);
      return FALLBACKS[sum % FALLBACKS.length];
    };
    try {
      const res = await fetch(`${API_BASE}/inspirations/daily`);
      if (res.ok) {
        const data = await res.json();
        if (data?.reminder?.arabicText && data.reminder.englishText) {
          setDailyInspiration(data.reminder);
          return;
        }
      }
    } catch (err) {
      console.warn("Could not fetch daily inspiration from server:", err);
    }
    setDailyInspiration((prev) => prev || pickFallback());
  }, []);

  useEffect(() => {
    fetchDailyInspiration();
  }, [fetchDailyInspiration]);

  const applyProgramPayload = useCallback((data) => {
    if (!data) return;
    if (data.sessions) setSessions(data.sessions || {});
    if (data.enrolment) setEnrolment(data.enrolment || null);
    if (data.todayDateStr) setCurrentDateStr(data.todayDateStr);

    const nextPlan = getPlanConfig(data.plan || data.enrolment || DEFAULT_PLAN);
    setPlan(nextPlan);

    if (Array.isArray(data.programDays) && data.programDays.length > 0) {
      setProgramDays(data.programDays);
    } else {
      setProgramDays(getProgramMeta(nextPlan).days);
    }
  }, []);

  const fetchProgramStatus = useCallback(async () => {
    if (!token || !isAuthenticated) {
      setIsLoadingProgram(false);
      setSessions({});
      setEnrolment(null);
      setProgramDays(getProgramMeta(DEFAULT_PLAN).days);
      setPlan(getPlanConfig(DEFAULT_PLAN));
      return;
    }

    try {
      setIsLoadingProgram(true);
      const res = await fetch(`${API_BASE}/program/status`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (res.ok) {
        const data = await res.json();
        applyProgramPayload(data);
      }
    } catch (err) {
      console.error("Error loading program status:", err);
    } finally {
      setIsLoadingProgram(false);
    }
  }, [token, isAuthenticated, applyProgramPayload]);

  useEffect(() => {
    fetchProgramStatus();
  }, [fetchProgramStatus]);

  const startDate = enrolment?.startDate || formatDate(new Date());
  const metrics = useMemo(() => {
    return calculateScheduleMetrics(startDate, sessions, currentDateStr, plan);
  }, [startDate, sessions, currentDateStr, plan]);

  const activeDay = metrics.activeDay || programDays[0] || null;
  const totalDays = programDays.length || plan.totalDays || 0;
  const totalSessions = programDays.reduce((sum, d) => sum + (d.sessions?.length || 0), 0);

  const getDayScheduledDate = useCallback((dayNumber) => {
    const safeDayNumber = Math.min(totalDays, Math.max(1, Number(dayNumber) || 1));
    return addDays(startDate, safeDayNumber - 1);
  }, [startDate, totalDays]);

  const isDayUnlocked = useCallback((dayNumber) => {
    return getDayScheduledDate(dayNumber) <= currentDateStr;
  }, [getDayScheduledDate, currentDateStr]);

  const markSessionComplete = async (dayNumber, sessionType, dateOverride) => {
    const scheduledDate = getDayScheduledDate(dayNumber);
    if (scheduledDate > currentDateStr) {
      throw new Error(
        `This reading day is scheduled for ${scheduledDate}. You can only mark it on or after that date.`
      );
    }

    const sessionId = `d${dayNumber}_${sessionType}`;
    const now = new Date();
    const effectiveDate = dateOverride || formatDate(now);

    setSessions(prev => ({
      ...prev,
      [sessionId]: {
        isCompleted: true,
        completedAt: now.toISOString(),
        completedDate: effectiveDate
      }
    }));

    if (token) {
      try {
        const res = await fetch(`${API_BASE}/program/complete-session`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ dayNumber, sessionType, dateOverride: effectiveDate })
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          fetchProgramStatus();
          throw new Error(errData.error || "Failed to confirm session on server.");
        }

        const data = await res.json();
        if (data.sessions) setSessions(data.sessions);
      } catch (err) {
        fetchProgramStatus();
        throw err;
      }
    }
  };

  const undoSessionComplete = async (dayNumber, sessionType) => {
    const sessionId = `d${dayNumber}_${sessionType}`;

    setSessions(prev => {
      const copy = { ...prev };
      delete copy[sessionId];
      return copy;
    });

    if (token) {
      try {
        const res = await fetch(`${API_BASE}/program/undo-session`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ dayNumber, sessionType })
        });
        if (res.ok) {
          const data = await res.json();
          if (data.sessions) setSessions(data.sessions);
        }
      } catch (err) {
        fetchProgramStatus();
      }
    }
  };

  const updateStartDate = async (newStartDate) => {
    if (!newStartDate) return;

    if (token) {
      const res = await fetch(`${API_BASE}/program/update-start-date`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ startDate: newStartDate })
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to update the programme start date.');
      }
      setEnrolment(prev => ({ ...(prev || {}), startDate: newStartDate }));
      fetchProgramStatus();
    } else {
      setEnrolment(prev => ({ ...(prev || {}), startDate: newStartDate }));
    }
  };

  const updatePlan = async ({ planType = 'custom_pages', dailyPages, repetitionsPerPage, startPage, endPage, startDate, resetProgress = false }) => {
    if (!token) throw new Error('You must be signed in to update your plan.');
    const res = await fetch(`${API_BASE}/program/update-plan`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ planType, dailyPages, repetitionsPerPage, startPage, endPage, startDate, resetProgress })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const error = new Error(data.error || 'Failed to update reading plan.');
      error.status = res.status;
      error.data = data;
      throw error;
    }
    applyProgramPayload(data);
    return data;
  };

  const startNewPlan = async ({ dailyPages, repetitionsPerPage, startPage, endPage, startDate }) => {
    if (!token) throw new Error('You must be signed in to start a new plan.');
    const res = await fetch(`${API_BASE}/program/start-new-plan`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ dailyPages, repetitionsPerPage, startPage, endPage, startDate })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Failed to start a new plan.');
    }
    applyProgramPayload(data);
    return data;
  };

  const toggleDarkMode = () => {
    setDarkMode(prev => !prev);
  };

  const setDayNote = (dateStr, note) => {
    setCustomDayNotes(prev => ({
      ...prev,
      [dateStr]: note
    }));
  };

  return (
    <ProgramContext.Provider
      value={{
        isLoadingProgram,
        enrolment,
        sessions,
        programDays,
        plan,
        customDayNotes,
        darkMode,
        currentDateStr,
        metrics,
        activeDay,
        startDate,
        totalDays,
        totalSessions,
        getDayScheduledDate,
        isDayUnlocked,
        dailyInspiration,
        markSessionComplete,
        undoSessionComplete,
        updateStartDate,
        updatePlan,
        startNewPlan,
        setDayNote,
        toggleDarkMode,
        fetchProgramStatus,
        fetchDailyInspiration
      }}
    >
      {children}
    </ProgramContext.Provider>
  );
}

export function useProgram() {
  const context = useContext(ProgramContext);
  if (!context) {
    throw new Error('useProgram must be used within a ProgramProvider');
  }
  return context;
}
