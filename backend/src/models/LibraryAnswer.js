import mongoose from "mongoose";

const { Schema } = mongoose;

export const LIBRARY_CATEGORIES = [
  "right-to-work",
  "pay",
  "availability",
  "location",
  "education",
  "contact",
  "work-history",
  "your-words"
];

const libraryAnswerSchema = new mongoose.Schema(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "JobUser",
      required: true,
      index: true
    },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
      enum: LIBRARY_CATEGORIES
    },
    question: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300
    },
    answer: {
      type: String,
      required: true,
      trim: true,
      maxlength: 8000
    },
    source: {
      type: String,
      default: "manual",
      trim: true,
      maxlength: 40
    }
  },
  { timestamps: true }
);

libraryAnswerSchema.index({ ownerId: 1, category: 1 });

export default mongoose.model("LibraryAnswer", libraryAnswerSchema);
