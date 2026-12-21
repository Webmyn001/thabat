/**
 * THABĀT – Schedule Engine
 *
 * The active plan is always custom_pages: the participant chooses pages/day and
 * repetitions/page, and the duration is derived from the 604-page Mushaf.
 * Legacy canonical90 records are mapped to the active plan internally so the
 * retired schedule is never shown to a participant.
 *
 * Each plan day is split into a morning and an evening session. The
 * Mushaf reader expands every assigned page into `repetitionsPerPage` steps so
 * the user sees "1st time, 2nd time..." before moving to the next page.
 *
 * The Qur'an is 604 pages in the standard Madani (Uthmani) mushaf.
 */

import { QURAN_JUZ } from '../data/quranData.js';

export const TOTAL_QURAN_PAGES = 604;
export const DEFAULT_DAILY_PAGES = 10;
export const MIN_DAILY_PAGES = 1;
export const MAX_DAILY_PAGES = 60;
export const DEFAULT_REPETITIONS_PER_PAGE = 5;
export const MIN_REPETITIONS_PER_PAGE = 1;
export const MAX_REPETITIONS_PER_PAGE = 20;
export const DEFAULT_PLAN_DAYS = Math.ceil(TOTAL_QURAN_PAGES / DEFAULT_DAILY_PAGES);
export const DEFAULT_CERTIFICATE_SESSIONS = DEFAULT_PLAN_DAYS * 2;

// Standard Madani mushaf: starting page for each juz (1-indexed)
export const JUZ_START_PAGES = [
  1, 22, 42, 62, 82, 102, 121, 142, 162, 182,
  201, 222, 242, 262, 282, 302, 322, 342, 362, 382,
  402, 422, 442, 462, 482, 502, 522, 542, 562, 582
];

export function getJuzForPage(page) {
  const p = Math.max(1, Math.min(TOTAL_QURAN_PAGES, Number(page) || 1));
  for (let i = JUZ_START_PAGES.length - 1; i >= 0; i--) {
    if (p >= JUZ_START_PAGES[i]) return i + 1;
  }
  return 1;
}

export function getJuzRangeForPages(startPage, endPage) {
  const startJuz = getJuzForPage(startPage);
  const endJuz = getJuzForPage(endPage);
  const list = [];
  for (let j = startJuz; j <= endJuz; j++) list.push(j);
  return list;
}

export function getPageRangeForJuz(juzNumber) {
  const idx = Math.max(1, Math.min(30, Number(juzNumber) || 1)) - 1;
  const start = JUZ_START_PAGES[idx];
  const end = idx < 29 ? JUZ_START_PAGES[idx + 1] - 1 : TOTAL_QURAN_PAGES;
  return { start, end };
}

export function formatPageRange(startPage, endPage, lang = 'en') {
  if (startPage === endPage) {
    return lang === 'ar' ? `صفحة ${startPage}` : `Page ${startPage}`;
  }
  return lang === 'ar' ? `الصفحات ${startPage}–${endPage}` : `Pages ${startPage}–${endPage}`;
}

export function normalizeDailyPages(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const int = Math.round(n);
  if (int < MIN_DAILY_PAGES || int > MAX_DAILY_PAGES) return null;
  return int;
}

export function normalizeRepetitionsPerPage(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const int = Math.round(n);
  if (int < MIN_REPETITIONS_PER_PAGE || int > MAX_REPETITIONS_PER_PAGE) return null;
  return int;
}

export function normalizeMushafPage(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const int = Math.round(n);
  if (int < 1 || int > TOTAL_QURAN_PAGES) return null;
  return int;
}

export function normalizePageRange(startPage, endPage) {
  const start = normalizeMushafPage(startPage) ?? 1;
  const end = normalizeMushafPage(endPage) ?? TOTAL_QURAN_PAGES;
  if (start > end) return { startPage: end, endPage: start };
  return { startPage: start, endPage: end };
}

export function formatRepetitionLabel(repetition, lang = 'en') {
  const n = Math.max(1, Number(repetition) || 1);
  if (lang === 'ar') {
    const arabicOrdinals = ['الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة', 'السابعة', 'الثامنة', 'التاسعة', 'العاشرة'];
    return `المرة ${arabicOrdinals[n - 1] || n}`;
  }
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th time`;
  const suffix = n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th';
  return `${n}${suffix} time`;
}

export function getPlanConfig(enrolmentOrPlan = {}) {
  // Even a stored legacy plan is resolved to the active flexible plan. This
  // keeps old accounts working without ever rendering the retired schedule.
  const dailyPages = normalizeDailyPages(enrolmentOrPlan?.dailyPages) || DEFAULT_DAILY_PAGES;
  const repetitionsPerPage = normalizeRepetitionsPerPage(enrolmentOrPlan?.repetitionsPerPage)
    || DEFAULT_REPETITIONS_PER_PAGE;
  const range = normalizePageRange(enrolmentOrPlan?.startPage, enrolmentOrPlan?.endPage);
  const startPage = range.startPage;
  const endPage = range.endPage;
  const totalPages = (endPage - startPage + 1);
  const totalDays = Math.max(1, Math.ceil(totalPages / dailyPages));

  return {
    planType: 'custom_pages',
    dailyPages,
    repetitionsPerPage,
    sessionsPerDay: 2,
    startPage,
    endPage,
    totalDays,
    totalPages,
  };
}

export function describePlan(plan, lang = 'en') {
  const cfg = getPlanConfig(plan);
  const range = (cfg.startPage === 1 && cfg.endPage === TOTAL_QURAN_PAGES)
    ? ''
    : (lang === 'ar' ? `، من صفحة ${cfg.startPage} إلى ${cfg.endPage}` : `, pages ${cfg.startPage}-${cfg.endPage}`);
  if (lang === 'ar') {
    return `خطة مرنة: ${cfg.dailyPages} صفحة يوميًا، صباحًا ومساءً، مع ${cfg.repetitionsPerPage} تكرار لكل صفحة (${cfg.totalDays} يومًا${range})`;
  }
  return `Flexible plan: ${cfg.dailyPages} page${cfg.dailyPages === 1 ? '' : 's'}/day, morning + evening, ${cfg.repetitionsPerPage} repetition${cfg.repetitionsPerPage === 1 ? '' : 's'} per page (${cfg.totalDays} days${range})`;
}

function buildCustomPagesProgram(dailyPagesInput, repetitionsInput, startPageInput = 1, endPageInput = TOTAL_QURAN_PAGES) {
  const pagesPerDay = normalizeDailyPages(dailyPagesInput) || DEFAULT_DAILY_PAGES;
  const repetitionsPerPage = normalizeRepetitionsPerPage(repetitionsInput) || DEFAULT_REPETITIONS_PER_PAGE;
  const range = normalizePageRange(startPageInput, endPageInput);
  const planStart = range.startPage;
  const planEnd = range.endPage;
  const totalPlanPages = (planEnd - planStart + 1);
  const totalDays = Math.max(1, Math.ceil(totalPlanPages / pagesPerDay));
  const days = [];

  const buildSession = (dayNumber, type, startPage, endPage) => {
    const pageCount = Math.max(1, endPage - startPage + 1);
    const assignedPages = [];
    for (let p = startPage; p <= endPage; p++) assignedPages.push(p);
    const juzList = getJuzRangeForPages(startPage, endPage);
    const juzLabelEn = juzList.length === 1 ? `Juz ${juzList[0]}` : `Juz ${juzList[0]}–${juzList[juzList.length - 1]}`;
    const juzLabelAr = juzList.length === 1 ? `الجزء ${juzList[0]}` : `الأجزاء ${juzList[0]}–${juzList[juzList.length - 1]}`;
    const pageLabelEn = formatPageRange(startPage, endPage, 'en');
    const pageLabelAr = formatPageRange(startPage, endPage, 'ar');
    const isMorning = type === 'morning';

    return {
      id: `d${dayNumber}_${type}`,
      dayNumber,
      type,
      titleEn: isMorning
        ? `Morning Reading (${pageCount} page${pageCount === 1 ? '' : 's'} × ${repetitionsPerPage})`
        : `Evening Tikrar (${pageCount} page${pageCount === 1 ? '' : 's'} × ${repetitionsPerPage})`,
      titleAr: isMorning
        ? `ورد الصباح (${pageCount} صفحة × ${repetitionsPerPage})`
        : `تكرار المساء (${pageCount} صفحة × ${repetitionsPerPage})`,
      assignedJuz: juzList,
      juzLabelEn,
      juzLabelAr,
      assignedPages,
      startPage,
      endPage,
      pageCount,
      pageLabelEn,
      pageLabelAr,
      repetitionsPerPage,
      stepCount: pageCount * repetitionsPerPage,
    };
  };

  for (let dayNumber = 1; dayNumber <= totalDays; dayNumber++) {
    const dayStart = planStart + (dayNumber - 1) * pagesPerDay;
    const dayEnd = Math.min(planStart + (dayNumber * pagesPerDay) - 1, planEnd);
    const dayPageCount = dayEnd - dayStart + 1;
    const morningCount = Math.ceil(dayPageCount / 2);
    const morningEnd = dayStart + morningCount - 1;
    // A one-page day still gets two sessions; the evening session reviews the
    // same page so the morning/evening discipline is preserved.
    const eveningStart = dayPageCount > 1 ? morningEnd + 1 : dayStart;

    const morningSession = buildSession(dayNumber, 'morning', dayStart, morningEnd);
    const eveningSession = buildSession(dayNumber, 'evening', eveningStart, dayEnd);

    const assignedPages = [];
    for (let p = dayStart; p <= dayEnd; p++) assignedPages.push(p);
    const juzList = getJuzRangeForPages(dayStart, dayEnd);
    const juzLabelEn = juzList.length === 1 ? `Juz ${juzList[0]}` : `Juz ${juzList[0]}–${juzList[juzList.length - 1]}`;
    const juzLabelAr = juzList.length === 1 ? `الجزء ${juzList[0]}` : `الأجزاء ${juzList[0]}–${juzList[juzList.length - 1]}`;
    const pageLabelEn = formatPageRange(dayStart, dayEnd, 'en');
    const pageLabelAr = formatPageRange(dayStart, dayEnd, 'ar');

    days.push({
      dayNumber,
      phase: 1,
      phaseTitleEn: `Flexible reading plan (${pagesPerDay} pages/day × ${repetitionsPerPage} repetitions)`,
      phaseTitleAr: `خطة قراءة مرنة (${pagesPerDay} صفحة يوميًا × ${repetitionsPerPage} تكرار)`,
      phaseShortEn: 'Reading Plan',
      phaseShortAr: 'خطة القراءة',
      cycleNumber: 1,
      totalCyclesInPhase: 1,
      dayInCycle: dayNumber,
      cycleLength: totalDays,
      isFlexiblePlan: true,
      assignedJuz: juzList,
      juzLabelEn,
      juzLabelAr,
      assignedPages,
      startPage: dayStart,
      endPage: dayEnd,
      pageCount: dayPageCount,
      pageLabelEn,
      pageLabelAr,
      repetitionsPerPage,
      sessions: [morningSession, eveningSession],
    });
  }

  return days;
}

export function getProgramDays(planOrEnrolment) {
  const cfg = getPlanConfig(planOrEnrolment);
  return buildCustomPagesProgram(cfg.dailyPages, cfg.repetitionsPerPage, cfg.startPage, cfg.endPage);
}

export function getAllSessions(planOrEnrolment) {
  return getProgramDays(planOrEnrolment).flatMap(d => d.sessions);
}

export function getProgramMeta(planOrEnrolment) {
  const cfg = getPlanConfig(planOrEnrolment);
  const days = getProgramDays(cfg);
  const sessions = days.flatMap(d => d.sessions);
  return {
    ...cfg,
    days,
    sessions,
    totalSessions: sessions.length,
    totalDays: days.length,
  };
}

export function formatDate(date) {
  if (!date) return "";
  const d = new Date(date);
  if (isNaN(d.getTime())) return "";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + days);
  return formatDate(date);
}

export function diffDays(date1Str, date2Str) {
  const [y1, m1, d1] = date1Str.split('-').map(Number);
  const [y2, m2, d2] = date2Str.split('-').map(Number);
  const dt1 = new Date(y1, m1 - 1, d1);
  const dt2 = new Date(y2, m2 - 1, d2);
  const diffTime = dt2.getTime() - dt1.getTime();
  return Math.round(diffTime / (1000 * 60 * 60 * 24));
}

export function formatDisplayDate(dateStr, lang = 'en') {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const locale = lang === 'ar' ? 'ar-SA' : 'en-GB';
  return date.toLocaleDateString(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

export function formatCertificateDate(dateStr, lang = 'en') {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split('-').map(Number);
  const locale = lang === 'ar' ? 'ar-SA' : 'en-GB';
  return new Date(y, m - 1, d).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

export function getJuzDetails(juzNumbers) {
  return juzNumbers.map(num => {
    return QURAN_JUZ.find(j => j.juz === num) || {
      juz: num,
      name: `Juz ${num}`,
      arabic: "",
      verseStartAr: "",
      surahs: ""
    };
  });
}

/**
 * Calculate completion score & honour grade for certificate.
 * If target arguments are omitted, the active default flexible plan is used.
 */
export function calculateCertificateScore(totalCompletedSessions, missedDaysCount, totalSessionsTarget = DEFAULT_CERTIFICATE_SESSIONS, totalDays = DEFAULT_PLAN_DAYS) {
  const target = Math.max(1, Number(totalSessionsTarget) || DEFAULT_CERTIFICATE_SESSIONS);
  const planDays = Math.max(1, Number(totalDays) || DEFAULT_PLAN_DAYS);
  const isEligible = totalCompletedSessions >= target;
  if (!isEligible) {
    return {
      isEligible: false,
      scorePercent: 0,
      gradeTitleEn: "Incomplete",
      gradeTitleAr: "غير مكتمل"
    };
  }

  // Consistency penalty scales to the participant's plan length.
  const penaltyPerMiss = 1.5 * (DEFAULT_PLAN_DAYS / planDays);
  let score = 100 - (missedDaysCount * penaltyPerMiss);
  score = Math.max(75, Math.min(100, Math.round(score)));

  let gradeTitleEn = "Distinction with Highest Honours";
  let gradeTitleAr = "ممتاز مع مرتبة الشرف العليا";

  if (missedDaysCount === 0) {
    gradeTitleEn = "Distinction with Highest Honours (Zero Missed Days)";
    gradeTitleAr = "ممتاز مع مرتبة الشرف العليا (بلا يوم فائت)";
  } else if (missedDaysCount <= Math.max(3, Math.round(planDays * 0.03))) {
    gradeTitleEn = "Distinction";
    gradeTitleAr = "ممتاز";
  } else if (missedDaysCount <= Math.max(7, Math.round(planDays * 0.08))) {
    gradeTitleEn = "Very Good";
    gradeTitleAr = "جيد جداً";
  } else if (missedDaysCount <= Math.max(14, Math.round(planDays * 0.16))) {
    gradeTitleEn = "Good";
    gradeTitleAr = "جيد";
  } else {
    gradeTitleEn = "Satisfactory Completion";
    gradeTitleAr = "مقبول";
  }

  return {
    isEligible: true,
    scorePercent: score,
    gradeTitleEn,
    gradeTitleAr
  };
}

/**
 * Full schedule metrics calculation.
 * planOrEnrolment is optional (defaults to the active flexible plan).
 */
export function calculateScheduleMetrics(startDateStr, sessionsMap = {}, todayDateStr = formatDate(new Date()), planOrEnrolment = null) {
  if (!startDateStr) {
    startDateStr = todayDateStr;
  }

  const meta = getProgramMeta(planOrEnrolment || {
    planType: 'custom_pages',
    dailyPages: DEFAULT_DAILY_PAGES,
    repetitionsPerPage: DEFAULT_REPETITIONS_PER_PAGE,
  });
  const programDays = meta.days;
  const totalDays = meta.totalDays;
  const totalSessionsTarget = meta.totalSessions;

  let totalSessionsCompleted = 0;
  let fullyCompletedDays = 0;
  let partiallyCompletedDays = 0;
  let phase1SessionsCompleted = 0;
  let phase2SessionsCompleted = 0;
  let phase3SessionsCompleted = 0;
  let phase4SessionsCompleted = 0;
  let phase5SessionsCompleted = 0;

  const calendarActivity = {};

  programDays.forEach(day => {
    let dayCompletedCount = 0;
    day.sessions.forEach(sess => {
      const record = sessionsMap[sess.id];
      if (record && record.isCompleted) {
        totalSessionsCompleted++;
        dayCompletedCount++;
        if (day.phase === 1) phase1SessionsCompleted++;
        else if (day.phase === 2) phase2SessionsCompleted++;
        else if (day.phase === 3) phase3SessionsCompleted++;
        else if (day.phase === 4) phase4SessionsCompleted++;
        else if (day.phase === 5) phase5SessionsCompleted++;

        const cDate = record.completedDate || (record.completedAt ? formatDate(new Date(record.completedAt)) : null);
        if (cDate) {
          calendarActivity[cDate] = (calendarActivity[cDate] || 0) + 1;
        }
      }
    });

    if (dayCompletedCount === day.sessions.length) {
      fullyCompletedDays++;
    } else if (dayCompletedCount > 0) {
      partiallyCompletedDays++;
    }
  });

  // Find active programme day (earliest day with any incomplete session)
  let activeDay = programDays.find(day => {
    return day.sessions.some(sess => !sessionsMap[sess.id]?.isCompleted);
  });

  const isAllCompleted = !activeDay;
  if (!activeDay) {
    activeDay = programDays[programDays.length - 1];
  }

  // Elapsed calendar days
  const elapsedDaysSinceStart = Math.max(0, diffDays(startDateStr, todayDateStr));
  const sessionsPerDay = Math.max(1, Number(meta.sessionsPerDay) || 2);
  const elapsedCalendarDays = todayDateStr < startDateStr ? 0 : elapsedDaysSinceStart + 1;
  const expectedSessionsToDate = Math.min(totalSessionsTarget, elapsedCalendarDays * sessionsPerDay);
  let missedDaysCount = 0;
  const calendarDaysLog = [];

  for (let i = 0; i <= elapsedDaysSinceStart; i++) {
    const curDate = addDays(startDateStr, i);
    const activityCount = calendarActivity[curDate] || 0;
    const isPast = curDate < todayDateStr;
    const isToday = curDate === todayDateStr;

    let status = "upcoming";
    if (isPast) {
      if (activityCount === 0) {
        status = "missed";
        missedDaysCount++;
      } else {
        status = activityCount >= (programDays[0]?.sessions.length || 1) ? "completed" : "partial";
      }
    } else if (isToday) {
      if (activityCount >= (programDays[0]?.sessions.length || 1)) {
        status = "completed";
      } else if (activityCount >= 1) {
        status = "partial";
      } else {
        status = "active_today";
      }
    }

    calendarDaysLog.push({
      date: curDate,
      activityCount,
      status,
      isToday,
      isPast
    });
  }

  const originalDeadline = addDays(startDateStr, Math.max(0, totalDays - 1));
  const remainingProgrammeDays = Math.max(0, totalDays - fullyCompletedDays);

  let revisedDeadline = addDays(originalDeadline, missedDaysCount);
  const minProjectedDeadline = addDays(todayDateStr, Math.max(0, remainingProgrammeDays - 1));
  if (minProjectedDeadline > revisedDeadline) {
    revisedDeadline = minProjectedDeadline;
  }

  // Streaks
  let currentStreak = 0;
  const checkDate = todayDateStr;

  if (calendarActivity[checkDate] > 0) {
    currentStreak = 1;
    let prev = addDays(checkDate, -1);
    while (calendarActivity[prev] > 0) {
      currentStreak++;
      prev = addDays(prev, -1);
    }
  } else {
    let prev = addDays(checkDate, -1);
    while (calendarActivity[prev] > 0) {
      currentStreak++;
      prev = addDays(prev, -1);
    }
  }

  let longestStreak = 0;
  let tempStreak = 0;
  const activeDates = Object.keys(calendarActivity).filter(d => calendarActivity[d] > 0).sort();
  if (activeDates.length > 0) {
    tempStreak = 1;
    longestStreak = 1;
    for (let i = 1; i < activeDates.length; i++) {
      const prev = activeDates[i - 1];
      const curr = activeDates[i];
      if (diffDays(prev, curr) === 1) {
        tempStreak++;
        if (tempStreak > longestStreak) longestStreak = tempStreak;
      } else {
        tempStreak = 1;
      }
    }
  }

  const overallPercentage = Math.min(100, Math.round((totalSessionsCompleted / totalSessionsTarget) * 100));
  const consistencyPercent = expectedSessionsToDate > 0
    ? Math.min(100, Math.round((totalSessionsCompleted / expectedSessionsToDate) * 100))
    : 0;

  // Juz revision count map
  const juzCountMap = {};
  for (let j = 1; j <= 30; j++) juzCountMap[j] = 0;

  programDays.forEach(day => {
    day.sessions.forEach(sess => {
      if (sessionsMap[sess.id]?.isCompleted) {
        (sess.assignedJuz || []).forEach(juzNum => {
          juzCountMap[juzNum] = (juzCountMap[juzNum] || 0) + 1;
        });
      }
    });
  });

  // Page coverage (useful for custom page plans)
  const completedPages = new Set();
  programDays.forEach(day => {
    day.sessions.forEach(sess => {
      if (sessionsMap[sess.id]?.isCompleted && Array.isArray(sess.assignedPages)) {
        sess.assignedPages.forEach(p => completedPages.add(p));
      }
    });
  });

  const certificateScore = calculateCertificateScore(totalSessionsCompleted, missedDaysCount, totalSessionsTarget, totalDays);

  return {
    planType: meta.planType,
    dailyPages: meta.dailyPages,
    repetitionsPerPage: meta.repetitionsPerPage,
    startPage: meta.startPage,
    endPage: meta.endPage,
    totalPlanPages: meta.totalPages,
    totalDays,
    activeDay,
    isAllCompleted,
    totalSessionsCompleted,
    totalSessionsTarget,
    expectedSessionsToDate,
    consistencyPercent,
    fullyCompletedDays,
    partiallyCompletedDays,
    missedDaysCount,
    phase1SessionsCompleted,
    phase2SessionsCompleted,
    phase3SessionsCompleted,
    phase4SessionsCompleted,
    phase5SessionsCompleted,
    originalDeadline,
    revisedDeadline,
    currentStreak,
    longestStreak,
    overallPercentage,
    calendarActivity,
    calendarDaysLog,
    juzCountMap,
    pagesCompletedCount: completedPages.size,
    totalQuranPages: TOTAL_QURAN_PAGES,
    certificateScore
  };
}
