lucide.createIcons();
const header = document.querySelector("header");
const menu = document.querySelector("#menu");
const nav = document.querySelector("nav");
const bar = document.createElement("div");
bar.id = "scroll-bar";
bar.setAttribute("aria-hidden", "true");
document.body.prepend(bar);
function toggle(open) {
  nav.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
}
document.addEventListener("click", (e) =>
  toggle(menu.contains(e.target) && !nav.classList.contains("open")),
);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") toggle(false);
});
const links = [...nav.querySelectorAll("a")];
function current() {
  if (header) header.classList.toggle("scrolled", window.scrollY > 24);
  const maxScroll = document.documentElement.scrollHeight - innerHeight;
  bar.style.transform =
    "scaleX(" + (maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0) + ")";
  const active =
    window.scrollY + innerHeight >= document.documentElement.scrollHeight - 3
      ? links.at(-1)
      : links
          .filter(
            (a) =>
              document.querySelector(a.hash).getBoundingClientRect().top <= 115,
          )
          .at(-1);
  for (const a of links) {
    if (a === active) a.setAttribute("aria-current", "location");
    else a.removeAttribute("aria-current");
  }
}
window.addEventListener("scroll", current, { passive: true });
current();

const screenImg = document.querySelector("#screen");
const dialog = document.querySelector("dialog");
const buttons = [...document.querySelectorAll(".switch button")];
let switchTimer;
for (const b of buttons)
  b.onclick = () => {
    if (b.getAttribute("aria-pressed") === "true") return;
    buttons.forEach((other) =>
      other.setAttribute("aria-pressed", String(b === other)),
    );
    const nextSrc = "/assets/images/" + b.dataset.view + "-Navy.png";
    const nextAlt = "Tampilan " + b.dataset.view + " CopyFront";
    clearTimeout(switchTimer);
    screenImg.classList.add("switching");
    switchTimer = setTimeout(() => {
      screenImg.src = nextSrc;
      screenImg.alt = nextAlt;
      requestAnimationFrame(() => screenImg.classList.remove("switching"));
    }, 150);
  };

document.querySelector("#zoom").onclick = () => {
  const img = dialog.querySelector("img");
  img.src = screenImg.src;
  img.alt = screenImg.alt;
  dialog.showModal();
};
dialog.onclick = (e) => {
  if (e.target === dialog || e.target.closest("button")) dialog.close();
};

if (window.THREE) mount();
const canvas = document.querySelector(".model canvas");
if (canvas) {
  canvas.setAttribute(
    "aria-label",
    "Printer 3D. Geser atau gunakan tombol panah kiri dan kanan untuk memutar.",
  );
  document.querySelector(".controls").hidden = false;
  const step = (key) =>
    canvas.dispatchEvent(new KeyboardEvent("keydown", { key }));
  document.querySelector("#left").onclick = () => step("ArrowLeft");
  document.querySelector("#right").onclick = () => step("ArrowRight");
}

/* Choreographed scroll & hero entrance animations */
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
if (!reduced && "IntersectionObserver" in window) {
  const revealSelectors = [
    ".copy .eyebrow",
    ".copy h1",
    ".copy p",
    ".copy .actions",
    ".stage",
    "#fitur .eyebrow",
    "#fitur h2",
    ".tiles article",
    ".showhead .eyebrow",
    ".showhead h2",
    ".switch button",
    ".sample",
    "#bantuan .eyebrow",
    "#bantuan h2",
    "#bantuan details",
    ".end h2",
    ".end .btn",
    ".foot-grid > *",
  ];
  const targets = [...document.querySelectorAll(revealSelectors.join(","))];
  const groups = new Map();
  for (const el of targets) {
    el.classList.add("rv");
    if (el.matches(".stage, .sample, .tiles article"))
      el.classList.add("rv-scale");
    const sec = el.closest("section, footer") || document.body;
    const i = groups.get(sec) || 0;
    el.style.setProperty("--d", Math.min(i * 75, 360) + "ms");
    groups.set(sec, i + 1);
  }
  document.documentElement.classList.add("anim-ready");
  const reveal = (el) => el.classList.add("is-in");
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          reveal(entry.target);
          io.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.05, rootMargin: "0px 0px -24px 0px" },
  );
  const sweep = () => {
    for (const el of targets) {
      if (
        !el.classList.contains("is-in") &&
        el.getBoundingClientRect().top < innerHeight * 1.15
      ) {
        reveal(el);
        io.unobserve(el);
      }
    }
  };
  for (const el of targets) {
    if (el.getBoundingClientRect().top < innerHeight * 1.05) {
      requestAnimationFrame(() => reveal(el));
    } else {
      io.observe(el);
    }
  }
  window.addEventListener("scroll", sweep, { passive: true });
  window.addEventListener("scrollend", sweep, { passive: true });
}
