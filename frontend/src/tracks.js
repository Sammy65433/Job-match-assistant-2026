
export const MATCH_ALERT_THRESHOLD = 8;

export const FIT_TIERS = [
  {
    min: 9,
    label: "Perfect fit",
    tagline: "Spot-on! This is your ideal fit — go for it.",
    tone: "perfect"
  },
  {
    min: 8,
    label: "Great fit",
    tagline: "Strong match — definitely worth applying.",
    tone: "great"
  },
  {
    min: 7,
    label: "Good fit",
    tagline: "Solid overlap — review the listing and apply.",
    tone: "good"
  },
  {
    min: 5,
    label: "Possible fit",
    tagline: "Some overlap — check the details before applying.",
    tone: "possible"
  },
  {
    min: 1,
    label: "Stretch",
    tagline: "Low overlap — apply only if the role still fits your goals.",
    tone: "stretch"
  }
];

export function fitForScore(score) {
  if (typeof score !== "number" || score <= 0) return null;
  return FIT_TIERS.find((tier) => score >= tier.min) ?? FIT_TIERS.at(-1);
}

export function formatScore(score) {
  return Number(score).toFixed(1);
}

export const MODES = {
  remote: "Remote",
  hybrid: "Hybrid",
  "in-person": "In person"
};

export const AREAS = {
  los_angeles: "Los Angeles area",
  newark: "Newark / NYC area"
};

export const INDUSTRIES = {
  healthcare: "Healthcare & medical",
  finance: "Finance & banking",
  government: "Government & public sector",
  aerospace: "Aerospace & defense",
  energy: "Energy & utilities",
  education: "Education",
  nonprofit: "Nonprofit",
  travel: "Travel & hospitality",
  retail: "Retail & e-commerce",
  media: "Media & entertainment",
  real_estate: "Real estate",
  manufacturing: "Manufacturing & industrial",
  technology: "Software & IT"
};

export const LEVELS = {
  "entry-level": "New grad / junior / intern"
};

export const TRACKS = {
  software: {
  label: "Software engineer",
  modes: ["remote", "hybrid", "in-person"],
  defaultSkills: "JavaScript, React, React Router, Node.js, Express, MongoDB, Mongoose, REST APIs, CRUD, Python, SQL, HTML, CSS, Git, TypeScript, Tailwind CSS, Supabase",
},
data: {
  label: "Data analyst",
  modes: ["remote", "hybrid", "in-person"],
  defaultSkills: "Python, SQL, SQLite, ETL, data modeling, star schema, data validation, Excel, Tableau, Power BI, data visualization, reporting",
},
audio: {
  label: "Audio engineer",
  modes: ["remote", "hybrid", "in-person"],
  defaultSkills: "Pro Tools, Logic Pro, Ableton Live, audio engineering, audio recording, audio editing, vocal tracking, vocal production, vocal tuning, mixing, mastering, sound design, live sound, signal flow, microphone placement, EQ, compression, reverb, delay, music production, composition, studio sessions, session file organization",
},
operations: {
  label: "Client operations analyst",
  modes: ["remote", "hybrid", "in-person"],
  defaultSkills: "Client services, client servicing, account management, account onboarding, customer service, customer success, operations, business operations, process documentation, standard operating procedures, quality assurance, quality control, data quality, issue escalation, stakeholder management, project coordination, implementation specialist, Excel, SQL, Python, CRM, Salesforce, reporting, dashboards, Jira, attention to detail, problem solving, communication, time management",
},
"ai-audio": {
  label: "AI audio engineer",
  modes: ["remote", "hybrid"],
  defaultSkills: "Python, JavaScript, machine learning, deep learning, generative AI, audio engineering, audio recording, mixing, mastering, sound design, Pro Tools, Logic Pro, Ableton Live, signal flow, microphone placement, EQ, compression, speech recognition, text-to-speech, voice synthesis, audio annotation, data annotation, audio quality assurance, REST APIs, JSON, pandas, NumPy, Git, GitHub, pytest, debugging",
},
ai: {
  label: "AI solutions developer",
  modes: ["remote", "hybrid"],
  defaultSkills: "Python, generative AI, LLMs, large language models, prompt engineering, AI application development, RAG, LangChain, FastAPI, Docker, deep learning, REST APIs, JSON, Git, GitHub, uv, pytest, debugging, responsible AI, OpenAI API, Hugging Face, pandas, Streamlit",
},
"ai-engineer": {
  label: "AI engineer",
  modes: ["remote", "hybrid"],
  defaultSkills: "Python, generative AI, LLMs, large language models, prompt engineering, RAG, embeddings, vector databases, LangChain, FastAPI, Docker, deep learning, OpenAI API, Hugging Face, REST APIs, JSON, pandas, NumPy, SQL, Git, GitHub, uv, pytest, debugging, responsible AI",
},
"gen-ai-engineer": {
  label: "Gen AI engineer",
  modes: ["remote", "hybrid"],
  defaultSkills: "Python, Generative AI, Generative Artificial Intelligence (AI), GenAI, LLMs, large language models, prompt engineering, RAG, embeddings, vector databases, LangChain, LlamaIndex, FastAPI, Docker, deep learning, OpenAI API, Hugging Face, transformers, model evaluation, fine-tuning, REST APIs, JSON, pandas, NumPy, SQL, Git, GitHub, uv, pytest, debugging, responsible AI",
},


};

export function parseSkills(text) {
  const seen = new Set();

  return String(text || "")
    .split(/[,;\n]+/)
    .map((skill) =>
      skill
        .replace(/^[\s•·\-*]+/, "")
        .replace(/[\s•·\-*]+$/, "")
        .trim()
        .slice(0, 100)
    )
    .filter((skill) => {
      if (!skill || seen.has(skill.toLowerCase())) return false;
      seen.add(skill.toLowerCase());
      return true;
    })
    .slice(0, 100);
}

