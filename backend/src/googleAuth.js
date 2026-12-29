import crypto from "node:crypto";

import { OAuth2Client } from "google-auth-library";
import jwt from "jsonwebtoken";
import JobUser from "./models/JobUser.js";

const googleClient = new OAuth2Client();

const STATE_COOKIE = "jat_google_state";
const STATE_MAX_AGE_MS = 10 * 60 * 1000;

function issueToken(user) {
  return jwt.sign(
    { sub: user.id },
    process.env.JOB_AUTH_SECRET,
    {
      algorithm: "HS256",
      expiresIn: "12h",
      issuer: "job-match-assistant"
    }
  );
}

function sessionFor(user) {
  return {
    token: issueToken(user),
    user: { id: user.id, email: user.email }
  };
}

function frontendOrigin() {
  return (process.env.FRONTEND_ORIGIN || "http://localhost:5173").replace(
    /\/+$/,
    ""
  );
}

function redirectUri(req) {
  if (process.env.GOOGLE_REDIRECT_URI) {
    return process.env.GOOGLE_REDIRECT_URI;
  }

  const proto =
    req.headers["x-forwarded-proto"] || req.protocol || "https";

  return `${proto}://${req.get("host")}/api/auth/google/callback`;
}

function cookieValue(req, name) {
  const header = req.headers.cookie || "";

  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");

    if (key === name) {
      try {
        return decodeURIComponent(rest.join("="));
      } catch {
        return "";
      }
    }
  }

  return "";
}

/* Shared account resolution for both the GIS credential POST and the
 * redirect flow. Returns { session } or { error, status }. */
async function sessionForGooglePayload(payload) {
  if (!payload?.sub || !payload.email || payload.email_verified !== true) {
    return { error: "Google account not verified.", status: 401 };
  }

  // Never merge an existing password account using email alone.
  let user = await JobUser.findOne({ googleSub: payload.sub });

  if (!user) {
    const existingEmail = await JobUser.findOne({
      email: payload.email.toLowerCase()
    });

    if (existingEmail) {
      return {
        error:
          "An account with this email already exists. Sign in with its original method.",
        status: 409
      };
    }

    user = await JobUser.create({
      email: payload.email.toLowerCase(),
      googleSub: payload.sub
    });
  }

  return { session: sessionFor(user) };
}

export async function signInWithGoogle(req, res) {
  const { credential } = req.body ?? {};

  if (
    typeof credential !== "string" ||
    !credential ||
    credential.length > 10000
  ) {
    return res.status(400).json({ error: "Google credential required." });
  }

  if (!process.env.GOOGLE_CLIENT_ID || !process.env.JOB_AUTH_SECRET) {
    return res.status(503).json({ error: "Google sign-in is not configured." });
  }

  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID
    });

    const result = await sessionForGooglePayload(ticket.getPayload());

    if (result.error) {
      return res.status(result.status).json({ error: result.error });
    }

    return res.json(result.session);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        error: "Account already exists. Sign in with its original method."
      });
    }

    console.error("Google sign-in verification failed:", error.message);
    return res.status(401).json({ error: "Google sign-in failed." });
  }
}

/* Redirect flow: full-page navigation to Google and back. Avoids the GIS
 * popup/postMessage path that silently drops credentials on some browsers. */
export function googleSignInStart(req, res) {
  const clientId = process.env.GOOGLE_CLIENT_ID;

  if (!clientId || !process.env.JOB_AUTH_SECRET) {
    return res
      .status(503)
      .json({ error: "Google sign-in is not configured." });
  }

  const state = crypto.randomBytes(16).toString("hex");

  res.cookie(STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: req.secure || req.headers["x-forwarded-proto"] === "https",
    maxAge: STATE_MAX_AGE_MS,
    path: "/api/auth"
  });

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri(req));
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("prompt", "select_account");

  return res.redirect(url.toString());
}

export async function googleSignInCallback(req, res) {
  const frontend = frontendOrigin();
  const fail = (reason) =>
    res.redirect(`${frontend}/?auth_error=${encodeURIComponent(reason)}`);

  const { code, state, error } = req.query ?? {};

  if (error) {
    return fail(String(error));
  }

  const expectedState = cookieValue(req, STATE_COOKIE);
  res.clearCookie(STATE_COOKIE, { path: "/api/auth" });

  if (
    typeof state !== "string" ||
    !expectedState ||
    state !== expectedState ||
    typeof code !== "string" ||
    !code
  ) {
    return fail("state_mismatch");
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret || !process.env.JOB_AUTH_SECRET) {
    return fail("not_configured");
  }

  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri(req),
        grant_type: "authorization_code"
      })
    });

    const tokens = await tokenResponse.json().catch(() => ({}));

    if (!tokenResponse.ok || typeof tokens.id_token !== "string") {
      console.error(
        "Google code exchange failed:",
        tokens?.error || tokenResponse.status
      );
      return fail("exchange_failed");
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: tokens.id_token,
      audience: clientId
    });

    const result = await sessionForGooglePayload(ticket.getPayload());

    if (result.error) {
      return fail(result.error);
    }

    const payload = encodeURIComponent(JSON.stringify(result.session));

    return res.redirect(`${frontend}/#jobauth=${payload}`);
  } catch (err) {
    console.error("Google redirect sign-in failed:", err.message);
    return fail("google_failed");
  }
}
