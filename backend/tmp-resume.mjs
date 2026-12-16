import "dotenv/config";
import { readFileSync, writeFileSync } from "node:fs";
import { generateTailoredResume } from "./src/resumeBuilder.js";

const resumeText = readFileSync(
  "../../resume/Samuel-Jacquet-ATS-Client-Operations-Resume.txt",
  "utf8"
);

const jobDescription = `GitLab — Junior Talent Operations Specialist (Remote, United States)

As a Talent Acquisition Operations Analyst at GitLab, you'll be the recruiting team's first point of contact when someone needs system access, an approval isn't routing, or a report is due before a meeting. You'll own incoming requests, resolve what you can, and give the right person enough context to pick up the rest. You'll also handle recurring work across systems, reporting, and process support.

What You'll Do:
- Triage incoming requests about approval workflows, recruiting stages, templates, access, and standard reports. Resolve what you can and escalate system-level issues with clear context.
- Provision recruiting team members, review access, reconcile licenses, and handle candidate privacy requests.
- Update the applicant tracking system and test changes in a sandbox.
- Run scheduled reports and check recruiting data for errors and inconsistencies.
- Keep recruiting playbooks and documentation up to date and coordinate logistics for training and enablement.
- Troubleshoot issues with hire integrations and follow the escalation process when problems persist or point to a wider issue.
- Partner with Security to support candidate identity verification and screening for potential fraud.

What You'll Bring:
- Experience in recruiting operations, people operations, or a comparable role. We welcome transferable experience from other operations teams.
- Hands-on experience with an applicant tracking system. Greenhouse experience is strongly preferred, not required.
- Ability to manage a high volume of requests, prioritize competing needs, and follow through on open items.
- Comfort using spreadsheets, including pivot tables, to do basic analysis and spot data that doesn't look right.
- Clear, proactive written communication and good judgment about what to resolve yourself and what to escalate.
- A service mindset and comfort working in a fast-paced, globally distributed environment.`;

const { resume, model } = await generateTailoredResume({
  company: "GitLab",
  role: "Junior Talent Operations Specialist",
  jobDescription,
  resumeText,
  profile: {
    fullName: "Samuel Jacquet",
    email: "SamuelRJacquet@gmail.com",
    phone: "213-817-4982",
    location: "Roselle, NJ — open to remote",
    links:
      "LinkedIn: https://www.linkedin.com/in/samuel-jacquet-29180549 | GitHub: https://github.com/Sammy65433 | Project Site: https://github-repo-site.onrender.com"
  }
});

console.log(`model: ${model}\n`);
console.log(resume);
writeFileSync("tmp-gitlab-resume.txt", resume);
