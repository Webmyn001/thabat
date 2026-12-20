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
} from '../../src/utils/scheduleEngine.js';

const router = express.Router();

function getOrCreateEnrolment(userId) {
  let enrolment = store.findOne('enrolments', e => e.userId === userId);
  if (!enrolment) {
    enrolment = store.insert('enrolments', {
      userId,
      startDate: formatDate(new Date()),
      planType: 'canonical90',
      dailyPages: null,
      totalDays: 90,
      currentProgramDay: 1,
      currentPhase: 1,
      isCompleted: false,
      createdAt: new Date().toISOString()
    });
  } else if (!enrolment.planType) {
    // Backfill legacy enrolments in-place so all downstream logic has a plan.
    enrolment = store.update('enrolments', e => e.userId === userId, {
      planType: 'canonical90',
      dailyPages: null,
      totalDays: 90,
    }) || { ...enrolment, planType: 'canonical90', dailyPages: null, totalDays: 90 };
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
// Updates the reading plan (daily pages). If the user already has progress,
// the client must send resetProgress=true to confirm the reset.
router.post('/update-plan', authenticateToken, (req, res) => {
  try {
    const userId = req.user.id;
    const { planType, dailyPages, resetProgress } = req.body;

    const enrolment = getOrCreateEnrolment(userId);
    const existingLogs = store.find('sessionLogs', s => s.userId === userId && s.isCompleted);

    let nextPlan;
    if (planType === 'canonical90') {
      nextPlan = { planType: 'canonical90', dailyPages: null, totalDays: 90 };
    } else {
      const normalizedPages = normalizeDailyPages(dailyPages);
      if (!normalizedPages) {
        return res.status(400).json({ error: "Please choose a valid daily page target between 1 and 60 pages." });
      }
      nextPlan = getPlanConfig({ planType: 'custom_pages', dailyPages: normalizedPages });
    }

    const samePlan = (enrolment.planType || 'canonical90') === nextPlan.planType
      && Number(enrolment.dailyPages || 0) === Number(nextPlan.dailyPages || 0);
    if (samePlan) {
      return res.json({ message: "This reading plan is already active.", enrolment, plan: nextPlan });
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
      totalDays: nextPlan.totalDays,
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

export default router;
