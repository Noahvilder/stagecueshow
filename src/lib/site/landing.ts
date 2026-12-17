type Lang = "en";
const LANGS: Lang[] = ["en"];

export const SITE_URL = "https://stagecueshow.com";

/** One search topic; each has one English page at its own address. */
export const TOPICS = ["qlab", "showcontrol", "backing"] as const;
export type Topic = (typeof TOPICS)[number];

export type LandingText = {
  slug: string;
  /** Short link text for the footer and "read also". */
  label: string;
  title: string;
  desc: string;
  h1: string;
  intro: string;
  points: [string, string][];
  who: string[];
  /** Comparison rows: label, StageCueShow, the other product. "{price}" becomes the local price. */
  rows?: [string, string, string][];
};

export const LANDING: Record<Topic, Record<Lang, LandingText>> = {
  qlab: {
    en: {
      slug: "qlab-alternative-windows",
      label: "QLab for Windows",
      title: "QLab for Windows? Try StageCueShow, a cue-based alternative",
      desc: "QLab only runs on Mac. StageCueShow brings the same cue list and GO button to Windows 10/11: audio, MIDI, DMX lighting and stage monitors on phones. Free plan.",
      h1: "QLab for Windows: a cue-based alternative",
      intro: "QLab is a popular cue-based playback tool for theatre and live shows, but it only runs on Mac. StageCueShow gives Windows users the same way of working: build a cue list, press GO and run the show — with stage monitors for the band on their own phones.",
      points: [
        ["The workflow you know", "Numbered cues for audio, fades, stops, MIDI and lighting, fired in order with one GO button or a MIDI foot pedal."],
        ["Sound, light and video in one show file", "Audio cues, DMX lighting over Art-Net or sACN and video or images for a projector are saved together in one file that you can move to another PC."],
        ["Made for a nervous first night", "A show check finds missing audio files before the doors open, a show lock blocks accidental edits, and after a crash you resume from the same cue."],
        ["Start without paying", "The free plan has no time limit, and you can try the console in your browser before installing anything."],
      ],
      who: ["Schools and amateur theatres that have Windows PCs", "Bands running backing tracks, clicks and MIDI from one laptop", "Sound techs who want a simple GO button and a MIDI foot pedal"],
      rows: [
        ["Runs on", "Windows 10/11", "macOS only"],
        ["Price", "{price}", "Free version and paid licences"],
        ["Audio cues with fades", "Yes", "Yes"],
        ["MIDI in/out", "Yes", "Yes"],
        ["Stage monitors on phones (lyrics, notes, next cue)", "Built in, via QR code", "Not built in"],
        ["Click track generator", "Built in", "Not built in"],
      ],
    },
  },
  showcontrol: {
    en: {
      slug: "show-control-software",
      label: "Show control software",
      title: "Show control software for Windows – StageCueShow",
      desc: "Run sound, MIDI, DMX lighting and video from one cue list on Windows 10/11. Built for theatre, school plays, churches and events. Free plan, runs offline.",
      h1: "Show control software for Windows",
      intro: "StageCueShow runs a whole performance from one cue list: sound effects and music, lighting, video and MIDI. The operator presses GO and the next cue plays, on time, every night.",
      points: [
        ["One cue list for the whole show", "Audio, fade, stop, MIDI, lighting and memo cues sit in show order. Group cues start several things on one GO, and auto-follow chains cues together."],
        ["Sound to the right speakers", "Route each audio cue to its own output, up to 32 channels, and listen to a cue in headphones before it goes out to the room."],
        ["Lighting and video included", "Store DMX looks as cues and send them over Art-Net or sACN. Show video and images on a projector from the same list."],
        ["Safe on show night", "The Windows app runs without internet. A show check finds missing files, and a second PC can follow along as a hot standby."],
      ],
      who: ["Theatres, revues and school productions", "Churches, conferences and events with a fixed running order", "Sound and light operators who run the show alone"],
    },
  },
  backing: {
    en: {
      slug: "backing-track-player",
      label: "Backing track player",
      title: "Backing track player for Windows – StageCueShow",
      desc: "Play backing tracks and click live from a Windows laptop. Click to the drummer, tracks to the PA, start songs with a MIDI pedal. Lyrics on the band's phones.",
      h1: "Backing track player for live bands on Windows",
      intro: "StageCueShow plays your backing tracks in setlist order and keeps the band together: click in the in-ears, tracks to the front of house, and lyrics and chords on every musician's phone.",
      points: [
        ["Click and tracks on separate outputs", "Send each track to its own output on your audio interface, so the click reaches the in-ears and never the audience."],
        ["Built-in click track", "Generate a click with tempo changes and a spoken count-in instead of recording one for every song."],
        ["Hands-free start", "Connect any USB MIDI foot pedal, click Learn and press the pedal. From then on it starts the next song."],
        ["Stage monitors on phones", "The band scans a QR code and sees lyrics, chords, tabs and their own notes for the current song. No login needed."],
      ],
      who: ["Bands and duos playing with backing tracks", "Cover and party bands with a fixed setlist", "Solo artists who start everything themselves"],
    },
  },
};

/** Fixed texts shared by every landing page. "{p}" becomes the monthly Pro price. */
export const LANDING_UI: Record<Lang, { compare: string; who: string; download: string; demo: string; pricing: string; price: string; more: string; notice: string }> = {
  en: { compare: "Quick comparison", who: "Who it is for", download: "⬇ Download free for Windows", demo: "Try it in the browser", pricing: "See pricing", price: "Free plan · Pro from {p} per month", more: "Also from StageCueShow", notice: "QLab® is a registered trademark of Figure 53, LLC. StageCueShow is an independent product and is not affiliated with, sponsored or endorsed by Figure 53, LLC. Check the vendor's website for current versions and pricing." },
};

const LOCALE: Record<Lang, string> = { en: "en_US" };
const CURRENCY: Record<Lang, string> = { en: "USD" };

const BY_SLUG = new Map<string, { topic: Topic; lang: Lang }>();
for (const topic of TOPICS) for (const lang of LANGS) BY_SLUG.set(LANDING[topic][lang].slug, { topic, lang });

/** Which topic and language an address belongs to. */
export function findLanding(slug: string): { topic: Topic; lang: Lang } | undefined {
  return BY_SLUG.get(slug);
}

export function landingUrl(topic: Topic, lang: Lang = "en"): string {
  return `${SITE_URL}/${LANDING[topic][lang].slug}`;
}

/** Every landing address, for the sitemap. */
export function landingUrls(): string[] {
  return TOPICS.flatMap((topic) => LANGS.map((lang) => landingUrl(topic, lang)));
}

/** Tells search engines what the program is; no ratings, since there are none to report. */
export function softwareLd(lang: Lang, description: string) {
  return {
    type: "application/ld+json",
    children: JSON.stringify({
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "StageCueShow",
      description,
      inLanguage: lang,
      operatingSystem: "Windows 10, Windows 11",
      applicationCategory: "MultimediaApplication",
      url: `${SITE_URL}/`,
      downloadUrl: `${SITE_URL}/download`,
      offers: { "@type": "Offer", price: "0", priceCurrency: CURRENCY[lang] },
    }),
  };
}

/** Head tags for one landing page: its own canonical plus links to the same topic in every language. */
export function landingHead(topic: Topic, lang: Lang = "en") {
  const page = LANDING[topic][lang];
  const url = landingUrl(topic, lang);
  return {
    meta: [
      { title: page.title },
      { name: "description", content: page.desc },
      { property: "og:title", content: page.title },
      { property: "og:description", content: page.desc },
      { property: "og:type", content: "article" },
      { property: "og:locale", content: LOCALE[lang] },
      { property: "og:url", content: url },
      { name: "twitter:card", content: "summary" },
    ],
    links: [
      { rel: "canonical", href: url },
      ...LANGS.map((l) => ({ rel: "alternate", hrefLang: l, href: landingUrl(topic, l) })),
      { rel: "alternate", hrefLang: "x-default", href: landingUrl(topic, "en") },
    ],
    scripts: [softwareLd(lang, page.desc)],
  };
}
