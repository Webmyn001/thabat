/**
 * THABĀT – Schedule Engine
 *
 * Supports two plan types:
 *  - canonical90: the original fixed 90-day / 180-session revision programme
 *  - custom_pages: a flexible daily-page plan (user picks pages/day, duration auto-calculated)
 *
 * The Qur'an is 604 pages in the standard Madani (Uthmani) mushaf.
 */

import { QURAN_JUZ } from '../data/quranData.js';

export const TOTAL_QURAN_PAGES = 604;
export const DEFAULT_DAILY_PAGES = 10;
export const MIN_DAILY_PAGES = 1;
export const MAX_DAILY_PAGES = 60;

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

export function getPlanConfig(enrolmentOrPlan = {}) {
  const planType = enrolmentOrPlan?.planType === 'custom_pages' ? 'custom_pages' : 'canonical90';
  if (planType === 'custom_pages') {
    const dailyPages = normalizeDailyPages(enrolmentOrPlan.dailyPages) || DEFAULT_DAILY_PAGES;
    const totalDays = Math.ceil(TOTAL_QURAN_PAGES / dailyPages);
    return { planType: 'custom_pages', dailyPages, totalDays, totalPages: TOTAL_QURAN_PAGES };
  }
  return { planType: 'canonical90', dailyPages: null, totalDays: 90, totalPages: TOTAL_QURAN_PAGES };
}

export function describePlan(plan, lang = 'en') {
  const cfg = getPlanConfig(plan);
  if (cfg.planType === 'custom_pages') {
    if (lang === 'ar') return `خطة مخصصة: ${cfg.dailyPages} صفحة يومياً (${cfg.totalDays} يوماً)`;
    return `Custom plan: ${cfg.dailyPages} page${cfg.dailyPages === 1 ? '' : 's'} per day (${cfg.totalDays} days)`;
  }
  return lang === 'ar' ? 'برنامج 90 يوماً (الخطة الكلاسيكية)' : '90-Day Programme (Classic plan)';
}

function buildCustomPagesProgram(dailyPages) {
  const pagesPerDay = normalizeDailyPages(dailyPages) || DEFAULT_DAILY_PAGES;
  const totalDays = Math.ceil(TOTAL_QURAN_PAGES / pagesPerDay);
  const days = [];

  for (let dayNumber = 1; dayNumber <= totalDays; dayNumber++) {
    const startPage = (dayNumber - 1) * pagesPerDay + 1;
    const endPage = Math.min(dayNumber * pagesPerDay, TOTAL_QURAN_PAGES);
    const pageCount = endPage - startPage + 1;
    const assignedPages = [];
    for (let p = startPage; p <= endPage; p++) assignedPages.push(p);
    const juzList = getJuzRangeForPages(startPage, endPage);
    const juzLabelEn = juzList.length === 1 ? `Juz ${juzList[0]}` : `Juz ${juzList[0]}–${juzList[juzList.length - 1]}`;
    const juzLabelAr = juzList.length === 1 ? `الجزء ${juzList[0]}` : `الأجزاء ${juzList[0]}–${juzList[juzList.length - 1]}`;
    const pageLabelEn = formatPageRange(startPage, endPage, 'en');
    const pageLabelAr = formatPageRange(startPage, endPage, 'ar');

    const session = {
      id: `d${dayNumber}_reading`,
      dayNumber,
      type: 'reading',
      titleEn: `Daily Reading (${pageCount} page${pageCount === 1 ? '' : 's'})`,
      titleAr: `الورد اليومي (${pageCount} صفحة)`,
      assignedJuz: juzList,
      juzLabelEn,
      juzLabelAr,
      assignedPages,
      startPage,
      endPage,
      pageCount,
      pageLabelEn,
      pageLabelAr,
    };

    days.push({
      dayNumber,
      phase: 1,
      phaseTitleEn: `Custom Qur'an Reading Plan (${pagesPerDay} page${pagesPerDay === 1 ? '' : 's'}/day)`,
      phaseTitleAr: `خطة قراءة مخصصة (${pagesPerDay} صفحة يومياً)`,
      phaseShortEn: 'Custom Plan',
      phaseShortAr: 'خطة مخصصة',
      cycleNumber: 1,
      totalCyclesInPhase: 1,
      dayInCycle: dayNumber,
      cycleLength: totalDays,
      assignedJuz: juzList,
      juzLabelEn,
      juzLabelAr,
      assignedPages,
      startPage,
      endPage,
      pageCount,
      pageLabelEn,
      pageLabelAr,
      sessions: [session],
    });
  }

  return days;
}

// ---------------------------------------------------------------------------
// Canonical 90-day program (legacy / original)
// ---------------------------------------------------------------------------
function generateCanonicalProgram() {
  const days = [];

  const firstHalfPatterns = [
    [1, 2, 3],
    [4, 5, 6],
    [7, 8, 9],
    [10, 11, 12],
    [13, 14, 15]
  ];

  const secondHalfPatterns = [
    [16, 17, 18],
    [19, 20, 21],
    [22, 23, 24],
    [25, 26, 27],
    [28, 29, 30]
  ];

  // PHASE 1: Days 1 to 15
  for (let dayNumber = 1; dayNumber <= 15; dayNumber++) {
    const cycleIndex = Math.floor((dayNumber - 1) / 5) + 1;
    const dayInCycle = ((dayNumber - 1) % 5) + 1;
    const juzList = firstHalfPatterns[dayInCycle - 1];

    days.push({
      dayNumber,
      phase: 1,
      phaseTitleEn: "Phase One: Days 1–15 (Juz 1–15 First Pass)",
      phaseTitleAr: "المرحلة الأولى: الأيام 1–15 (الأجزاء 1–15 الجولة الأولى)",
      phaseShortEn: "Phase 1",
      phaseShortAr: "المرحلة 1",
      cycleNumber: cycleIndex,
      totalCyclesInPhase: 3,
      dayInCycle,
      cycleLength: 5,
      assignedJuz: juzList,
      juzLabelEn: `Juz ${juzList[0]}–${juzList[juzList.length - 1]}`,
      juzLabelAr: `الأجزاء ${juzList[0]}–${juzList[juzList.length - 1]}`,
      sessions: [
        {
          id: `d${dayNumber}_morning`,
          dayNumber,
          type: "morning",
          titleEn: "Morning Revision (3 Juz)",
          titleAr: "ورد الصباح (3 أجزاء)",
          assignedJuz: juzList,
          juzLabelEn: `Juz ${juzList[0]}–${juzList[juzList.length - 1]}`,
          juzLabelAr: `الأجزاء ${juzList[0]}–${juzList[juzList.length - 1]}`
        },
        {
          id: `d${dayNumber}_evening`,
          dayNumber,
          type: "evening",
          titleEn: "Evening Tikrar (Same 3 Juz)",
          titleAr: "تكرار المساء (نفس الـ 3 أجزاء)",
          assignedJuz: juzList,
          juzLabelEn: `Juz ${juzList[0]}–${juzList[juzList.length - 1]}`,
          juzLabelAr: `الأجزاء ${juzList[0]}–${juzList[juzList.length - 1]}`
        }
      ]
    });
  }

  // PHASE 2: Days 16 to 30
  for (let dayNumber = 16; dayNumber <= 30; dayNumber++) {
    const dayOffset = dayNumber - 16;
    const cycleIndex = Math.floor(dayOffset / 5) + 1;
    const dayInCycle = (dayOffset % 5) + 1;
    const juzList = secondHalfPatterns[dayInCycle - 1];

    days.push({
      dayNumber,
      phase: 2,
      phaseTitleEn: "Phase Two: Days 16–30 (Juz 16–30 First Pass)",
      phaseTitleAr: "المرحلة الثانية: الأيام 16–30 (الأجزاء 16–30 الجولة الأولى)",
      phaseShortEn: "Phase 2",
      phaseShortAr: "المرحلة 2",
      cycleNumber: cycleIndex,
      totalCyclesInPhase: 3,
      dayInCycle,
      cycleLength: 5,
      assignedJuz: juzList,
      juzLabelEn: `Juz ${juzList[0]}–${juzList[juzList.length - 1]}`,
      juzLabelAr: `الأجزاء ${juzList[0]}–${juzList[juzList.length - 1]}`,
      sessions: [
        {
          id: `d${dayNumber}_morning`,
          dayNumber,
          type: "morning",
          titleEn: "Morning Revision (3 Juz)",
          titleAr: "ورد الصباح (3 أجزاء)",
          assignedJuz: juzList,
          juzLabelEn: `Juz ${juzList[0]}–${juzList[juzList.length - 1]}`,
          juzLabelAr: `الأجزاء ${juzList[0]}–${juzList[juzList.length - 1]}`
        },
        {
          id: `d${dayNumber}_evening`,
          dayNumber,
          type: "evening",
          titleEn: "Evening Tikrar (Same 3 Juz)",
          titleAr: "تكرار المساء (نفس الـ 3 أجزاء)",
          assignedJuz: juzList,
          juzLabelEn: `Juz ${juzList[0]}–${juzList[juzList.length - 1]}`,
          juzLabelAr: `الأجزاء ${juzList[0]}–${juzList[juzList.length - 1]}`
        }
      ]
    });
  }

  // PHASE 3: Days 31 to 45
  for (let dayNumber = 31; dayNumber <= 45; dayNumber++) {
    const dayOffset = dayNumber - 31;
    const cycleIndex = Math.floor(dayOffset / 5) + 1;
    const dayInCycle = (dayOffset % 5) + 1;
    const juzList = firstHalfPatterns[dayInCycle - 1];

    days.push({
      dayNumber,
      phase: 3,
      phaseTitleEn: "Phase Three: Days 31–45 (Juz 1–15 Second Pass)",
      phaseTitleAr: "المرحلة الثالثة: الأيام 31–45 (الأجزاء 1–15 الجولة الثانية)",
      phaseShortEn: "Phase 3",
      phaseShortAr: "المرحلة 3",
      cycleNumber: cycleIndex,
      totalCyclesInPhase: 3,
      dayInCycle,
      cycleLength: 5,
      assignedJuz: juzList,
      juzLabelEn: `Juz ${juzList[0]}–${juzList[juzList.length - 1]}`,
      juzLabelAr: `الأجزاء ${juzList[0]}–${juzList[juzList.length - 1]}`,
      sessions: [
        {
          id: `d${dayNumber}_morning`,
          dayNumber,
          type: "morning",
          titleEn: "Morning Revision (3 Juz)",
          titleAr: "ورد الصباح (3 أجزاء)",
          assignedJuz: juzList,
          juzLabelEn: `Juz ${juzList[0]}–${juzList[juzList.length - 1]}`,
          juzLabelAr: `الأجزاء ${juzList[0]}–${juzList[juzList.length - 1]}`
        },
        {
          id: `d${dayNumber}_evening`,
          dayNumber,
          type: "evening",
          titleEn: "Evening Tikrar (Same 3 Juz)",
          titleAr: "تكرار المساء (نفس الـ 3 أجزاء)",
          assignedJuz: juzList,
          juzLabelEn: `Juz ${juzList[0]}–${juzList[juzList.length - 1]}`,
          juzLabelAr: `الأجزاء ${juzList[0]}–${juzList[juzList.length - 1]}`
        }
      ]
    });
  }

  // PHASE 4: Days 46 to 60
  for (let dayNumber = 46; dayNumber <= 60; dayNumber++) {
    const dayOffset = dayNumber - 46;
    const cycleIndex = Math.floor(dayOffset / 5) + 1;
    const dayInCycle = (dayOffset % 5) + 1;
    const juzList = secondHalfPatterns[dayInCycle - 1];

    days.push({
      dayNumber,
      phase: 4,
      phaseTitleEn: "Phase Four: Days 46–60 (Juz 16–30 Second Pass)",
      phaseTitleAr: "المرحلة الرابعة: الأيام 46–60 (الأجزاء 16–30 الجولة الثانية)",
      phaseShortEn: "Phase 4",
      phaseShortAr: "المرحلة 4",
      cycleNumber: cycleIndex,
      totalCyclesInPhase: 3,
      dayInCycle,
      cycleLength: 5,
      assignedJuz: juzList,
      juzLabelEn: `Juz ${juzList[0]}–${juzList[juzList.length - 1]}`,
      juzLabelAr: `الأجزاء ${juzList[0]}–${juzList[juzList.length - 1]}`,
      sessions: [
        {
          id: `d${dayNumber}_morning`,
          dayNumber,
          type: "morning",
          titleEn: "Morning Revision (3 Juz)",
          titleAr: "ورد الصباح (3 أجزاء)",
          assignedJuz: juzList,
          juzLabelEn: `Juz ${juzList[0]}–${juzList[juzList.length - 1]}`,
          juzLabelAr: `الأجزاء ${juzList[0]}–${juzList[juzList.length - 1]}`
        },
        {
          id: `d${dayNumber}_evening`,
          dayNumber,
          type: "evening",
          titleEn: "Evening Tikrar (Same 3 Juz)",
          titleAr: "تكرار المساء (نفس الـ 3 أجزاء)",
          assignedJuz: juzList,
          juzLabelEn: `Juz ${juzList[0]}–${juzList[juzList.length - 1]}`,
          juzLabelAr: `الأجزاء ${juzList[0]}–${juzList[juzList.length - 1]}`
        }
      ]
    });
  }

  // PHASE 5: Days 61 to 90
  const readingPatterns = [
    [1, 2, 3, 4, 5],
    [6, 7, 8, 9, 10],
    [11, 12, 13, 14, 15],
    [16, 17, 18, 19, 20],
    [21, 22, 23, 24, 25],
    [26, 27, 28, 29, 30]
  ];

  for (let dayNumber = 61; dayNumber <= 90; dayNumber++) {
    const dayOffset = dayNumber - 61;
    const cycleIndex = Math.floor(dayOffset / 6) + 1;
    const dayInCycle = (dayOffset % 6) + 1;
    const readingJuzList = readingPatterns[dayInCycle - 1];
    const offhandJuz = dayOffset + 1;

    days.push({
      dayNumber,
      phase: 5,
      phaseTitleEn: "Phase Five: 5 Juz Reading + 1 Juz Offhand Daily",
      phaseTitleAr: "المرحلة الخامسة: 5 أجزاء قراءة + جزء غيباً يومياً",
      phaseShortEn: "Phase 5",
      phaseShortAr: "المرحلة 5",
      cycleNumber: cycleIndex,
      totalCyclesInPhase: 5,
      dayInCycle,
      cycleLength: 6,
      assignedJuz: readingJuzList,
      offhandJuz,
      juzLabelEn: `Reading: Juz ${readingJuzList[0]}–${readingJuzList[readingJuzList.length - 1]} | Offhand: Juz ${offhandJuz}`,
      juzLabelAr: `قراءة: الأجزاء ${readingJuzList[0]}–${readingJuzList[readingJuzList.length - 1]} | غيباً: الجزء ${offhandJuz}`,
      sessions: [
        {
          id: `d${dayNumber}_reading`,
          dayNumber,
          type: "reading",
          titleEn: "Morning: 5-Juz Reading",
          titleAr: "الصباح: قراءة 5 أجزاء",
          assignedJuz: readingJuzList,
          juzLabelEn: `Juz ${readingJuzList[0]}–${readingJuzList[readingJuzList.length - 1]}`,
          juzLabelAr: `الأجزاء ${readingJuzList[0]}–${readingJuzList[readingJuzList.length - 1]}`
        },
        {
          id: `d${dayNumber}_offhand`,
          dayNumber,
          type: "offhand",
          titleEn: "Evening: 1-Juz Offhand (From Memory)",
          titleAr: "المساء: جزء غيباً (عن ظهر قلب)",
          assignedJuz: [offhandJuz],
          juzLabelEn: `Juz ${offhandJuz}`,
          juzLabelAr: `الجزء ${offhandJuz}`
        }
      ]
    });
  }

  return days;
}

export const CANONICAL_PROGRAM = generateCanonicalProgram();
export const ALL_SESSIONS_LIST = CANONICAL_PROGRAM.flatMap(d => d.sessions);
export const TOTAL_PROGRAM_SESSIONS = ALL_SESSIONS_LIST.length; // 180
export const TOTAL_QURAN_COMPLETIONS = 18;

export function getProgramDays(planOrEnrolment) {
  const cfg = getPlanConfig(planOrEnrolment);
  if (cfg.planType === 'custom_pages') return buildCustomPagesProgram(cfg.dailyPages);
  return CANONICAL_PROGRAM;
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
    isCanonical: cfg.planType === 'canonical90',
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
 * Backward compatible: if target args omitted, assumes canonical 180 sessions.
 */
export function calculateCertificateScore(totalCompletedSessions, missedDaysCount, totalSessionsTarget = TOTAL_PROGRAM_SESSIONS, totalDays = 90) {
  const target = Math.max(1, Number(totalSessionsTarget) || TOTAL_PROGRAM_SESSIONS);
  const planDays = Math.max(1, Number(totalDays) || 90);
  const isEligible = totalCompletedSessions >= target;
  if (!isEligible) {
    return {
      isEligible: false,
      scorePercent: 0,
      gradeTitleEn: "Incomplete",
      gradeTitleAr: "غير مكتمل"
    };
  }

  // Consistency penalty scales to plan length (90-day plan keeps the original feel).
  const penaltyPerMiss = 1.5 * (90 / planDays);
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
 * planOrEnrolment is optional (defaults to canonical 90-day plan).
 */
export function calculateScheduleMetrics(startDateStr, sessionsMap = {}, todayDateStr = formatDate(new Date()), planOrEnrolment = null) {
  if (!startDateStr) {
    startDateStr = todayDateStr;
  }

  const meta = getProgramMeta(planOrEnrolment || { planType: 'canonical90' });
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
    totalDays,
    activeDay,
    isAllCompleted,
    totalSessionsCompleted,
    totalSessionsTarget,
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
