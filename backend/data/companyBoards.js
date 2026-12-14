// ATS token formats:
//   greenhouse:      last part of boards.greenhouse.io/TOKEN
//   lever:           last part of jobs.lever.co/TOKEN
//   ashby:           last part of jobs.ashbyhq.com/TOKEN
//   smartrecruiters: last part of jobs.smartrecruiters.com/TOKEN
//   workable:        last part of apply.workable.com/TOKEN
//   teamtailor:      subdomain of TOKEN.teamtailor.com
//   recruitee:       subdomain of TOKEN.recruitee.com
export const COMPANY_BOARDS = [
  { ats: "greenhouse", token: "vercel", name: "Vercel" },
  { ats: "greenhouse", token: "gitlab", name: "GitLab" },
  { ats: "lever", token: "palantir", name: "Palantir" },
  { ats: "ashby", token: "ramp", name: "Ramp" },
  { ats: "teamtailor", token: "oatly", name: "Oatly" },
  { ats: "teamtailor", token: "storytel", name: "Storytel" },
  { ats: "recruitee", token: "bunq", name: "bunq" },
  { ats: "recruitee", token: "tellent", name: "Tellent" }
]; // end COMPANY_BOARDS