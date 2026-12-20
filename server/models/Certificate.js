import mongoose from 'mongoose';

const CertificateSchema = new mongoose.Schema({
  id: { type: String, unique: true },
  certificateNumber: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  participantName: { type: String, required: true },
  issueDate: { type: String, required: true },
  startDate: { type: String, default: "" },
  completionDate: { type: String, default: "" },
  totalSessionsCompleted: { type: Number, required: true },
  totalSessionsTarget: { type: Number, default: 0 },
  missedDaysCount: { type: Number, default: 0 },
  scorePercent: { type: Number, required: true },
  gradeTitleEn: { type: String, required: true },
  gradeTitleAr: { type: String, required: true },
  // 'custom_pages' is the active plan; 'canonical90' is retained only for legacy certificates.
  planType: { type: String, default: "custom_pages" },
  dailyPages: { type: Number, default: null },
  repetitionsPerPage: { type: Number, default: null },
  totalDays: { type: Number, default: 0 },
  planDescriptionEn: { type: String, default: "" },
  planDescriptionAr: { type: String, default: "" },
  directorNameEn: { type: String, default: "Bello Muhyideen" },
  directorNameAr: { type: String, default: "بلّو محي الدين" },
  signatureTitleEn: { type: String, default: "Programme Director & Founder" },
  signatureTitleAr: { type: String, default: "مدير البرنامج والمؤسس" },
  signatureImage: { type: String, default: "" },
  downloadCount: { type: Number, default: 0 },
  lastDownloadedAt: { type: Date },
  createdAt: { type: Date, default: Date.now }
});

export const Certificate = mongoose.model('Certificate', CertificateSchema);
