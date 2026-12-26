import mongoose from "mongoose";

const { Schema } = mongoose;

const answerSchema = new Schema(
  {
    question: { type: String, required: true, trim: true, maxlength: 2000 },
    answer: { type: String, required: true, trim: true, maxlength: 12000 },
    model: { type: String, default: "", trim: true, maxlength: 80 }
  },
  { timestamps: true }
);

const interviewAnswerSchema = new Schema(
  {
    question: { type: String, required: true, trim: true, maxlength: 2000 },
    answer: { type: String, required: true, trim: true, maxlength: 12000 },
    model: { type: String, default: "", trim: true, maxlength: 80 }
  },
  { timestamps: true }
);

const interviewSchema = new Schema(
  {
    questions: { type: [String], default: [] },
    answers: { type: [interviewAnswerSchema], default: [] },
    model: { type: String, default: "", trim: true, maxlength: 80 },
    generatedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

const ratingsSchema = new Schema(
  {
    overall: { type: Number, default: null, min: 0, max: 5 },
    recommendPercent: { type: Number, default: null, min: 0, max: 100 },
    ceoApproval: { type: Number, default: null, min: 0, max: 100 },
    categories: {
      careerOpportunities: { type: Number, default: null, min: 0, max: 5 },
      compensation: { type: Number, default: null, min: 0, max: 5 },
      culture: { type: Number, default: null, min: 0, max: 5 },
      seniorManagement: { type: Number, default: null, min: 0, max: 5 },
      workLifeBalance: { type: Number, default: null, min: 0, max: 5 }
    },
    pros: { type: [String], default: [] },
    cons: { type: [String], default: [] },
    summary: { type: String, default: "", trim: true, maxlength: 600 },
    model: { type: String, default: "", trim: true, maxlength: 80 },
    generatedAt: { type: Date, default: null }
  },
  { _id: false }
);

const companyProfileSchema = new mongoose.Schema(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "JobUser",
      required: true,
      index: true,
      select: false
    },
    company: { type: String, required: true, trim: true, maxlength: 150 },
    website: { type: String, default: "", trim: true, maxlength: 300 },
    notes: { type: String, default: "", trim: true, maxlength: 15000 },
    jobTitle: { type: String, default: "", trim: true, maxlength: 150 },
    jobDescription: { type: String, default: "", trim: true, maxlength: 15000 },
    answers: { type: [answerSchema], default: [] },
    interview: { type: interviewSchema, default: () => ({}) },
    ratings: { type: ratingsSchema, default: () => ({}) }
  },
  { timestamps: true }
);

companyProfileSchema.index({ ownerId: 1, updatedAt: -1 });

export default mongoose.model("CompanyProfile", companyProfileSchema);
