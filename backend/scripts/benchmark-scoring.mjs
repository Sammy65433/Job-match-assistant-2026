/**
 * Compares the JavaScript and Rust scoring paths on generated listings.
 *
 *   npm run bench:scoring
 *   LISTINGS=800 RUNS=30 npm run bench:scoring
 */
import { performance } from "node:perf_hooks";

import { withScores as withScoresJs } from "../src/listingScore.js";
import {
  scoringStatus,
  withScoresNative
} from "../src/scoringEngine.js";

const LISTING_COUNT = Number(process.env.LISTINGS) || 400;
const RUNS = Number(process.env.RUNS) || 20;

const skills = [
  "react",
  "node.js",
  "sql",
  "python",
  "docker",
  "aws",
  "typescript",
  "graphql",
  "postgresql",
  "rest apis"
];

const titles = [
  "Software Engineer",
  "Data Analyst",
  "AI Engineer",
  "Full Stack Developer",
  "Backend Engineer",
  "Audio Engineer",
  "Platform Engineer",
  "Product Engineer"
];

const fragments = [
  "Build and ship services with React, Node.js, and TypeScript.",
  "Write SQL against PostgreSQL and tune slow queries.",
  "Deploy containers with Docker and operate workloads on AWS.",
  "Design REST APIs and GraphQL schemas for internal tools.",
  "Partner with product and design to deliver user-facing features.",
  "Own testing, observability, and incident follow-up for your services.",
  "Work with Python for data pipelines and analysis.",
  "Review code, document decisions, and mentor teammates.",
  "Experience with CI/CD, git, and code review is expected.",
  "Comfortable learning new tools and explaining tradeoffs clearly.",
  "This role is open to early-career candidates with relevant projects.",
  "Collaborate across time zones in a small engineering team.",
  "Translate requirements into small, reviewable changes.",
  "Monitor production behavior and improve reliability over time.",
  "Interest in audio, media, or creator tools is a plus."
];

function makeJobs(count) {
  return Array.from({ length: count }, (_, index) => {
    let description = "";
    let cursor = index;

    while (description.length < 1800) {
      description += `${fragments[cursor % fragments.length]} `;
      cursor += 3;
    }

    return {
      id: `job-${index}`,
      title: titles[index % titles.length],
      description: description.trim(),
      source: "benchmark"
    };
  });
}

function measure(run) {
  run(); // warm up
  run();

  const start = performance.now();
  for (let index = 0; index < RUNS; index += 1) run();
  return (performance.now() - start) / RUNS;
}

const jobs = makeJobs(LISTING_COUNT);
const status = scoringStatus();

console.log(
  `Listings: ${LISTING_COUNT} | runs: ${RUNS} | native: ${status.nativeAvailable ? "yes" : "no"}`
);
console.log(
  `Description size: ~${Math.round(
    jobs.reduce((total, job) => total + job.description.length, 0) / jobs.length
  )} chars each`
);

const jsMs = measure(() => withScoresJs(jobs, "software", skills));
console.log(`JavaScript: ${jsMs.toFixed(2)} ms/run`);

if (!status.nativeAvailable) {
  console.log("Rust module not built; skipping native benchmark.");
  process.exit(0);
}

const nativeMs = measure(() => withScoresNative(jobs, "software", skills));
console.log(`Rust:       ${nativeMs.toFixed(2)} ms/run`);
console.log(`Speedup:    ${(jsMs / nativeMs).toFixed(2)}x`);

const jsScores = withScoresJs(jobs, "software", skills).map((job) => [
  job.matchScore,
  job.matchedSkills.join(","),
  job.missingSkills.join(",")
]);
const nativeScores = withScoresNative(jobs, "software", skills).map((job) => [
  job.matchScore,
  job.matchedSkills.join(","),
  job.missingSkills.join(",")
]);

const identical = JSON.stringify(jsScores) === JSON.stringify(nativeScores);
console.log(`Identical output: ${identical ? "yes" : "NO"}`);

if (!identical) process.exit(1);
