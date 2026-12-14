import { repairText, stripHtml } from "./text.js";

const WORKING_NOMADS_URL =
  "https://www.workingnomads.com/api/exposed_jobs/";

function jobId(job) {
  const match = String(job?.url || "").match(/job\/go\/(\d+)/);
  return match ? match[1] : String(job?.url || "");
} // end jobId

export async function getWorkingNomadsJobs() {
  const response = await fetch(WORKING_NOMADS_URL, {
    signal: AbortSignal.timeout(20000)
  });

  if (!response.ok) {
    throw new Error(`Working Nomads returned ${response.status}`);
  } // end if not ok

  const data = await response.json();

  if (!Array.isArray(data)) {
    throw new Error("Unexpected Working Nomads response.");
  } // end if bad shape

  return data
    .filter((job) => typeof job?.url === "string" && job.url.startsWith("https://"))
    .map((job) => ({
      id: `workingnomads-${jobId(job)}`,
      title: repairText(job.title),
      company: repairText(job.company_name),
      category: typeof job.category_name === "string" ? job.category_name : "",
      location: repairText(job.location),
      description: repairText(stripHtml(job.description)),
      tags: Array.isArray(job.tags) ? job.tags : [],
      postedAt: typeof job.pub_date === "string" ? job.pub_date : "",
      url: job.url,
      source: "Working Nomads"
    })); // end map
} // end getWorkingNomadsJobs
