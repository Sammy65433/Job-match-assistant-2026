import mongoose from "mongoose";

import { TRACKS } from "../config.js";

const resumeDraftSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "JobUser",
      required: true,
      index: true,
      select: false
    },
    track: {
      type: String,
      enum: TRACKS,
      required: true
    },
    company: { type: String, required: true, trim: true, maxlength: 150 },
    role: { type: String, required: true, trim: true, maxlength: 150 },
    jobDescription: {
      type: String,
      default: "",
      trim: true,
      maxlength: 15000
    },
    resumeText: {
      type: String,
      default: "",
      trim: true,
      maxlength: 20000,
      select: false
    },
    resume: { type: String, required: true, trim: true, maxlength: 12000 },
    emphasis: { type: [String], default: [] },
    model: { type: String, default: "", trim: true, maxlength: 80 }
  },
  { timestamps: true }
);

resumeDraftSchema.index({ ownerId: 1, updatedAt: -1 });

export default mongoose.model("ResumeDraft", resumeDraftSchema);
