import mongoose from 'mongoose';

const SettingSchema = new mongoose.Schema({
  appNameEn: { type: String, default: "Thabat Dhabt" },
  appNameAr: { type: String, default: "ثبات ضبط" },
  taglineEn: { type: String, default: "Precision, accuracy and control in memorisation." },
  taglineAr: { type: String, default: "الدقة والإتقان والسيطرة في الحفظ" },
  descriptorEn: { type: String, default: "A Qur'an Memorisation & Reading Programme" },
  descriptorAr: { type: String, default: "برنامج قراءة القرآن وحفظه بإتقان" },
  directorNameEn: { type: String, default: "Bello Muhyideen" },
  directorNameAr: { type: String, default: "بَلُّو محيي الدين" },
  signatureTitleEn: { type: String, default: "Programme Director & Founder" },
  signatureTitleAr: { type: String, default: "مدير البرنامج والمؤسس" },
  signatureImage: { type: String, default: "" },
  minCompletionScorePercent: { type: Number, default: 85 }
});

export const Setting = mongoose.model('Setting', SettingSchema);
