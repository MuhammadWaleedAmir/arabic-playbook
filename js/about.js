// About the developer: a chip in the sidebar footer (and phone drawer), a card at the bottom of Home,
// and one small dialog they both open. Edit ABOUT to change the words or links.
import { h } from "./dom.js";
import { icon } from "./views.js";

// ---- edit here. Empty strings are not shown. ----
export const ABOUT = {
  name: "Muhammad Waleed",
  initials: "MW",
  role: "Flutter developer, Lahore",
  roleLong: "Freelance Flutter developer, based in Lahore, Pakistan",
  bio: [
    "I build mobile apps for a living, and I am also a student of Arabic, like you.",
    "I made this app from my own course notes for Al-Arabiyya Bayna Yadayka, so I could study on my phone, even with no internet.",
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
  shareTitle: "Know someone learning Arabic?",
  shareText: "Send them this app. It is free, has no ads, and works with no internet after the first visit.",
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

// the Home card: a clear call to share
export function shareCard() {
  return h("section", { class: "card share-card", "aria-labelledby": "share-card-title" },
    h("span", { class: "share-icon", "aria-hidden": "true" }, icon(PATH.share)),
    h("div", { class: "ab-card-text" },
      h("h2", { id: "share-card-title" }, ABOUT.shareTitle),
      h("p", { class: "ab-muted" }, ABOUT.shareText)),
    shareButton());
}

// a link only when its value is set
function links() {
  const list = [
    ABOUT.github && { href: ABOUT.github, label: "Project on GitHub", d: PATH.code },
    ABOUT.linkedin && { href: ABOUT.linkedin, label: "LinkedIn", d: PATH.link },
    ABOUT.email && { href: `mailto:${ABOUT.email}`, label: "Email", d: PATH.mail },
    ABOUT.showSupport && ABOUT.supportUrl && { href: ABOUT.supportUrl, label: "Support the work", d: PATH.heart },
  ].filter(Boolean);
  if (!list.length) return null;
  return h("ul", { class: "ab-links" }, list.map((l) => h("li", {},
    h("a", { class: "pill ghost", href: l.href, target: "_blank", rel: "noopener" }, icon(l.d), l.label,
      h("span", { class: "sr-only" }, " (opens in a new tab)")))));
}

function supportNote() {
  if (!ABOUT.showSupport) return null;
  const s = ABOUT.support;
  return h("div", { class: "ab-support" },
    h("p", {}, s.lead),
    h("ul", {}, s.ways.map((w) => h("li", {}, w))),
    ABOUT.supportUrl && h("p", { class: "ab-muted" }, s.money));
}

// plain text on purpose: the duas are not word cards
function duaPart() {
  if (!ABOUT.duas.length) return null;
  return h("section", { class: "ab-duas", "aria-labelledby": "about-duas" },
    h("h3", { id: "about-duas" }, ABOUT.duaTitle),
    ABOUT.duaIntro && h("p", {}, ABOUT.duaIntro),
    h("ul", {}, ABOUT.duas.map((d) => h("li", { class: "ab-dua" },
      h("p", { class: "ab-dua-ar", lang: "ar", dir: "rtl" }, d.ar),
      h("p", { class: "ab-muted" }, d.en)))),
    null);
}

const avatar = (cls = "") => h("span", { class: `ab-avatar ${cls}`, "aria-hidden": "true" }, ABOUT.initials);

function dialog() {
  const dlg = h("dialog", { class: "ab-dialog", id: "about-dialog", "aria-labelledby": "about-title" }, h("div", { class: "ab-body" },
    h("div", { class: "ab-head" },
      avatar("lg"),
      h("div", { class: "ab-who" },
        h("p", { class: "ab-kicker" }, "About the developer"),
        h("h2", { id: "about-title" }, ABOUT.name),
        h("p", { class: "ab-muted" }, ABOUT.roleLong)),
      h("button", { type: "button", class: "icon-btn ab-close", "aria-label": "Close" }, icon(PATH.close))),
    h("div", { class: "ab-bio" }, ABOUT.bio.map((p) => h("p", {}, p))),
    h("div", { class: "ab-share" }, shareButton(), h("p", { class: "ab-muted" }, ABOUT.shareLine)),
    supportNote(),
    links(),
    duaPart()));
  document.body.append(dlg);
  return dlg;
}

// the chip in the sidebar footer: avatar, name, short role
export function aboutChip() {
  return h("button", { type: "button", class: "ab-chip", "data-about": "", "aria-haspopup": "dialog" },
    avatar(),
    h("span", { class: "ab-chip-text" },
      h("span", { class: "ab-chip-kicker" }, "Made by"),
      h("span", { class: "ab-chip-name" }, ABOUT.name),
      h("span", { class: "ab-chip-role" }, ABOUT.role)),
    icon(PATH.chev));
}

// the card at the bottom of Home
export function aboutCard() {
  return h("section", { class: "card about-card", "aria-labelledby": "about-card-title" },
    avatar("lg"),
    h("div", { class: "ab-card-text" },
      h("p", { class: "ab-kicker" }, "About the developer"),
      h("h2", { id: "about-card-title" }, ABOUT.name),
      h("p", { class: "ab-muted" }, `${ABOUT.roleLong}. A student of Arabic who built this app from his own notes.`),
      ABOUT.duas[0] && h("p", { class: "ab-card-dua" },
        h("span", { class: "ab-card-dua-ar", lang: "ar", dir: "rtl" }, ABOUT.duas[0].ar), " ",
        h("span", { class: "ab-muted" }, ABOUT.duas[0].en))),
    h("button", { type: "button", class: "pill ghost", "data-about": "", "aria-haspopup": "dialog" }, "About", icon(PATH.chev)));
}

export function setupAbout() {
  document.querySelector("#sidebar .side-foot")?.append(shareButton("wide"), aboutChip());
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
    if (b) { opener = b; dlg.showModal(); dlg.querySelector(".ab-close").focus(); return; }
    if (e.target.closest(".ab-close") || e.target === dlg) dlg.close();   // close button, or a tap on the backdrop (the dialog has no padding of its own)
  });
  // Escape closes only the dialog (the drawer under it stays open)
  dlg.addEventListener("keydown", (e) => { if (e.key === "Escape") e.stopPropagation(); });
  dlg.addEventListener("close", () => { if (opener?.isConnected) opener.focus({ preventScroll: true }); });
}
