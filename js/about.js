// About the developer: a chip in the sidebar footer (and phone drawer), a card at the bottom of Home,
// and one small dialog they both open. Edit ABOUT to change the words or links.
import { h } from "./dom.js";
import { icon } from "./views.js";
import { fx } from "./fx.js";

// ---- edit here. Empty strings are not shown. ----
export const ABOUT = {
  name: "Muhammad Waleed",
  initials: "MW",
  role: "Flutter developer, Lahore",
  roleLong: "Freelance Flutter developer, based in Lahore, Pakistan",
  bio: [
    "I build mobile apps for a living, and I am also a student of Arabic, like you.",
    "I made this app from my own course notes for Al-Arabiyya Bayna Yadayka, so I could study on my phone, even with no internet.",
    "I made this app for me and my wife to learn together.",
    "It is free to use, with no ads.",
  ],
  // "Duas and good wishes" in the dialog. The first dua also shows on the Home card.
  duaTitle: "Duas and good wishes",
  duaIntro: "If this app helps your Arabic, a dua for the developer and for every learner means a lot. Here are two for you.",
  duas: [
    { ar: "جَزَاكُمُ اللَّهُ خَيْرًا، وَلَكُمْ بِمِثْلٍ", en: "May Allah reward you with good, and may you receive the same." },
    { ar: "رَبِّ زِدْنِي عِلْمًا", en: "My Lord, increase me in knowledge." },
  ],
  shareLine: "Sharing the app with a friend who is learning Arabic is a gift too.",
  // the Share button and the Home card
  shareMessage: "A free Arabic study app for Al-Arabiyya Bayna Yadayka students. No ads, works offline.",
  github: "https://github.com/MuhammadWaleedAmir/arabic-playbook",
  email: "",
  linkedin: "",
  // Support note: held for now. Set showSupport to true to show it.
  showSupport: false,
  supportUrl: "",
  support: {
    lead: "If this app helps your Arabic, you can:",
    ways: [
      "Make dua for me.",
      "Share it with a friend who is learning Arabic.",
      "Tell me about any mistake in the Arabic or the Urdu.",
      "Help check the Urdu meanings with a native speaker. This is very welcome.",
    ],
    money: "If you wish, and only if you wish, you can support the work.",
  },
};

const PATH = {
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0",
  code: "M9 8 5 12l4 4M15 8l4 4-4 4",
  mail: "M4 6h16v12H4zM4 7l8 6 8-6",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  heart: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z",
  close: "M6 6l12 12M18 6 6 18",
  chev: "m9 6 6 6-6 6",
  share: "M12 16V4M7 9l5-5 5 5M5 14v5h14v-5",
};

// ---- Share: the phone share sheet when there is one, otherwise copy the link ----
const appUrl = () => location.origin + location.pathname.replace(/index\.html$/, "");
export async function shareApp() {
  const data = { title: "Arabic Playbook", text: ABOUT.shareMessage, url: appUrl() };
  if (navigator.share) {
    try { await navigator.share(data); return "shared"; } catch (err) { if (err?.name === "AbortError") return "cancelled"; }
  }
  try { await navigator.clipboard.writeText(`${data.text} ${data.url}`); return "copied"; } catch { return "failed"; }
}
export const shareButton = (cls = "", label = "Share this app") =>
  h("button", { type: "button", class: `pill share-btn ${cls}`, "data-share": "" }, icon(PATH.share), h("span", { class: "share-label" }, label));

// links only when their value is set
function links() {
  return [
    ABOUT.github && { href: ABOUT.github, label: "Project on GitHub", d: PATH.code },
    ABOUT.linkedin && { href: ABOUT.linkedin, label: "LinkedIn", d: PATH.link },
    ABOUT.email && { href: `mailto:${ABOUT.email}`, label: "Email", d: PATH.mail },
    ABOUT.showSupport && ABOUT.supportUrl && { href: ABOUT.supportUrl, label: "Support the work", d: PATH.heart },
  ].filter(Boolean).map((l) => h("a", { class: "pill ghost", href: l.href, target: "_blank", rel: "noopener" }, icon(l.d), l.label,
    h("span", { class: "sr-only" }, " (opens in a new tab)")));
}

function supportNote() {
  if (!ABOUT.showSupport) return null;
  const s = ABOUT.support;
  return h("section", { class: "ab-sec ab-support", "aria-label": "Support" },
    h("p", {}, s.lead),
    h("ul", {}, s.ways.map((w) => h("li", {}, w))),
    ABOUT.supportUrl && h("p", { class: "ab-muted" }, s.money));
}

// plain text on purpose: the duas are not word cards
function duaPart() {
  if (!ABOUT.duas.length) return null;
  return h("section", { class: "ab-sec ab-duas", "aria-labelledby": "about-duas" },
    h("h3", { class: "ab-label", id: "about-duas" }, ABOUT.duaTitle),
    ABOUT.duaIntro && h("p", { class: "ab-muted" }, ABOUT.duaIntro),
    h("ul", {}, ABOUT.duas.map((d) => h("li", { class: "ab-dua" },
      h("p", { class: "ab-dua-ar", lang: "ar", dir: "rtl" }, d.ar),
      h("p", { class: "ab-dua-en" }, d.en)))));
}

const avatar = (cls = "") => h("span", { class: `ab-avatar ${cls}`, "aria-hidden": "true" }, ABOUT.initials);

// header (sticky on phones), my story, actions, support (when on), duas
function dialog() {
  const dlg = h("dialog", { class: "ab-dialog", id: "about-dialog", "aria-labelledby": "about-title" },
    h("header", { class: "ab-head" },
      avatar(),
      h("div", { class: "ab-who" },
        h("h2", { id: "about-title" }, ABOUT.name),
        h("p", { class: "ab-muted" }, ABOUT.role)),
      h("button", { type: "button", class: "icon-btn ab-close", "aria-label": "Close" }, icon(PATH.close))),
    h("div", { class: "ab-body" },
      h("section", { class: "ab-sec ab-story", "aria-labelledby": "about-story" },
        h("h3", { class: "ab-label", id: "about-story" }, "My story"),
        ABOUT.bio.map((p) => h("p", {}, p))),
      h("section", { class: "ab-sec ab-actions", "aria-label": "Share and links" },
        h("div", { class: "ab-btns" }, shareButton(), links()),
        h("p", { class: "ab-muted ab-note" }, ABOUT.shareLine)),
      supportNote(),
      duaPart()));
  document.body.append(dlg);
  return dlg;
}

// sidebar footer: one quiet row, a "Made by" text link (with a small chevron) and a small Share link.
function sideFoot() {
  return h("div", { class: "ab-foot" },
    h("button", { type: "button", class: "ab-chip", "data-about": "", "aria-haspopup": "dialog" },
      h("span", { class: "ab-chip-kicker" }, "Made by "), h("span", { class: "ab-chip-name" }, ABOUT.name), icon(PATH.chev)),
    h("button", { type: "button", class: "ab-foot-share", "data-share": "" }, icon(PATH.share),
      h("span", { class: "share-label" }, "Share")));
}

// the card at the end of Home: one slim, muted row with small Share and About buttons
export function aboutCard() {
  return h("section", { class: "card about-card", "aria-labelledby": "about-card-title" },
    h("p", { class: "ab-card-text", id: "about-card-title" }, "Arabic Playbook is free and works offline. Made by ", h("span", { class: "ab-card-name" }, ABOUT.name), "."),
    h("div", { class: "ab-card-actions" },
      h("button", { type: "button", class: "pill ghost small", "data-share": "" }, icon(PATH.share), h("span", { class: "share-label" }, "Share")),
      h("button", { type: "button", class: "pill ghost small", "data-about": "", "aria-haspopup": "dialog" }, "About")));
}

// ---- the footer band effects ----
// shine: a soft light streak sweeps across the band every few seconds (CSS only).
// paw: a cat paw on a long arm reaches out of the "Made by" block for the mouse (js/tug.js, desktop mouse only).
// Both run by default. They never overlap: while the paw is out the shine fades and waits, and after the paw is
// back the shine starts again with its normal rest first. The shine stops for good once About has been opened.
// The on and off settings live in js/fx.js ("footShine", "footPaw", switches on My profile), and so do the
// visit overrides ?foot=both (default), ?foot=shine, ?foot=paw and ?foot=none. A change takes effect at once.
// js/tug.js loads only when the paw is on. Both are off on touch screens and with reduced motion.
const FOOT_SHINE = () => fx.get("footShine");
const FOOT_PAW = () => fx.get("footPaw");

// once the user has opened About, the shine has done its job: it stops for good (the paw stays).
// Saved as "ap-about-seen" (not profile data: Clear answers removes only the profile key).
// ?about=reset removes it, for testing (read once).
const SEEN_KEY = "ap-about-seen";
if (new URLSearchParams(location.search).get("about") === "reset") localStorage.removeItem(SEEN_KEY);
const aboutSeen = () => localStorage.getItem(SEEN_KEY) === "1";
function markAboutSeen() {
  localStorage.setItem(SEEN_KEY, "1");
  const band = document.querySelector("#sidebar .side-foot.shine");
  if (band) unshine(band);
}
function unshine(band) {
  band.classList.remove("shine", "shine-paused", "shine-rested");
  band.querySelector(".ab-shine")?.remove();
}

// the shine runs in CSS; this pauses it while the tab is hidden or the band is off screen,
// and restarts it cleanly (rest first, then a sweep) when the paw is fully back
const watched = new WeakSet();
function shine(band) {
  if (band.querySelector(".ab-shine")) return;
  band.classList.add("shine");
  band.prepend(h("span", { class: "ab-shine", "aria-hidden": "true" }));
  if (watched.has(band)) return;              // the listeners below are added once per band
  watched.add(band);
  let seen = true;
  const sync = () => band.classList.toggle("shine-paused", document.hidden || !seen);
  document.addEventListener("visibilitychange", sync);
  if ("IntersectionObserver" in window) new IntersectionObserver(([en]) => { seen = en.isIntersecting; sync(); }).observe(band);
  band.addEventListener("pawend", () => {
    const streak = band.querySelector(".ab-shine");
    if (!streak) return;                      // the shine is off, or About was opened
    streak.style.animation = "none";
    void streak.offsetWidth;                  // let the browser drop the old run
    streak.style.animation = "";
    band.classList.add("shine-rested");       // the new run starts with the rest, not a sweep
  });
}

export function setupAbout() {
  const band = document.querySelector("#sidebar .side-foot");
  if (band) {
    const row = sideFoot();
    band.append(row);
    let stopPaw = null, loading = false;
    const apply = () => {
      if (FOOT_SHINE() && !aboutSeen()) shine(band); else unshine(band);
      if (FOOT_PAW() && !stopPaw && !loading) {
        loading = true;
        import("./tug.js").then(({ tug }) => {
          loading = false;
          if (FOOT_PAW() && !stopPaw) stopPaw = tug(band, row.querySelector(".ab-chip"), row.querySelector(".ab-foot-share"));
        });
      } else if (!FOOT_PAW() && stopPaw) { stopPaw(); stopPaw = null; }
    };
    apply();
    fx.onChange((key) => { if (key === null || key === "footShine" || key === "footPaw") apply(); });
  }
  const dlg = dialog();
  let opener = null;
  document.addEventListener("click", async (e) => {
    const sb = e.target.closest("[data-share]");
    if (sb) {
      const label = sb.querySelector(".share-label");
      const was = label.textContent;
      const result = await shareApp();
      const said = { copied: "Link copied", failed: "Could not copy. Copy the address bar." }[result];
      if (said) { label.textContent = said; setTimeout(() => { label.textContent = was; }, 2200); }
      return;
    }
    const b = e.target.closest("[data-about]");
    if (b) { opener = b; dlg.showModal(); dlg.querySelector(".ab-close").focus(); markAboutSeen(); return; }
    if (e.target.closest(".ab-close") || e.target === dlg) dlg.close();   // close button, or a tap on the backdrop (the dialog has no padding of its own)
  });
  // Escape closes only the dialog (the drawer under it stays open)
  dlg.addEventListener("keydown", (e) => { if (e.key === "Escape") e.stopPropagation(); });
  dlg.addEventListener("close", () => { if (opener?.isConnected) opener.focus({ preventScroll: true }); });
}
