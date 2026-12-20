import mongoose from 'mongoose';

const EnrolmentSchema = new mongoose.Schema({
  id: { type: String, unique: true },
  userId: { type: String, required: true, index: true },
  startDate: { type: String, required: true },
  // 'canonical90' preserves the original fixed 90-day programme for existing users.
  // 'custom_pages' lets the participant choose how many Qur'an pages to read per day.
  planType: { type: String, enum: ['canonical90', 'custom_pages'], default: 'canonical90' },
  dailyPages: { type: Number, default: null },
  totalDays: { type: Number, default: 90 },
  currentProgramDay: { type: Number, default: 1 },
  currentPhase: { type: Number, default: 1 },
  isCompleted: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

export const Enrolment = mongoose.model('Enrolment', EnrolmentSchema);
