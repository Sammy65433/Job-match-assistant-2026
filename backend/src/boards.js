import { stripHtml } from "./text.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isRetriable(err) {
  return err.name === "TimeoutError" || err.name === "AbortError" ||
    /returned (429|5\d\d)/.test(err.message || "");
} // end isRetriable

async function getJson(url) {
  let lastErr;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(20000) });

      if (!response.ok) {
        throw new Error(`returned ${response.status}`);
      } // end if not ok

      return await response.json();
    } catch (err) {
      lastErr = err;
      if (!isRetriable(err) || attempt === 1) throw err;
      await sleep(1000);
    } // end try/catch
  } // end for attempts

  throw lastErr;
} // end getJson

function joinLocation(parts) {
  return parts.filter(Boolean).join(", ");
} // end joinLocation

function remoteLocation(location, isRemote) {
  if (!isRemote) return location;
  if (/remote/i.test(location)) return location;
  return location ? `Remote - ${location}` : "Remote";
} // end remoteLocation

async function greenhouseJobDescription(boardToken, jobId) {
  try {
    const data = await getJson(
      `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(boardToken)}/jobs/${encodeURIComponent(jobId)}`
    );

    // Greenhouse returns entity-encoded HTML, so a second pass strips the
    // tags that appear only after entities are decoded.
    return stripHtml(stripHtml(data?.content, 8000), 8000);
  } catch {
    return "";
  } // end try/catch
} // end greenhouseJobDescription

async function greenhouseJobs(board) {
  const data = await getJson(
    `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board.token)}/jobs`
  );
  const list = Array.isArray(data.jobs) ? data.jobs : [];

  return Promise.all(
    list.map(async (job) => ({
      id: `greenhouse-${board.token}-${job.id}`,
      title: job.title || "",
      company: board.name,
      location: job.location?.name || "",
      url: job.absolute_url,
      description: await greenhouseJobDescription(board.token, job.id),
      source: "Greenhouse"
    }))
  );
} // end greenhouseJobs

function leverJobs(board) {
  return getJson(
    `https://api.lever.co/v0/postings/${encodeURIComponent(board.token)}?mode=json`
  ).then((data) => {
    const list = Array.isArray(data) ? data : [];

    return list.map((job) => ({
      id: `lever-${board.token}-${job.id}`,
      title: job.text || "",
      company: board.name,
      location: job.categories?.location || "",
      url: job.hostedUrl,
      description:
        typeof job.descriptionPlain === "string"
          ? job.descriptionPlain.slice(0, 8000)
          : "",
      source: "Lever"
    }));
  });
} // end leverJobs

function ashbyJobs(board) {
  return getJson(
    `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(board.token)}?includeCompensation=true`
  ).then((data) => {
    const list = Array.isArray(data?.jobs) ? data.jobs : [];

    return list
      .filter((job) => job.isListed !== false)
      .map((job) => {
        const secondary = Array.isArray(job.secondaryLocations)
          ? job.secondaryLocations.map((item) => item?.location).filter(Boolean)
          : [];
        const location = joinLocation([
          job.location,
          ...secondary.filter(
            (name) => !String(job.location || "").includes(name)
          )
        ]);

        return {
          id: `ashby-${board.token}-${job.id}`,
          title: job.title || "",
          company: board.name,
          location: remoteLocation(location, job.isRemote === true),
          url: job.jobUrl || job.applyUrl,
          description: stripHtml(job.descriptionPlain || job.descriptionHtml, 8000),
          source: "Ashby"
        };
      });
  });
} // end ashbyJobs

function smartRecruitersJobs(board) {
  return getJson(
    `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(board.token)}/postings?limit=100`
  ).then((data) => {
    const list = Array.isArray(data?.content) ? data.content : [];

    return list.map((job) => {
      const location = job.location || {};
      const text = joinLocation([
        location.city,
        location.region,
        location.country
      ]);
      const isRemote = location.remote === true;

      return {
        id: `smartrecruiters-${board.token}-${job.id || job.uuid}`,
        title: job.name || "",
        company: board.name,
        location: remoteLocation(text, isRemote),
        url:
          job.ref ||
          `https://jobs.smartrecruiters.com/${encodeURIComponent(board.token)}/${encodeURIComponent(job.id)}`,
        description: "",
        source: "SmartRecruiters"
      };
    });
  });
} // end smartRecruitersJobs

function workableJobs(board) {
  return getJson(
    `https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(board.token)}?details=true`
  ).then((data) => {
    const list = Array.isArray(data?.jobs) ? data.jobs : [];

    return list.map((job) => {
      const location = job.location || {};
      const text =
        location.location_str ||
        joinLocation([location.city, location.region, location.country]);

      return {
        id: `workable-${board.token}-${job.shortcode || job.id}`,
        title: job.title || "",
        company: board.name,
        location: remoteLocation(text, job.remote === true),
        url: job.url || job.shortlink,
        description: stripHtml(job.description, 8000),
        source: "Workable"
      };
    });
  });
} // end workableJobs

const COUNTRY_NAMES = {
  AT: "Austria", AU: "Australia", BE: "Belgium", BG: "Bulgaria",
  BR: "Brazil", CA: "Canada", CH: "Switzerland", CN: "China",
  CY: "Cyprus", CZ: "Czechia", DE: "Germany", DK: "Denmark",
  EE: "Estonia", ES: "Spain", FI: "Finland", FR: "France",
  GB: "United Kingdom", GR: "Greece", HK: "Hong Kong", HR: "Croatia",
  HU: "Hungary", IE: "Ireland", IL: "Israel", IN: "India",
  IS: "Iceland", IT: "Italy", JP: "Japan", KR: "South Korea",
  LT: "Lithuania", LU: "Luxembourg", LV: "Latvia", MT: "Malta",
  MX: "Mexico", NL: "Netherlands", NO: "Norway", NZ: "New Zealand",
  PL: "Poland", PT: "Portugal", RO: "Romania", RS: "Serbia",
  SE: "Sweden", SG: "Singapore", SI: "Slovenia", SK: "Slovakia",
  TR: "Turkey", UA: "Ukraine", UK: "United Kingdom", US: "United States",
  AE: "United Arab Emirates"
};

function countryName(code) {
  const key = String(code || "").trim().toUpperCase();
  return COUNTRY_NAMES[key] || String(code || "").trim();
} // end countryName

function teamtailorLocation(jobPosting) {
  const places = Array.isArray(jobPosting?.jobLocation)
    ? jobPosting.jobLocation
    : [];

  const parts = [];

  for (const place of places) {
    const address = place?.address || {};
    // addressRegion is unreliable on Teamtailor (continent or country name),
    // so only locality and country are used.
    parts.push(
      address.addressLocality,
      countryName(address.addressCountry)
    );
  } // end for places

  return joinLocation([...new Set(parts.filter(Boolean))]);
} // end teamtailorLocation

function teamtailorJobs(board) {
  return getJson(
    `https://${encodeURIComponent(board.token)}.teamtailor.com/jobs.json`
  ).then((data) => {
    const items = Array.isArray(data?.items) ? data.items : [];

    return items.map((item) => {
      const posting = item._jobposting || {};

      return {
        id: `teamtailor-${board.token}-${item.id}`,
        title: item.title || posting.title || "",
        company: board.name,
        location: teamtailorLocation(posting),
        url: item.url,
        description: stripHtml(
          item.content_html || posting.description || "",
          8000
        ),
        postedAt: item.date_published || posting.datePosted || "",
        source: "Teamtailor"
      };
    });
  });
} // end teamtailorJobs

function recruiteeTimestamp(value) {
  const raw = String(value || "").trim();

  if (!raw) return "";

  return raw.includes("T")
    ? raw
    : raw.replace(" ", "T").replace(" UTC", "Z");
} // end recruiteeTimestamp

function recruiteeJobs(board) {
  return getJson(
    `https://${encodeURIComponent(board.token)}.recruitee.com/api/offers/`
  ).then((data) => {
    const offers = Array.isArray(data?.offers) ? data.offers : [];

    return offers
      .filter(
        (offer) =>
          !offer.status || /publish/i.test(String(offer.status))
      )
      .map((offer) => {
        const location =
          offer.location ||
          joinLocation(
            (Array.isArray(offer.locations) ? offer.locations : [])
              .map((place) => place?.name)
              .filter(Boolean)
          );

        return {
          id: `recruitee-${board.token}-${
            offer.id ?? offer.position ?? offer.slug ?? ""
          }`,
          title: offer.title || offer.sharing_title || "",
          company: board.name,
          location: remoteLocation(location, offer.remote === true),
          url: offer.careers_apply_url || offer.careers_url,
          description: stripHtml(
            `${offer.description || ""} ${offer.requirements || ""}`,
            8000
          ),
          postedAt: recruiteeTimestamp(
            offer.published_at || offer.created_at
          ),
          source: "Recruitee"
        };
      });
  });
} // end recruiteeJobs

const HANDLERS = {
  greenhouse: greenhouseJobs,
  lever: leverJobs,
  ashby: ashbyJobs,
  smartrecruiters: smartRecruitersJobs,
  workable: workableJobs,
  teamtailor: teamtailorJobs,
  recruitee: recruiteeJobs
};

async function getOneBoard(board) {
  const handler = HANDLERS[board.ats];

  if (!handler) {
    throw new Error(`unknown ATS "${board.ats}"`);
  } // end if unknown

  return handler(board);
} // end getOneBoard

export async function getAllBoardJobs(boards) {
  const jobs = [];
  const errors = [];

  for (const board of boards) {
    try {
      jobs.push(...(await getOneBoard(board)));
    } catch (error) {
      errors.push(`${board.name} (${board.ats}): ${error.message}`);
    } // end try/catch

    if (board.ats === "lever" || board.ats === "workable") {
      await sleep(1000);
    } // end if rate-limited
  } // end for boards

  if (jobs.length === 0 && errors.length > 0) {
    throw new Error(errors.join("; "));
  } // end if every board failed

  return { jobs, errors };
} // end getAllBoardJobs
