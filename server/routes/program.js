import express from 'express';
import { store } from '../data/store.js';
import { authenticateToken } from '../middleware/auth.js';
import {
  getProgramMeta,
  calculateScheduleMetrics,
  addDays,
  formatDate,
  getPlanConfig,
  normalizeDailyPages,
  normalizeRepetitionsPerPage,
  normalizePageRange,
  DEFAULT_DAILY_PAGES,
  DEFAULT_REPETITIONS_PER_PAGE,
  TOTAL_QURAN_PAGES,
} from '../../src/utils/scheduleEngine.js';

const router = express.Router();

function getOrCreateEnrolment(userId) {
  let enrolment = store.findOne('enrolments', e => e.userId === userId);
  if (!enrolment) {
    const defaultPlan = getPlanConfig({
      planType: 'custom_pages',
      dailyPages: DEFAULT_DAILY_PAGES,
      repetitionsPerPage: DEFAULT_REPETITIONS_PER_PAGE,
      startPage: 1,
      endPage: TOTAL_QURAN_PAGES,
    });
    enrolment = store.insert('enrolments', {
      userId,
      startDate: formatDate(new Date()),
      planType: defaultPlan.planType,
      dailyPages: defaultPlan.dailyPages,
      repetitionsPerPage: defaultPlan.repetitionsPerPage,
      startPage: defaultPlan.startPage,
      endPage: defaultPlan.endPage,
      totalDays: defaultPlan.totalDays,
      currentProgramDay: 1,
      currentPhase: 1,
      isCompleted: false,
      createdAt: new Date().toISOString()
    });
  } else {
    // Normalise legacy or incomplete enrolments to the active flexible plan so
    // no participant is ever served the retired schedule.
    const activePlan = getPlanConfig(enrolment);
    if (enrolment.planType !== activePlan.planType
      || Number(enrolment.dailyPages || 0) !== activePlan.dailyPages
      || Number(enrolment.repetitionsPerPage || 0) !== activePlan.repetitionsPerPage
      || Number(enrolment.startPage || 1) !== activePlan.startPage
      || Number(enrolment.endPage || TOTAL_QURAN_PAGES) !== activePlan.endPage
      || Number(enrolment.totalDays || 0) !== activePlan.totalDays) {
      enrolment = store.update('enrolments', e => e.userId === userId, {
        planType: activePlan.planType,
        dailyPages: activePlan.dailyPages,
        repetitionsPerPage: activePlan.repetitionsPerPage,
        startPage: activePlan.startPage,
        endPage: activePlan.endPage,
        totalDays: activePlan.totalDays,
      }) || { ...enrolment, ...activePlan };
    }
  }
  return enrolment;
}

function buildSessionsMap(userId) {
  const userSessionLogs = store.find('sessionLogs', s => s.userId === userId);
  const sessionsMap = {};
  userSessionLogs.forEach(s => {
    sessionsMap[s.sessionId] = {
      isCompleted: s.isCompleted,
      completedAt: s.completedAt,
      completedDate: s.completedDate
    };
  });
  return sessionsMap;
}

// GET /api/program/status
router.get('/status', authenticateToken, (req, res) => {
  try {
    const userId = req.user.id;
    const enrolment = getOrCreateEnrolment(userId);
    const plan = getPlanConfig(enrolment);
    const meta = getProgramMeta(plan);
    const sessionsMap = buildSessionsMap(userId);
    const todayDateStr = formatDate(new Date());
    const metrics = calculateScheduleMetrics(enrolment.startDate, sessionsMap, todayDateStr, plan);

    res.json({
      enrolment: { ...enrolment, ...plan, totalDays: meta.totalDays },
      plan: {
        ...plan,
        totalDays: meta.totalDays,
        totalSessions: meta.totalSessions,
        totalPages: meta.totalPages,
      },
      programDays: meta.days,
      sessions: sessionsMap,
      metrics,
      todayDateStr
    });
  } catch (err) {
    console.error("Status error:", err);
    res.status(500).json({ error: "Failed to retrieve programme status." });
  }
});

// POST /api/program/complete-session
router.post('/complete-session', authenticateToken, (req, res) => {
  try {
    const userId = req.user.id;
    const { dayNumber, sessionType, dateOverride } = req.body;

    if (!dayNumber || !sessionType) {
      return res.status(400).json({ error: "Day number and session type are required." });
    }

    const enrolment = getOrCreateEnrolment(userId);
    const plan = getPlanConfig(enrolment);
    const meta = getProgramMeta(plan);

    const sessionId = `d${dayNumber}_${sessionType}`;
    const canonicalSession = meta.sessions.find(s => s.id === sessionId);
    if (!canonicalSession) {
      return res.status(404).json({ error: "Invalid session identifier." });
    }

    const todayDateStr = formatDate(new Date());
    const startDateStr = enrolment?.startDate || todayDateStr;
    const scheduledDate = addDays(startDateStr, Number(dayNumber) - 1);
    if (scheduledDate > todayDateStr) {
      return res.status(403).json({
        error: `This day is scheduled for ${scheduledDate}. You can only mark its sessions on or after that date.`
      });
    }

    const existingLog = store.findOne('sessionLogs', s => s.userId === userId && s.sessionId === sessionId);
    if (existingLog && existingLog.isCompleted) {
      return res.status(400).json({ error: "This reading session has already been marked completed." });
    }

    const now = new Date();
    const effectiveDate = dateOverride && dateOverride <= todayDateStr
      ? dateOverride
      : formatDate(now);

    if (existingLog) {
      store.update('sessionLogs', s => s.id === existingLog.id, {
        isCompleted: true,
        completedAt: now.toISOString(),
        completedDate: effectiveDate
      });
    } else {
      store.insert('sessionLogs', {
        userId,
        sessionId,
        programDay: Number(dayNumber),
        sessionType,
        assignedJuz: canonicalSession.assignedJuz || [],
        startPage: canonicalSession.startPage || null,
        endPage: canonicalSession.endPage || null,
        isCompleted: true,
        completedAt: now.toISOString(),
        completedDate: effectiveDate
      });
    }

    const updatedMap = buildSessionsMap(userId);
    const newMetrics = calculateScheduleMetrics(enrolment?.startDate, updatedMap, todayDateStr, plan);

    if (newMetrics.isAllCompleted && !enrolment.isCompleted) {
      store.update('enrolments', e => e.id === enrolment.id, {
        isCompleted: true,
        completedAt: now.toISOString()
      });
    }

    res.json({
      message: "Session successfully confirmed.",
      sessions: updatedMap,
      metrics: newMetrics
    });
  } catch (err) {
    console.error("Complete session error:", err);
    res.status(500).json({ error: "Failed to record session completion." });
  }
});

// POST /api/program/undo-session
router.post('/undo-session', authenticateToken, (req, res) => {
  try {
    const userId = req.user.id;
    const { dayNumber, sessionType } = req.body;
    const sessionId = `d${dayNumber}_${sessionType}`;

    const existingLog = store.findOne('sessionLogs', s => s.userId === userId && s.sessionId === sessionId);
    if (existingLog) {
      store.delete('sessionLogs', s => s.id === existingLog.id);
    }

    const enrolment = getOrCreateEnrolment(userId);
    const plan = getPlanConfig(enrolment);
    const updatedMap = buildSessionsMap(userId);
    const newMetrics = calculateScheduleMetrics(enrolment?.startDate, updatedMap, formatDate(new Date()), plan);

    if (enrolment.isCompleted && !newMetrics.isAllCompleted) {
      store.update('enrolments', e => e.id === enrolment.id, { isCompleted: false, completedAt: null });
    }

    res.json({
      message: "Session confirmation undone.",
      sessions: updatedMap,
      metrics: newMetrics
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to undo session confirmation." });
  }
});

// POST /api/program/update-start-date
router.post('/update-start-date', authenticateToken, (req, res) => {
  try {
    const userId = req.user.id;
    const { startDate } = req.body;

    if (!startDate) {
      return res.status(400).json({ error: "Valid start date is required." });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      return res.status(400).json({ error: "Please provide a valid programme start date." });
    }

    const today = formatDate(new Date());
    if (startDate < today) {
      return res.status(400).json({
        error: "The programme start date cannot be earlier than today."
      });
    }

    getOrCreateEnrolment(userId);
    store.update('enrolments', e => e.userId === userId, { startDate });
    res.json({ message: "Programme start date successfully updated.", startDate });
  } catch (err) {
    res.status(500).json({ error: "Failed to update start date." });
  }
});

// POST /api/program/update-plan
// Updates the reading plan. If the user already has progress,
// the client must send resetProgress=true to confirm the reset.
router.post('/update-plan', authenticateToken, (req, res) => {
  try {
    const userId = req.user.id;
    const { planType, dailyPages, repetitionsPerPage, startPage, endPage, startDate, resetProgress } = req.body;

    const enrolment = getOrCreateEnrolment(userId);
    const existingLogs = store.find('sessionLogs', s => s.userId === userId && s.isCompleted);

    if (planType === 'canonical90') {
      return res.status(400).json({ error: "Choose a flexible reading plan." });
    }

    const dailyPagesProvided = dailyPages !== undefined && dailyPages !== null && dailyPages !== '';
    const repetitionsProvided = repetitionsPerPage !== undefined && repetitionsPerPage !== null && repetitionsPerPage !== '';
    const startPageProvided = startPage !== undefined && startPage !== null && startPage !== '';
    const endPageProvided = endPage !== undefined && endPage !== null && endPage !== '';

    const normalizedPages = dailyPagesProvided
      ? normalizeDailyPages(dailyPages)
      : (normalizeDailyPages(enrolment.dailyPages) || DEFAULT_DAILY_PAGES);
    if (dailyPagesProvided && !normalizeDailyPages(dailyPages)) {
      return res.status(400).json({ error: "Please choose a valid daily page target between 1 and 60 pages." });
    }

    const normalizedRepetitions = repetitionsProvided
      ? normalizeRepetitionsPerPage(repetitionsPerPage)
      : (normalizeRepetitionsPerPage(enrolment.repetitionsPerPage) || DEFAULT_REPETITIONS_PER_PAGE);
    if (repetitionsProvided && !normalizeRepetitionsPerPage(repetitionsPerPage)) {
      return res.status(400).json({ error: "Please choose a valid repetition target between 1 and 20 times per page." });
    }

    const range = normalizePageRange(
      startPageProvided ? startPage : (enrolment.startPage || 1),
      endPageProvided ? endPage : (enrolment.endPage || TOTAL_QURAN_PAGES)
    );
    if ((startPageProvided && (Number(startPage) < 1 || Number(startPage) > TOTAL_QURAN_PAGES)) ||
        (endPageProvided && (Number(endPage) < 1 || Number(endPage) > TOTAL_QURAN_PAGES))) {
      return res.status(400).json({ error: `Start/end page must be between 1 and ${TOTAL_QURAN_PAGES}.` });
    }

    const nextPlan = getPlanConfig({
      planType: 'custom_pages',
      dailyPages: normalizedPages,
      repetitionsPerPage: normalizedRepetitions,
      startPage: range.startPage,
      endPage: range.endPage,
    });

    let nextStartDate = enrolment.startDate;
    if (startDate) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
        return res.status(400).json({ error: "Please provide a valid programme start date." });
      }
      nextStartDate = startDate;
    }

    const currentPlan = getPlanConfig(enrolment);
    const samePlan = currentPlan.planType === nextPlan.planType
      && currentPlan.dailyPages === nextPlan.dailyPages
      && currentPlan.repetitionsPerPage === nextPlan.repetitionsPerPage
      && currentPlan.startPage === nextPlan.startPage
      && currentPlan.endPage === nextPlan.endPage
      && (nextStartDate || enrolment.startDate) === (enrolment.startDate || nextStartDate);
    if (samePlan) {
      const plan = getPlanConfig(enrolment);
      return res.json({
        message: "This reading plan is already active.",
        enrolment: { ...enrolment, ...plan },
        plan,
      });
    }

    if (existingLogs.length > 0 && !resetProgress) {
      return res.status(409).json({
        error: "Changing your reading plan will reset your existing progress. Please confirm the reset to continue.",
        requiresResetConfirmation: true,
        completedSessions: existingLogs.length,
      });
    }

    if (existingLogs.length > 0 && resetProgress) {
      store.delete('sessionLogs', s => s.userId === userId);
    }

    const updated = store.update('enrolments', e => e.userId === userId, {
      planType: nextPlan.planType,
      dailyPages: nextPlan.dailyPages,
      repetitionsPerPage: nextPlan.repetitionsPerPage,
      startPage: nextPlan.startPage,
      endPage: nextPlan.endPage,
      totalDays: nextPlan.totalDays,
      startDate: nextStartDate,
      isCompleted: false,
      completedAt: null,
      currentProgramDay: 1,
      currentPhase: 1,
    });

    const plan = getPlanConfig(updated || nextPlan);
    const meta = getProgramMeta(plan);
    const sessionsMap = buildSessionsMap(userId);
    const metrics = calculateScheduleMetrics((updated || enrolment).startDate, sessionsMap, formatDate(new Date()), plan);

    res.json({
      message: "Reading plan updated successfully.",
      enrolment: { ...(updated || enrolment), ...plan },
      plan: { ...plan, totalDays: meta.totalDays, totalSessions: meta.totalSessions, totalPages: meta.totalPages },
      programDays: meta.days,
      sessions: sessionsMap,
      metrics,
    });
  } catch (err) {
    console.error("Update plan error:", err);
    res.status(500).json({ error: "Failed to update reading plan." });
  }
});

// POST /api/program/start-new-plan
// Starts a fresh plan (optionally after completion). Preserves certificates, resets session logs.
router.post('/start-new-plan', authenticateToken, (req, res) => {
  try {
    const userId = req.user.id;
    const { dailyPages, repetitionsPerPage, startPage, endPage, startDate } = req.body || {};

    const normalizedPages = normalizeDailyPages(dailyPages ?? DEFAULT_DAILY_PAGES) || DEFAULT_DAILY_PAGES;
    const normalizedRepetitions = normalizeRepetitionsPerPage(repetitionsPerPage ?? DEFAULT_REPETITIONS_PER_PAGE) || DEFAULT_REPETITIONS_PER_PAGE;
    const range = normalizePageRange(startPage ?? 1, endPage ?? TOTAL_QURAN_PAGES);
    if ((startPage !== undefined && startPage !== null && startPage !== '' && (Number(startPage) < 1 || Number(startPage) > TOTAL_QURAN_PAGES)) ||
        (endPage !== undefined && endPage !== null && endPage !== '' && (Number(endPage) < 1 || Number(endPage) > TOTAL_QURAN_PAGES))) {
      return res.status(400).json({ error: `Start/end page must be between 1 and ${TOTAL_QURAN_PAGES}.` });
    }

    let nextStartDate = formatDate(new Date());
    if (startDate) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
        return res.status(400).json({ error: "Please provide a valid programme start date." });
      }
      nextStartDate = startDate;
    }

    const nextPlan = getPlanConfig({
      planType: 'custom_pages',
      dailyPages: normalizedPages,
      repetitionsPerPage: normalizedRepetitions,
      startPage: range.startPage,
      endPage: range.endPage,
    });

    // Preserve certificates; reset current plan progress.
    store.deleteMany('sessionLogs', s => s.userId === userId);
    const existing = store.findOne('enrolments', e => e.userId === userId);
    const payload = {
      userId,
      startDate: nextStartDate,
      planType: nextPlan.planType,
      dailyPages: nextPlan.dailyPages,
      repetitionsPerPage: nextPlan.repetitionsPerPage,
      startPage: nextPlan.startPage,
      endPage: nextPlan.endPage,
      totalDays: nextPlan.totalDays,
      currentProgramDay: 1,
      currentPhase: 1,
      isCompleted: false,
      completedAt: null,
      updatedAt: new Date().toISOString(),
    };

    const enrolment = existing
      ? (store.update('enrolments', e => e.userId === userId, payload) || { ...existing, ...payload })
      : store.insert('enrolments', { ...payload, createdAt: new Date().toISOString() });

    res.json({
      message: "New plan started successfully.",
      enrolment: { ...enrolment, ...nextPlan },
      plan: nextPlan,
      ...buildPlanStatusPayload(userId)
    });
  } catch (err) {
    console.error("Start new plan error:", err);
    res.status(500).json({ error: "Failed to start a new plan." });
  }
});

// GET /api/program/leaderboard
router.get('/leaderboard', authenticateToken, (req, res) => {
  try {
    const todayDateStr = formatDate(new Date());
    const users = store.find('users', u => u.role !== 'admin' && u.isEmailVerified !== false);

    const leaderboard = users.map(user => {
      const enrolment = store.findOne('enrolments', e => e.userId === user.id);
      const plan = getPlanConfig(enrolment || {
        planType: 'custom_pages',
        dailyPages: DEFAULT_DAILY_PAGES,
        repetitionsPerPage: DEFAULT_REPETITIONS_PER_PAGE,
      });
      const sessionsMap = buildSessionsMap(user.id);
      const metrics = calculateScheduleMetrics(enrolment?.startDate, sessionsMap, todayDateStr, plan);

      return {
        userId: user.id,
        fullName: user.fullName || '',
        dailyPages: plan.dailyPages,
        repetitionsPerPage: plan.repetitionsPerPage,
        sessionsPerDay: plan.sessionsPerDay,
        planType: plan.planType,
        startDate: enrolment?.startDate || '',
        completedSessions: metrics.totalSessionsCompleted,
        expectedSessionsToDate: metrics.expectedSessionsToDate,
        consistencyPercent: metrics.consistencyPercent,
        currentStreak: metrics.currentStreak,
        longestStreak: metrics.longestStreak,
        totalSessionsTarget: metrics.totalSessionsTarget,
        totalDays: metrics.totalDays,
        isCompleted: metrics.isAllCompleted,
      };
    });

    leaderboard.sort((a, b) => {
      if (b.consistencyPercent !== a.consistencyPercent) return b.consistencyPercent - a.consistencyPercent;
      if (b.currentStreak !== a.currentStreak) return b.currentStreak - a.currentStreak;
      if (b.completedSessions !== a.completedSessions) return b.completedSessions - a.completedSessions;
      return (a.fullName || '').localeCompare(b.fullName || '');
    });

    const ranked = leaderboard.map((entry, index) => ({ rank: index + 1, ...entry }));

    res.json({ leaderboard: ranked, updatedAt: new Date().toISOString() });
  } catch (err) {
    console.error("Leaderboard error:", err);
    res.status(500).json({ error: "Failed to load leaderboard." });
  }
});

export default router;
