import "server-only";

import { FieldValue } from "firebase-admin/firestore";
import { ADS_CAMPAIGN_NAMES } from "./ads-campaigns";
import { articlePath, getArticles, getServices, servicePath } from "./content";
import { getAdminDb } from "./firebase-admin";
import { SITE_URL } from "./site";
import {
  buildIncrementData,
  istanbulDate,
  istanbulHour,
  periodDates,
  summarize,
  type ContactEventPayload,
  type ContactSummary,
  type DayDoc,
} from "./contact-stats";

const COLLECTION = "contactStats";
// Siteler aynı Firebase projesini paylaşsa bile sayaçlar karışmasın diye
// belge kimliği alan adıyla başlar.
const SITE_KEY = new URL(SITE_URL).host.replace(/^www\./, "");
const docId = (date: string) => `${SITE_KEY}_${date}`;

// All events of a day share one document, so its number of keys must stay small.
const STATIC_PAGES = [
  "/",
  "/hakkinda",
  "/hizmetler",
  "/makaleler",
  "/videolar",
  "/iletisim",
  "/gizlilik",
];
const OTHER_PAGES = "/diğer";
const MAX_UNNAMED_CAMPAIGNS = 100;

// Pages that exist are counted one by one, all other addresses together.
async function knownPages(): Promise<string[] | null> {
  try {
    // Both lists come from the data cache.
    const [articles, services] = await Promise.all([getArticles(), getServices()]);
    return [...articles.map(articlePath), ...services.map(servicePath)];
  } catch {
    // The event itself is still counted.
    return null;
  }
}

function countedPage(value: string, known: string[] | null): string {
  const path = value.replace(/(.)\/+$/, "$1");
  if (STATIC_PAGES.includes(path) || known?.includes(path)) return path;
  return OTHER_PAGES;
}

const unnamedCampaigns = { date: "", ids: new Set<string>() };

function countedCampaign(id: string | undefined, date: string): string | undefined {
  if (!id || Object.hasOwn(ADS_CAMPAIGN_NAMES, id)) return id;
  if (unnamedCampaigns.date !== date) {
    unnamedCampaigns.date = date;
    unnamedCampaigns.ids.clear();
  }
  const { ids } = unnamedCampaigns;
  if (!ids.has(id) && ids.size >= MAX_UNNAMED_CAMPAIGNS) return undefined;
  ids.add(id);
  return id;
}

export async function recordContactEvent(
  payload: ContactEventPayload,
  now = new Date(),
): Promise<void> {
  const db = getAdminDb();
  if (!db) return;
  const date = istanbulDate(now);
  const known = await knownPages();
  const counted: ContactEventPayload = {
    ...payload,
    path: countedPage(payload.path, known),
    entry: payload.entry ? countedPage(payload.entry, known) : undefined,
    campaign:
      payload.event === "view" ? undefined : countedCampaign(payload.campaign, date),
  };
  await db
    .collection(COLLECTION)
    .doc(docId(date))
    .set(buildIncrementData(counted, date, FieldValue.increment(1), istanbulHour(now)), {
      merge: true,
    });
}

// Summary of `days` days; skip = days gives the period before.
export async function readContactSummary(days = 30, skip = 0): Promise<ContactSummary> {
  const db = getAdminDb();
  if (!db) return summarize([]);
  const refs = periodDates(days, skip).map((date) =>
    db.collection(COLLECTION).doc(docId(date)),
  );
  const snaps = await db.getAll(...refs);
  return summarize(snaps.filter((d) => d.exists).map((d) => d.data() as DayDoc));
}
