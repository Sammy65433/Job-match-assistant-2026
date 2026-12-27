import { useEffect, useMemo, useRef, useState } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";

const CATEGORIES = [
  ["right-to-work", "Right to work"],
  ["pay", "Pay"],
  ["availability", "Availability"],
  ["location", "Where you live"],
  ["education", "Education"],
  ["contact", "Contact"],
  ["work-history", "Work history"],
  ["your-words", "In your own words"]
];

const CATEGORY_LABELS = Object.fromEntries(CATEGORIES);

const SUGGESTED_QUESTIONS = {
  "right-to-work": [
    "Are you authorized to work in the United States?",
    "Will you now or in the future require visa sponsorship?",
    "What is your citizenship or work authorization status?"
  ],
  pay: [
    "What are your salary expectations?",
    "What is your current or most recent salary?",
    "What is your desired hourly rate?"
  ],
  availability: [
    "What is your notice period?",
    "When can you start a new role?",
    "Are you available for full-time work?"
  ],
  location: [
    "What is your ZIP code?",
    "Are you willing to relocate?",
    "Are you willing to travel for work?",
    "What is your street address?"
  ],
  education: [
    "What is your highest level of education?",
    "What are your education dates?",
    "What degree or certification do you hold?"
  ],
  contact: [
    "LinkedIn profile URL",
    "Portfolio or GitHub URL",
    "Phone number",
    "Preferred contact method"
  ],
  "work-history": [
    "Describe your current or most recent role",
    "Why did you leave your last job?",
    "What are your strongest professional achievements?"
  ],
  "your-words": [
    "Why are you looking for a new role?",
    "Tell us about yourself",
    "What makes you a strong candidate?"
  ]
};

function emptyForm(category = "right-to-work") {
  return { category, question: "", answer: "" };
} // end emptyForm

export default function AnswerLibraryView({ request }) {
  const [answers, setAnswers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(() => emptyForm());
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const requestRef = useRef(request);
  requestRef.current = request;

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const data = await requestRef.current("/api/library-answers");

        if (active) {
          setAnswers(Array.isArray(data.answers) ? data.answers : []);
        }
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    } // end load

    void load();

    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const tokens = query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 8);

    return answers.filter((answer) => {
      if (!tokens.length) return true;

      const text = `${answer.question} ${answer.answer} ${
        CATEGORY_LABELS[answer.category] || answer.category
      }`
        .toLowerCase();

      return tokens.every((token) => text.includes(token));
    });
  }, [answers, query]);

  const grouped = useMemo(() => {
    const groups = new Map();

    for (const answer of filtered) {
      const list = groups.get(answer.category) || [];
      list.push(answer);
      groups.set(answer.category, list);
    }

    return CATEGORIES.map(([id, label]) => ({
      id,
      label,
      answers: groups.get(id) || []
    })).filter((group) => group.answers.length > 0);
  }, [filtered]);

  async function createAnswer(event) {
    event.preventDefault();

    if (!form.question.trim() || !form.answer.trim()) {
      setError("Add both a question and an answer.");
      return;
    }

    setBusy(true);
    setError("");

    try {
      const data = await requestRef.current("/api/library-answers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });

      setAnswers((current) => [...current, data.answer]);
      setForm(emptyForm(form.category));
      setAdding(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  } // end createAnswer

  function startEdit(answer) {
    setEditingId(answer._id);
    setEditForm({
      category: answer.category,
      question: answer.question,
      answer: answer.answer
    });
  } // end startEdit

  async function saveEdit(event) {
    event.preventDefault();

    if (!editForm.question.trim() || !editForm.answer.trim()) {
      setError("Question and answer cannot be empty.");
      return;
    }

    setBusy(true);
    setError("");

    try {
      const data = await requestRef.current(
        `/api/library-answers/${encodeURIComponent(editingId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(editForm)
        }
      );

      setAnswers((current) =>
        current.map((item) => (item._id === editingId ? data.answer : item))
      );
      setEditingId(null);
      setEditForm(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  } // end saveEdit

  async function removeAnswer(answer) {
    setBusy(true);
    setError("");

    try {
      await requestRef.current(
        `/api/library-answers/${encodeURIComponent(answer._id)}`,
        { method: "DELETE" }
      );

      setAnswers((current) =>
        current.filter((item) => item._id !== answer._id)
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  } // end removeAnswer

  const suggestions = SUGGESTED_QUESTIONS[form.category] || [];

  return (
    <section aria-label="Answer library" className="answer-library">
      <div className="results-header">
        <div>
          <p className="results-eyebrow">Answer Library</p>
          <h2 className="results-title">What the app knows about you</h2>
          <p className="results-subtitle">
            Standard application answers saved once and reused — work
            authorization, pay, availability, location, contact, and more.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setAdding((current) => !current);
            setForm(emptyForm(form.category));
          }}
        >
          <Plus size={16} aria-hidden="true" />
          {adding ? "Cancel" : "Add answer"}
        </button>
      </div>

      <div className="library-toolbar">
        <div className="app-search library-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search your answers"
            aria-label="Search your answers"
          />
        </div>
        <span className="library-count">
          {filtered.length} of {answers.length} answers
        </span>
      </div>

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}

      {adding && (
        <form className="library-form" onSubmit={createAnswer}>
          <div className="library-form-row">
            <label>
              Category
              <select
                value={form.category}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    category: event.target.value,
                    question: ""
                  }))
                }
              >
                {CATEGORIES.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="library-form-question">
              Question
              <input
                type="text"
                value={form.question}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    question: event.target.value
                  }))
                }
                placeholder="e.g. Are you authorized to work in the US?"
                maxLength={300}
                required
              />
            </label>
          </div>

          {suggestions.length > 0 && (
            <div className="library-suggestions">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  className="secondary"
                  onClick={() =>
                    setForm((current) => ({
                      ...current,
                      question: suggestion
                    }))
                  }
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}

          <label>
            Your answer
            <textarea
              value={form.answer}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  answer: event.target.value
                }))
              }
              placeholder="The exact wording you'd want on an application…"
              rows={3}
              maxLength={8000}
              required
            />
          </label>

          <div className="library-form-actions">
            <button type="submit" disabled={busy}>
              {busy ? "Saving..." : "Save answer"}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => setAdding(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading && <p>Loading your answers...</p>}

      {!loading && !error && answers.length === 0 && !adding && (
        <p>
          No answers yet. Add the questions employers always ask — work
          authorization, salary expectations, notice period — so they're ready
          the next time you apply.
        </p>
      )}

      {!loading && answers.length > 0 && filtered.length === 0 && (
        <p>No answers match “{query.trim()}”.</p>
      )}

      {!loading &&
        grouped.map((group) => (
          <section className="library-group" key={group.id}>
            <h3>
              {group.label}{" "}
              <span className="library-group-count">{group.answers.length}</span>
            </h3>
            <ul className="library-list">
              {group.answers.map((answer) =>
                editingId === answer._id ? (
                  <li key={answer._id} className="library-editing">
                    <form onSubmit={saveEdit}>
                      <label>
                        Category
                        <select
                          value={editForm.category}
                          onChange={(event) =>
                            setEditForm((current) => ({
                              ...current,
                              category: event.target.value
                            }))
                          }
                        >
                          {CATEGORIES.map(([id, label]) => (
                            <option key={id} value={id}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Question
                        <input
                          type="text"
                          value={editForm.question}
                          onChange={(event) =>
                            setEditForm((current) => ({
                              ...current,
                              question: event.target.value
                            }))
                          }
                          maxLength={300}
                          required
                        />
                      </label>
                      <label>
                        Your answer
                        <textarea
                          value={editForm.answer}
                          onChange={(event) =>
                            setEditForm((current) => ({
                              ...current,
                              answer: event.target.value
                            }))
                          }
                          rows={3}
                          maxLength={8000}
                          required
                        />
                      </label>
                      <div className="library-form-actions">
                        <button type="submit" disabled={busy}>
                          {busy ? "Saving..." : "Save"}
                        </button>
                        <button
                          type="button"
                          className="secondary"
                          onClick={() => {
                            setEditingId(null);
                            setEditForm(null);
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  </li>
                ) : (
                  <li key={answer._id}>
                    <div className="library-item-main">
                      <strong>{answer.question}</strong>
                      <p>{answer.answer}</p>
                      {answer.source && answer.source !== "manual" && (
                        <small>Source: {answer.source}</small>
                      )}
                    </div>
                    <div className="library-item-actions">
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => startEdit(answer)}
                        disabled={busy}
                        aria-label={`Edit answer: ${answer.question}`}
                      >
                        <Pencil size={14} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => removeAnswer(answer)}
                        disabled={busy}
                        aria-label={`Delete answer: ${answer.question}`}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                )
              )}
            </ul>
          </section>
        ))}
    </section>
  );
} // end AnswerLibraryView
