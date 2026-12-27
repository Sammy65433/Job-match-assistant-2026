import { Router } from "express";
import mongoose from "mongoose";

import { requireJobUser } from "../middleware/requireJobUser.js";
import LibraryAnswer, {
  LIBRARY_CATEGORIES
} from "../models/LibraryAnswer.js";

const router = Router();

function cleaned(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
} // end cleaned

function validCategory(value) {
  return LIBRARY_CATEGORIES.includes(value);
} // end validCategory

function validPayload(body) {
  return (
    body &&
    typeof body === "object" &&
    validCategory(body.category) &&
    cleaned(body.question, 300).length > 0 &&
    cleaned(body.answer, 8000).length > 0
  );
} // end validPayload

router.use(requireJobUser);

router.get("/", async (req, res) => {
  try {
    const answers = await LibraryAnswer.find({ ownerId: req.jobUser.id })
      .sort({ category: 1, question: 1 })
      .lean();

    return res.json({ answers });
  } catch (error) {
    console.error("Could not load library answers:", error);
    return res.status(500).json({ error: "Could not load answers." });
  }
});

router.post("/", async (req, res) => {
  const body = req.body ?? {};

  if (!validPayload(body)) {
    return res.status(400).json({ error: "Invalid answer." });
  }

  try {
    const answer = await LibraryAnswer.create({
      ownerId: req.jobUser.id,
      category: body.category,
      question: cleaned(body.question, 300),
      answer: cleaned(body.answer, 8000),
      source: cleaned(body.source, 40) || "manual"
    });

    return res.status(201).json({ answer });
  } catch (error) {
    console.error("Could not save answer:", error);
    return res.status(500).json({ error: "Could not save answer." });
  }
});

router.patch("/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: "Invalid answer id." });
  }

  const body = req.body ?? {};
  const update = {};

  if (Object.prototype.hasOwnProperty.call(body, "category")) {
    if (!validCategory(body.category)) {
      return res.status(400).json({ error: "Invalid category." });
    }

    update.category = body.category;
  } // end if category

  if (Object.prototype.hasOwnProperty.call(body, "question")) {
    const question = cleaned(body.question, 300);

    if (!question) {
      return res.status(400).json({ error: "Question cannot be empty." });
    }

    update.question = question;
  } // end if question

  if (Object.prototype.hasOwnProperty.call(body, "answer")) {
    const answer = cleaned(body.answer, 8000);

    if (!answer) {
      return res.status(400).json({ error: "Answer cannot be empty." });
    }

    update.answer = answer;
  } // end if answer

  if (Object.keys(update).length === 0) {
    return res.status(400).json({ error: "Nothing to update." });
  }

  try {
    const saved = await LibraryAnswer.findOneAndUpdate(
      { _id: req.params.id, ownerId: req.jobUser.id },
      { $set: update },
      { returnDocument: "after", runValidators: true }
    ).lean();

    if (!saved) {
      return res.status(404).json({ error: "Answer not found." });
    }

    return res.json({ answer: saved });
  } catch (error) {
    console.error("Could not update answer:", error);
    return res.status(500).json({ error: "Could not update answer." });
  }
});

router.delete("/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: "Invalid answer id." });
  }

  try {
    const removed = await LibraryAnswer.findOneAndDelete({
      _id: req.params.id,
      ownerId: req.jobUser.id
    });

    if (!removed) {
      return res.status(404).json({ error: "Answer not found." });
    }

    return res.json({ ok: true });
  } catch (error) {
    console.error("Could not delete answer:", error);
    return res.status(500).json({ error: "Could not delete answer." });
  }
});

export default router;
