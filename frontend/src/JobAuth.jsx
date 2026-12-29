import { useState } from "react";
import { Eye, EyeOff, LogIn, UserPlus } from "lucide-react";
import { API_URL } from "./api.js";

const GOOGLE_SIGNIN_URL = `${API_URL}/api/auth/google/start`;

export default function JobAuth({ onAuthenticated, request }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const data = await request(
        mode === "login" ? "/api/auth/login" : "/api/auth/signup",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password })
        }
      );
      setPassword("");
      onAuthenticated(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Job account" className="job-auth">
      <h2>{mode === "login" ? "Sign in" : "Create account"}</h2>

      <form onSubmit={submit}>
        <label htmlFor="job-email">Email</label>
        <input
          id="job-email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />

        <label htmlFor="job-password">Password</label>
        <div className="job-auth-password">
          <input
            id="job-password"
            type={showPassword ? "text" : "password"}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            minLength={mode === "signup" ? 12 : undefined}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <button
            type="button"
            className="job-auth-eye"
            onClick={() => setShowPassword((current) => !current)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
          >
            {showPassword
              ? <EyeOff size={18} aria-hidden="true" />
              : <Eye size={18} aria-hidden="true" />}
          </button>
        </div>

        <button type="submit" disabled={busy}>
          {mode === "login"
            ? <LogIn size={18} aria-hidden="true" />
            : <UserPlus size={18} aria-hidden="true" />}
          {busy ? "Working..." : mode === "login" ? "Sign in" : "Create account"}
        </button>
      </form>

      <div className="job-auth-divider" aria-hidden="true">
        <span>or</span>
      </div>

      <a className="google-signin-button" href={GOOGLE_SIGNIN_URL}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.5-.3-2.2H12v4.1h6.5c-.1 1.1-.8 2.7-2.4 3.8l-.02.15 3.5 2.7.24.02c2.2-2 3.5-5 3.5-8.6z"/>
          <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.8-2.9c-1 .7-2.4 1.2-4.1 1.2-3.1 0-5.8-2.1-6.8-5l-.14.01-3.6 2.8-.05.13C3.4 21.3 7.4 24 12 24z"/>
          <path fill="#FBBC05" d="M5.2 14.4c-.2-.7-.4-1.5-.4-2.4s.2-1.7.4-2.4l-.01-.16-3.7-2.9-.12.06C.4 8.3 0 10.1 0 12s.4 3.7 1.2 5.4l4-3z"/>
          <path fill="#EA4335" d="M12 4.6c1.8 0 3 .8 3.7 1.4l3.3-3.2C18 1.2 15.2 0 12 0 7.4 0 3.4 2.7 1.2 6.6l4 3c1-2.9 3.7-5 6.8-5z"/>
        </svg>
        Continue with Google
      </a>

      <button
        type="button"
        className="job-auth-switch"
        onClick={() => {
          setMode(mode === "login" ? "signup" : "login");
          setPassword("");
          setShowPassword(false);
          setError("");
        }}
      >
        {mode === "login"
          ? "New here? Create an account"
          : "Already have an account? Sign in"}
      </button>

      {error && <p role="alert" className="error">{error}</p>}
    </section>
  );
}
