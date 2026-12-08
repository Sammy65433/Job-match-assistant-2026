import { asHttpsUrl, repairText, stripHtml } from "./text.js";

const WWR_FEED =
  "https://weworkremotely.com/categories/remote-programming-jobs.rss";

function tag(item, name) {
  const match = item.match(
    new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i")
  );
  return match ? match[1].trim() : "";
} // end tag

function cdata(value) {
  const match = String(value || "").match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
  return match ? match[1] : value;
} // end cdata

export async function getWeWorkRemotelyJobs() {
  const response = await fetch(WWR_FEED, {
    signal: AbortSignal.timeout(15000),
    headers: { "User-Agent": "job-match-assistant/1.0" }
  });

  if (!response.ok) {
    throw new Error(`We Work Remotely returned ${response.status}`);
  } // end if not ok

  const xml = await response.text();
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];

  return items
    .map((item) => {
      const rawTitle = repairText(cdata(tag(item, "title")));
      const link = asHttpsUrl(cdata(tag(item, "link")));
      const description = stripHtml(cdata(tag(item, "description")));

      // WWR titles look like "Company Name: Job Title"
      const split = rawTitle.split(":");
      const hasCompany = split.length > 1;

      const posted = new Date(cdata(tag(item, "pubDate")));

      return {
        id: `weworkremotely-${link || rawTitle}`,
        title: (hasCompany ? split.slice(1).join(":") : rawTitle).trim(),
        company: hasCompany ? split[0].trim() : "Company not listed",
        location: "Remote",
        description,
        url: link,
        source: "We Work Remotely",
        postedAt: Number.isFinite(posted.getTime())
          ? posted.toISOString()
          : null
      };
    })
    .filter((job) => job.url && job.title);
} // end getWeWorkRemotelyJobs
