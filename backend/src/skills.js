/* Skill vocabularies used for fit scoring and resume comparisons.
 * Related spellings share one group so a listing that says "LLM" still
 * matches someone whose profile says "large language models".
 */

/* Scientific-computing vocabulary shared by the engineering-flavored tracks.
 * Listings for ML-for-science, simulation, and engineering roles use terms
 * like CFD or surrogate modeling that never appear in generic SWE posts —
 * without these groups they score as "not enough recognized skills".
 */
const SCIENTIFIC_COMPUTING = [
  ["matlab"],
  ["simulation", "simulations", "computational simulation"],
  ["cfd", "computational fluid dynamics"],
  ["finite element", "finite element analysis"],
  ["molecular dynamics"],
  [
    "surrogate modeling", "surrogate models", "surrogate model",
    "reduced-order modeling", "digital twin", "digital twins"
  ],
  ["numerical modeling", "numerical methods", "numerical simulation"],
  ["multiphysics", "multi-physics", "multi physics"],
  ["fluid mechanics", "heat transfer", "thermal management"],
  ["materials science", "corrosion"]
];

const SKILL_GROUPS = {
  software: [
    "javascript", "typescript", "react", "node.js", "express", "mongodb",
    "sql", "postgresql", "python", "java", "html", "css", "git",
    ["rest apis", "rest api", "apis", "api"], "graphql", "docker", "aws", "next.js", "vue", "angular",
    "c#", ".net", "php", ["tailwind", "tailwind css", "tailwindcss"], "redux",
    "full stack", "full-stack", "fullstack",
    "front end", "frontend", "front-end", "back end", "backend", "back-end",
    "devops", "dev ops", "software engineer", "software developer",
    "software programmer", "software programmers", "programmer",
    "data engineer", "data engineers", "data analyst", "data analysts",
    "data scientist", "data scientists", "data science", "data engineering",
    "data analytics", "business intelligence", "machine learning",
    "artificial intelligence", "deep learning",
    "generative ai", "genai", "llm", "large language models",
    "prompt engineering", "rag", "retrieval augmented generation",
    "nlp", "natural language processing", "openai", "chatgpt",
    "langchain", "embeddings", "vector databases", "fine-tuning",
    "model evaluation", "hugging face",
    "microservices", "kubernetes", "k8s", "ci/cd",
    "continuous integration", "continuous deployment", "agile", "scrum",
    "spring boot", "spring framework", "hibernate", "linux", "nosql",
    "redis", "elasticsearch", "kafka", "rabbitmq", "system design",
    "design patterns", "data structures", "algorithms",
    "unit testing", "unit tests", "test-driven development", "tdd",
    "object oriented", "oop", "soap", "grpc", "websocket",
    "web sockets", "responsive design", "jira", "confluence",
    "gitlab", "bitbucket", "npm", "yarn", "webpack", "vite",
    "eslint", "jest", "cypress", "selenium", "postman", "swagger",
    "openapi", "oauth", "jwt", "authentication", "authorization",
    ...SCIENTIFIC_COMPUTING
  ],
  data: [
    "sql", "python", "excel", "tableau", "power bi", "etl",
    "data analysis", "data visualization", "data modeling", "looker",
    "snowflake", "dbt", "statistics", "sqlite", "pandas", "bigquery",
    "data engineer", "data engineers", "data analyst", "data analysts",
    "data scientist", "data scientists", "data science", "data engineering",
    "data analytics", "data pipeline", "data pipelines", "data warehouse",
    "data lake", "data infrastructure", "business intelligence",
    "bi analyst", "bi analysts", "machine learning", "artificial intelligence",
    "deep learning", "nlp", "natural language processing", "computer vision",
    "big data", "spark", "pyspark", "hadoop", "kafka", "airflow",
    "java", "scala", "matlab", "sas", "qlik", "microstrategy",
    "power query", "vba", "hypothesis testing", "a/b testing", "ab testing",
    "regression", "classification", "clustering", "neural networks",
    "llm", "generative ai", "genai", "chatgpt", "openai", "langchain",
    "vector databases", "embeddings", "rag", "prompt engineering",
    "pytorch", "tensorflow", "keras", "xgboost", "scikit-learn",
    "scikit learn", "feature engineering", "redshift", "databricks",
    "azure", "aws", "gcp", "google cloud", "amazon web services"
  ],
  audio: [
    ["pro tools", "protools", "avid pro tools"],
    ["logic pro", "logic pro x", "logicpro"],
    ["ableton live", "ableton", "ableton live suite"],
    ["audio engineering", "audio engineer", "recording engineer", "sound engineer"],
    ["audio editing", "audio editor", "audio post production", "audio post-production"],
    ["audio recording", "recording", "record audio", "audio capture"],
    ["vocal tracking", "vocal recording", "voice tracking", "voice recording"],
    ["vocal production", "voice production"],
    ["vocal tuning", "pitch correction", "autotune", "auto-tune"],
    ["mixing", "audio mixing", "mix engineer", "mixdown", "mix-down",
      "audio mixer", "mixer", "sound board", "digital mixer"],
    ["mastering", "audio mastering", "mastering engineer"],
    ["sound design", "sound designer", "sound effects", "sfx",
      "spatial audio", "soundscape"],
    ["audio middleware", "fmod", "wwise", "game audio middleware"],
    ["live sound", "live audio", "front of house", "foh", "monitor engineer"],
    ["signal flow", "signal chain", "audio routing"],
    ["microphone placement", "mic placement", "microphone technique", "mic setup"],
    ["studio sessions", "studio session", "studio recording"],
    ["podcast production", "podcast editing", "podcasting"],
    ["digital audio workstation", "daw"],
    ["music production", "music producer", "composition"],
    ["eq", "equalization"],
    ["compression", "audio compression"],
    ["reverb", "delay"],
    ["session file organization", "session organization", "session backups"],
    ["audio visual", "audiovisual", "audio-visual", "audio/video",
      "av", "av technician",
      "av engineer", "av engineering", "av design"],
    ["av integration", "av systems", "av project manager", "codec",
      "crestron", "extron", "biamp", "q-sys", "qsys", "control system",
      "touch panel", "acoustic treatment", "acoustics", "conference room",
      "dsp", "zoom rooms", "teams rooms"],
    ["audio quality assurance", "audio qa", "audio annotation",
      "data annotation", "annotation", "labeling", "waveform",
      "clipping", "distortion", "dropout", "dropouts", "audio artifacts",
      "audio quality", "audio review", "media review", "audio tools",
      "audio software"],
    ["live events", "live event", "event production", "event technician",
      "live production", "concert production", "touring", "stage manager"],
    ["sound reinforcement", "pa system", "line array", "loudspeaker",
      "speaker system", "stage monitor", "backline", "rf system",
      "wireless microphone", "in-ear monitors", "iem", "headset"],
    ["broadcast", "broadcast engineering", "rf engineer", "television",
      "tv production", "radio broadcasting"],
    ["game audio", "audio for games", "game sound"],
    ["foley", "field recording", "location sound", "dialogue editing",
      "adr", "automated dialogue replacement", "dubbing", "localization",
      "sound editing", "audio post"],
    ["video production", "video engineer", "video switching", "switcher",
      "technical director", "video wall", "led wall", "projector",
      "lighting design", "stage lighting", "dmx"]
  ],
  operations: [
    "client services", "client servicing", "client service",
    "client relationship", "client relationships",
    "account management", "account manager", "account executive",
    "account onboarding", "account servicing", "account coordinator",
    "customer service", "customer success", "customer support",
    "operations", "operations analyst", "business operations",
    "office operations", "project coordination", "program coordination",
    "implementation specialist", "implementation analyst",
    "process documentation", "process improvement",
    "standard operating procedures", "sop", "workflow documentation",
    "quality assurance", "quality control", "data quality",
    "issue escalation", "escalation", "ticketing", "help desk",
    "stakeholder management", "stakeholder communication",
    "deadline management", "time management", "prioritization",
    "problem solving", "attention to detail", "detail oriented",
    "communication", "written communication", "verbal communication",
    "interpersonal skills", "teamwork", "collaboration",
    "project management", "program management", "onboarding",
    "account reconciliation", "reconciliation", "data entry",
    "data validation", "crm", "salesforce", "hubspot",
    "excel", "microsoft excel", "google sheets", "sql", "python",
    "reporting", "dashboards", "tableau", "power bi", "jira",
    "confluence", "workflow", "workflow management", "case management",
    "risk management", "compliance", "audit", "documentation",
    "administrative", "office administration", "scheduling",
    "vendor management", "contract management", "service level",
    "kpi", "metrics", "scorecard"
  ],
  ai: [
    ["python"],
    ["generative ai", "genai", "gen ai"],
    ["large language models", "large language model", "llms", "llm"],
    ["prompt engineering", "prompt engineer", "prompting"],
    ["ai application development", "application development", "app development"],
    ["openai", "openai api"],
    ["hugging face", "huggingface"],
    ["rest api", "rest apis", "api", "apis"],
    ["json"],
    ["git"],
    ["github"],
    ["uv"],
    ["testing", "pytest", "unit testing", "unit tests"],
    ["debugging", "debug"],
    ["responsible ai", "ai ethics"],
    ["pandas"],
    ["streamlit"],
    ["machine learning"],
    ["deep learning"],
    ["nlp", "natural language processing"],
    ["computer vision"],
    ["embeddings"],
    ["vector databases", "vector database", "vector db"],
    ["langchain"],
    ["llamaindex", "llama index"],
    ["fastapi"],
    ["flask"],
    ["django"],
    ["model evaluation"],
    ["fine-tuning", "fine tuning"],
    ["transformers"],
    ["pytorch"],
    ["tensorflow"],
    ["scikit-learn", "scikit learn", "sklearn"],
    ["numpy"],
    ["jupyter"],
    ["docker"],
    ["aws"],
    ["azure"],
    ["gcp"],
    ["sql"],
    ["rag", "retrieval augmented generation"],
    ["artificial intelligence"],
    ["data engineer", "data engineers", "data analyst", "data analysts",
      "data scientist", "data scientists", "data science"],
    ["full stack", "full-stack", "fullstack"],
    ["frontend", "front-end", "front end"],
    ["backend", "back-end", "back end"],
    ["software engineer", "software developer", "software programmer"],
    ["javascript"],
    ["typescript"],
    ["react"],
    ["node.js"],
    ["java"],
    ["mongodb"],
    ["postgresql", "postgres"],
    ["nosql"],
    ["redis"],
    ["kafka"],
    ["graphql"],
    ["microservices"],
    ["agile", "scrum"],
    ["ci/cd", "continuous integration"],
    ["statistics"],
    ["excel"],
    ["tableau"],
    ["power bi"],
    ["etl"],
    ["data pipelines", "data pipeline"],
    ...SCIENTIFIC_COMPUTING
  ],
  "ai-engineer": [
    ["python"],
    ["generative ai", "genai", "gen ai"],
    ["large language models", "large language model", "llms", "llm"],
    ["prompt engineering", "prompt engineer", "prompting"],
    ["machine learning", "ml"],
    ["deep learning"],
    ["nlp", "natural language processing"],
    ["computer vision"],
    ["rag", "retrieval augmented generation"],
    ["embeddings"],
    ["vector databases", "vector database", "vector db", "pinecone", "weaviate", "pgvector"],
    ["langchain"],
    ["llamaindex", "llama index"],
    ["openai", "openai api"],
    ["hugging face", "huggingface"],
    ["transformers"],
    ["pytorch"],
    ["tensorflow"],
    ["scikit-learn", "scikit learn", "sklearn"],
    ["model evaluation", "model evals", "llm evaluation", "evals"],
    ["fine-tuning", "fine tuning"],
    ["mlops"],
    ["model deployment", "deploy models", "model serving"],
    ["fastapi"],
    ["flask"],
    ["django"],
    ["rest api", "rest apis", "apis", "api"],
    ["json"],
    ["docker"],
    ["kubernetes"],
    ["aws", "amazon web services"],
    ["azure"],
    ["gcp", "google cloud"],
    ["sql"],
    ["spark", "pyspark"],
    ["airflow"],
    ["pandas"],
    ["numpy"],
    ["streamlit"],
    ["git"],
    ["github"],
    ["ci/cd", "continuous integration"],
    ["uv"],
    ["testing", "pytest", "unit testing", "unit tests"],
    ["debugging", "debug"],
    ["responsible ai", "ai ethics"],
    ["jupyter"],
    ["artificial intelligence"],
    ["data engineer", "data engineers", "data analyst", "data analysts",
      "data scientist", "data scientists", "data science"],
    ["full stack", "full-stack", "fullstack"],
    ["frontend", "front-end", "front end"],
    ["backend", "back-end", "back end"],
    ["software engineer", "software developer", "software programmer"],
    ["javascript"],
    ["typescript"],
    ["react"],
    ["node.js"],
    ["java"],
    ["mongodb"],
    ["postgresql", "postgres"],
    ["nosql"],
    ["redis"],
    ["kafka"],
    ["graphql"],
    ["microservices"],
    ["agile", "scrum"],
    ["statistics"],
    ["excel"],
    ["tableau"],
    ["power bi"],
    ["etl"],
    ["data pipelines", "data pipeline"],
    ...SCIENTIFIC_COMPUTING
  ],
  "gen-ai-engineer": [
    ["python"],
    ["generative ai", "generative artificial intelligence", "genai", "gen ai"],
    ["large language models", "large language model", "llms", "llm"],
    ["prompt engineering", "prompt engineer", "prompting"],
    ["rag", "retrieval augmented generation"],
    ["embeddings"],
    ["vector databases", "vector database", "vector db", "pinecone", "weaviate", "pgvector"],
    ["langchain"],
    ["llamaindex", "llama index"],
    ["openai", "openai api"],
    ["hugging face", "huggingface"],
    ["transformers"],
    ["model evaluation", "model evals", "llm evaluation", "evals"],
    ["fine-tuning", "fine tuning"],
    ["deep learning"],
    ["machine learning", "ml"],
    ["nlp", "natural language processing"],
    ["fastapi"],
    ["rest api", "rest apis", "apis", "api"],
    ["json"],
    ["docker"],
    ["aws", "amazon web services"],
    ["azure"],
    ["gcp", "google cloud"],
    ["sql"],
    ["pandas"],
    ["numpy"],
    ["streamlit"],
    ["git"],
    ["github"],
    ["uv"],
    ["testing", "pytest", "unit testing", "unit tests"],
    ["debugging", "debug"],
    ["responsible ai", "ai ethics"],
    ["jupyter"],
    ["artificial intelligence"],
    ["data engineer", "data engineers", "data analyst", "data analysts",
      "data scientist", "data scientists", "data science"],
    ["full stack", "full-stack", "fullstack"],
    ["frontend", "front-end", "front end"],
    ["backend", "back-end", "back end"],
    ["software engineer", "software developer", "software programmer"],
    ["javascript"],
    ["typescript"],
    ["react"],
    ["node.js"],
    ["java"],
    ["mongodb"],
    ["postgresql", "postgres"],
    ["nosql"],
    ["redis"],
    ["kafka"],
    ["graphql"],
    ["microservices"],
    ["agile", "scrum"],
    ["ci/cd", "continuous integration"],
    ["statistics"],
    ["excel"],
    ["tableau"],
    ["power bi"],
    ["etl"],
    ["data pipelines", "data pipeline"],
    ...SCIENTIFIC_COMPUTING
  ]
}; // end SKILL_GROUPS

/* AI audio blends the audio-engineering and AI vocabularies so a listing
 * asking for "pro tools + python" or "TTS + machine learning" scores
 * against both halves of the profile.
 */
SKILL_GROUPS["ai-audio"] = [
  ...SKILL_GROUPS.audio,
  ...SKILL_GROUPS.ai
];

export function cleanSkill(value) {
  return typeof value === "string"
    ? value.trim().toLowerCase().replace(/\s+/g, " ")
    : "";
} // end cleanSkill

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
} // end escapeRegex

export function containsPhrase(text, phrase) {
  return new RegExp(
    `(?<![a-z0-9])${escapeRegex(phrase)}(?![a-z0-9])`
  ).test(text);
} // end containsPhrase

export function buildSkillGroups(track, skills = []) {
  const groups = [];
  const alias = new Map();

  function addGroup(patterns) {
    const cleaned = [...new Set(patterns.map(cleanSkill).filter(Boolean))];
    if (!cleaned.length) return;

    const key = cleaned[0];
    groups.push({ key, patterns: cleaned });
    cleaned.forEach((pattern) => {
      if (!alias.has(pattern)) alias.set(pattern, key);
    });
  } // end addGroup

  (SKILL_GROUPS[track] || []).forEach((entry) => {
    addGroup(Array.isArray(entry) ? entry : [entry]);
  });

  const extras = [...new Set((skills || []).map(cleanSkill).filter(Boolean))];
  extras.forEach((skill) => {
    if (!alias.has(skill)) addGroup([skill]);
  });

  return { groups, alias };
} // end buildSkillGroups

/* Generic role words ("frontend", "backend", "full stack") describe a kind of
 * work rather than a tool. Someone whose profile lists React plainly does
 * frontend work, so those role words count as covered when the underlying
 * stack is present. Group keys (not raw phrases) are used because `have`
 * already maps user skills through the alias table.
 */
const FRONTEND_EVIDENCE = new Set([
  "react", "vue", "angular", "svelte", "next.js", "nuxt", "html", "css",
  "tailwind", "redux", "frontend", "front-end", "front end", "javascript",
  "typescript"
]);

const BACKEND_EVIDENCE = new Set([
  "node.js", "express", "python", "java", "mongodb", "postgresql", "sql",
  "spring boot", "django", "flask", "fastapi", "laravel", ".net", "c#",
  "php", "microservices", "rest apis", "graphql", "nosql", "redis",
  "kafka", "rabbitmq", "backend", "back-end", "back end"
]);

/* Data-track role words. "Data analyst" describes work, not a tool — someone
 * whose profile lists SQL, Excel, or Tableau plainly does analyst work.
 */
const DATA_ANALYST_EVIDENCE = new Set([
  "sql", "excel", "tableau", "power bi", "looker", "qlik", "microstrategy",
  "python", "pandas", "statistics", "etl", "data analysis",
  "data visualization", "power query", "a/b testing", "ab testing",
  "hypothesis testing", "regression", "business intelligence", "sqlite",
  "bigquery", "snowflake", "redshift", "databricks"
]);

const DATA_ENGINEER_EVIDENCE = new Set([
  "sql", "python", "etl", "spark", "pyspark", "hadoop", "kafka", "airflow",
  "dbt", "snowflake", "bigquery", "redshift", "databricks", "scala",
  "data pipeline", "data pipelines", "data warehouse", "data lake",
  "data infrastructure", "docker"
]);

const DATA_SCIENTIST_EVIDENCE = new Set([
  "machine learning", "deep learning", "artificial intelligence",
  "pytorch", "tensorflow", "keras", "scikit-learn", "scikit learn",
  "xgboost", "nlp", "natural language processing", "computer vision",
  "neural networks", "llm", "generative ai", "genai", "gen ai",
  "statistics", "regression", "classification", "clustering",
  "feature engineering", "pandas", "numpy", "jupyter"
]);

/* Audio role words. Owning a workstation (Pro Tools, Logic, Ableton) means
 * the person records and edits — it does not mean they mix, master, or do
 * live sound, so only the engineering/editing/recording roles are implied.
 */
const AUDIO_WORKSTATION_EVIDENCE = new Set([
  "pro tools", "logic pro", "ableton live", "digital audio workstation",
  "daw", "audio recording", "studio sessions", "session file organization"
]);

const DEV_TRACKS = new Set([
  "software", "ai", "ai-engineer", "gen-ai-engineer"
]);

/* Years-of-experience handling. The frontend sends the applicant's years as a
 * sentinel skill ("experience:15") inside the skills list; listings state
 * their ask as "10+ years of experience"-style phrases. Neither is a skill
 * group — both are compared separately and reported as an informational
 * flag, not a scored skill.
 */
const EXPERIENCE_SENTINEL = /^experience\s*:\s*(\d{1,2})$/i;

export function extractExperienceYears(skills) {
  let years = null;

  for (const skill of skills || []) {
    const match = EXPERIENCE_SENTINEL.exec(String(skill).trim());

    if (match) {
      years = Math.max(years ?? 0, Number(match[1]));
    }
  }

  return years;
} // end extractExperienceYears

const EXPERIENCE_PATTERNS = [
  /(\d{1,2})\s*\+?\s*(?:[-–—]\s*\d{1,2}\s*\+?)?\s*years?\b[^.\n]{0,40}?\b(?:experience|exp)\b/gi,
  /\b(?:minimum|min\.?|at least|require[sd]?|must have|prefer(?:red|ably)?|seeking|looking for|plus)\s+(?:of\s+)?(\d{1,2})\s*\+?\s*(?:[-–—]\s*\d{1,2}\s*\+?)?\s*years?\b/gi
];

export function detectExperienceRequired(text) {
  const source = String(text || "");
  let required = null;

  for (const pattern of EXPERIENCE_PATTERNS) {
    pattern.lastIndex = 0;

    let match;

    while ((match = pattern.exec(source))) {
      const years = Number(match[1]);

      if (Number.isFinite(years) && years >= 1 && years <= 40) {
        required = Math.max(required ?? 0, years);
      }
    }
  }

  return required;
} // end detectExperienceRequired

export function isExperienceSentinel(skill) {
  return EXPERIENCE_SENTINEL.test(String(skill || "").trim());
} // end isExperienceSentinel

export function impliedHave(have, track = "software") {
  const set = have instanceof Set ? new Set(have) : new Set(have);
  const has = (evidence) => [...evidence].some((skill) => set.has(skill));

  if (DEV_TRACKS.has(track)) {
    const hasFrontend = has(FRONTEND_EVIDENCE);
    const hasBackend = has(BACKEND_EVIDENCE);

    if (hasFrontend) {
      set.add("frontend");
      set.add("front-end");
      set.add("front end");
    }

    if (hasBackend) {
      set.add("backend");
      set.add("back-end");
      set.add("back end");
    }

    if (hasFrontend && hasBackend) {
      set.add("full stack");
      set.add("full-stack");
      set.add("fullstack");
    }

    /* "Software engineer" is a role, not a tool — anyone with a real dev
     * stack already does this work, so the title words count as covered.
     */
    if (hasFrontend || hasBackend) {
      [
        "software engineer",
        "software developer",
        "software programmer",
        "software programmers",
        "programmer"
      ].forEach((role) => set.add(role));
    }

    /* The AI tracks fold every data role into one "data engineer" group.
     * A Python + SQL profile does real data work, so credit the role.
     */
    if (track !== "software" && set.has("python") && set.has("sql")) {
      set.add("data engineer");
    }
  }

  if (track === "data") {
    if (has(DATA_ANALYST_EVIDENCE)) {
      ["data analyst", "data analysts", "data analytics",
        "business intelligence"].forEach((role) => set.add(role));
    }

    if (has(DATA_ENGINEER_EVIDENCE)) {
      ["data engineer", "data engineers", "data engineering",
        "data pipeline", "data pipelines", "data warehouse",
        "data lake", "data infrastructure"].forEach((role) => set.add(role));
    }

    if (has(DATA_SCIENTIST_EVIDENCE)) {
      ["data scientist", "data scientists", "data science",
        "machine learning"].forEach((role) => set.add(role));
    }
  }

  if (track === "audio") {
    if (has(AUDIO_WORKSTATION_EVIDENCE)) {
      ["audio engineering", "audio editing", "audio recording",
        "audio quality assurance"].forEach((role) => set.add(role));
    }

    /* A live-sound engineer works live events — credit the event side too.
     */
    if (set.has("live sound")) {
      set.add("live events");
      set.add("live event");
    }
  }

  return set;
} // end impliedHave

export function matchGroups(text, groups, have) {
  const detected = groups.filter((group) =>
    group.patterns.some((pattern) => containsPhrase(text, pattern))
  );
  const missing = detected.filter((group) => !have.has(group.key));

  return {
    detected: detected.map((group) => group.key),
    matched: detected
      .filter((group) => have.has(group.key))
      .map((group) => group.key),
    missing: missing.map((group) => group.key)
  };
} // end matchGroups
