/**
 * Scoring parity test.
 *
 * Always runs the JavaScript scorer against fixed expectations. When the Rust
 * module has been built, the same fixtures are run through both engines and
 * compared field-for-field.
 *
 *   node scripts/parity-scoring.mjs
 *   node scripts/parity-scoring.mjs --require-native
 */
import assert from "node:assert/strict";

import { withScores as withScoresJs } from "../src/listingScore.js";
import {
  scoringStatus,
  withScoresNative
} from "../src/scoringEngine.js";

const fixtures = [
  {
    name: "software matches keep vocabulary order and score to one decimal",
    track: "software",
    skills: ["react", "node.js"],
    jobs: [
      {
        title: "React Engineer",
        description: "React Node.js SQL PostgreSQL REST APIs"
      }
    ],
    expected: [
      {
        matchScore: 4,
        matchedSkills: ["react", "node.js"],
        missingSkills: ["sql", "postgresql", "rest apis"]
      }
    ]
  },
  {
    name: "boundaries reject java inside javascript and sql inside mysql",
    track: "software",
    skills: ["java"],
    jobs: [
      {
        title: "JavaScript Developer",
        description: "JavaScript, MySQL, and Node.js"
      }
    ],
    expected: [
      {
        matchScore: null,
        matchedSkills: [],
        missingSkills: []
      }
    ]
  },
  {
    name: "three detected groups is enough to produce a score",
    track: "software",
    skills: ["javascript", "sql", "java"],
    jobs: [
      {
        title: "Java Developer",
        description: "JavaScript and MySQL, plus SQL Server"
      }
    ],
    expected: [
      {
        matchScore: 10,
        matchedSkills: ["javascript", "sql", "java"],
        missingSkills: []
      }
    ]
  },
  {
    name: "symbol skills c++, c#, and .net match literally; backend implied",
    track: "software",
    skills: ["c++", "c#", ".net"],
    jobs: [
      {
        title: "Backend Developer",
        description: "C++ and C# on .NET"
      }
    ],
    expected: [
      {
        matchScore: 10,
        matchedSkills: ["c#", ".net", "backend", "c++"],
        missingSkills: []
      }
    ]
  },
  {
    name: "audio aliases collapse to one group per skill; engineer role implied",
    track: "audio",
    skills: ["pro tools", "autotune", "ableton"],
    jobs: [
      {
        title: "Audio Engineer",
        description: "Pro Tools, Ableton Live, vocal tuning with Auto-Tune."
      }
    ],
    expected: [
      {
        matchScore: 10,
        matchedSkills: ["pro tools", "ableton live", "audio engineering", "vocal tuning"],
        missingSkills: []
      }
    ]
  },
  {
    name: "case and whitespace normalization matches the JS cleaner",
    track: "software",
    skills: ["  REACT ", "Node.JS"],
    jobs: [
      {
        title: "REACT",
        description: "node.js   sql"
      }
    ],
    expected: [
      {
        matchScore: 6.7,
        matchedSkills: ["react", "node.js"],
        missingSkills: ["sql"]
      }
    ]
  },
  {
    name: "one detected skill stays Not rated",
    track: "software",
    skills: ["python"],
    jobs: [
      {
        title: "Python Developer",
        description: "Python and pandas"
      }
    ],
    expected: [
      {
        matchScore: null,
        matchedSkills: [],
        missingSkills: []
      }
    ]
  }
];

function scored(jobs) {
  return jobs.map((job) => ({
    matchScore: job.matchScore ?? null,
    matchedSkills: job.matchedSkills ?? [],
    missingSkills: job.missingSkills ?? []
  }));
}

let failures = 0;

for (const fixture of fixtures) {
  const result = withScoresJs(fixture.jobs, fixture.track, fixture.skills);

  try {
    assert.deepEqual(
      scored(result),
      fixture.expected,
      `JS baseline: ${fixture.name}`
    );
  } catch (error) {
    failures += 1;
    console.error(`FAIL ${fixture.name}`);
    console.error(error.message);
  }
}

// No skills means "return the listings untouched", not "rate everything null".
const untouched = [
  { title: "React Engineer", description: "React SQL Node.js" }
];
const untouchedResult = withScoresJs(untouched, "software", []);
try {
  assert.equal(untouchedResult, untouched);
  assert.equal("matchScore" in untouchedResult[0], false);
} catch (error) {
  failures += 1;
  console.error("FAIL jobs are untouched when no skills are supplied");
  console.error(error.message);
}

if (failures > 0) {
  process.exit(1);
}

console.log(`JS scoring baseline OK: ${fixtures.length + 1} checks.`);

const status = scoringStatus();

if (!status.nativeAvailable) {
  console.log(
    `Rust module not built (${status.loadError ?? "missing file"}); native parity skipped.`
  );
  console.log(
    "Build it with `npm run build:native` and rerun this test to compare engines."
  );

  if (process.argv.includes("--require-native")) {
    process.exit(1);
  }
} else {
  let mismatch = 0;

  for (const fixture of fixtures) {
    const expected = scored(
      withScoresJs(fixture.jobs, fixture.track, fixture.skills)
    );
    const actual = scored(
      withScoresNative(fixture.jobs, fixture.track, fixture.skills)
    );

    try {
      assert.deepEqual(actual, expected, fixture.name);
    } catch (error) {
      mismatch += 1;
      console.error(`MISMATCH ${fixture.name}`);
      console.error(error.message);
    }
  }

  if (mismatch > 0) {
    process.exit(1);
  }

  console.log(
    `Rust/JS parity OK: ${fixtures.length} fixtures produce identical output.`
  );
  console.log(`Active engine: ${status.engine}`);
}
