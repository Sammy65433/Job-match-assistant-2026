import { Router } from "express";
import rateLimit from "express-rate-limit";

import { importJobFromUrl, JobImportError } from "../jobImport.js";
import { requireJobUser } from "../middleware/requireJobUser.js";

const router = Router();

const importLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many imports. Wait a few minutes and try again." }
});

router.use(requireJobUser);

router.post("/", importLimiter, async (req, res) => {
  try {
    const result = await importJobFromUrl(req.body?.url);
    return res.json(result);
  } catch (error) {
    if (error instanceof JobImportError) {
      return res.status(error.status).json({ error: error.message });
    }

    if (error?.name === "TimeoutError" || error?.name === "AbortError") {
      return res
        .status(504)
        .json({ error: "The job page took too long to respond." });
    }

    console.error("Job import failed:", error);
    return res.status(502).json({ error: "Could not import that job link." });
  }
});

export default router;
