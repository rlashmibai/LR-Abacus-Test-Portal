/** Who a homepage view was by. "you" and "claude" come from a signed marker
 * (see auth.ts), "bot" from the browser type, everything else is "visitor". */
export type ViewerKind = "you" | "claude" | "visitor" | "bot";

export const VIEWER_LABELS: Record<ViewerKind, string> = {
  you: "You",
  claude: "Claude",
  visitor: "Visitor",
  bot: "Bot",
};

// Crawlers, link-preview fetchers, uptime monitors and plain HTTP tools - none
// of them is a person looking at the page. Real browsers never match these.
const BOT_PATTERN =
  /[a-z]bot\b|bot[/;) ]|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|embedly|skypeuri|headless|lighthouse|pingdom|uptime|monitor|curl\/|wget|python|node|undici|axios|go-http|java\/|okhttp|libwww|httpclient|scrapy|postman|insomnia/i;

export function isBotUserAgent(userAgent: string | null | undefined): boolean {
  const ua = (userAgent ?? "").trim();
  return ua === "" || BOT_PATTERN.test(ua);
}

/** Decides who a view was by. A signed marker (or the admin being signed in)
 * wins; otherwise the browser type separates bots from visitors. */
export function classifyViewer(opts: {
  marker: "you" | "claude" | null;
  isAdminSignedIn: boolean;
  userAgent: string | null | undefined;
}): ViewerKind {
  if (opts.marker === "claude") return "claude";
  if (opts.marker === "you" || opts.isAdminSignedIn) return "you";
  return isBotUserAgent(opts.userAgent) ? "bot" : "visitor";
}

// Checked in order against the host the visitor came from. Only the site's
// name is ever kept - never the page, the search words, or anything after
// the host, since those can hold private details.
const SOURCES: [RegExp, string][] = [
  [/linkedin|(^|\.)lnkd\.in$/, "LinkedIn"],
  [/(^|\.)google\.|googlequicksearchbox|googleapis/, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/duckduckgo/, "DuckDuckGo"],
  [/(^|\.)yahoo\./, "Yahoo"],
  [/facebook|(^|\.)fb\.com$|(^|\.)fb\.me$/, "Facebook"],
  [/instagram/, "Instagram"],
  [/(^|\.)t\.co$|twitter|(^|\.)x\.com$/, "X (Twitter)"],
  [/whatsapp/, "WhatsApp"],
  [/youtube|(^|\.)youtu\.be$/, "YouTube"],
  [/reddit/, "Reddit"],
  [/pinterest/, "Pinterest"],
  [/telegram|(^|\.)t\.me$/, "Telegram"],
];

/** "LinkedIn", "Google", "example.com", "Direct" (no referrer: typed, bookmarked
 * or hidden by an app) or "Internal" (from another page of this site). */
export function classifySource(referer: string | null | undefined, ownHosts: string[]): string {
  if (!referer) return "Direct";
  let host: string;
  try {
    host = new URL(referer).hostname.toLowerCase();
  } catch {
    return "Direct";
  }
  host = host.replace(/^www\./, "");
  if (!host) return "Direct";

  const own = ownHosts.map((h) => h.toLowerCase().split(":")[0].replace(/^www\./, ""));
  if (own.includes(host) || host === "localhost") return "Internal";

  for (const [pattern, label] of SOURCES) {
    if (pattern.test(host)) return label;
  }
  return host.slice(0, 60);
}
