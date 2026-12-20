import mongoose from 'mongoose';

const EnrolmentSchema = new mongoose.Schema({
  id: { type: String, unique: true },
  userId: { type: String, required: true, index: true },
  startDate: { type: String, required: true },
  // 'custom_pages' is the active flexible plan (pages/day, repetitions/page, auto duration).
  // 'canonical90' is retained only for legacy accounts and must keep working internally.
  planType: { type: String, enum: ['canonical90', 'custom_pages'], default: 'custom_pages' },
  dailyPages: { type: Number, default: null },
  repetitionsPerPage: { type: Number, default: null },
  totalDays: { type: Number, default: 0 },
  currentProgramDay: { type: Number, default: 1 },
  currentPhase: { type: Number, default: 1 },
  isCompleted: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

export const Enrolment = mongoose.model('Enrolment', EnrolmentSchema);
