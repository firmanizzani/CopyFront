lucide.createIcons();
const menu = document.querySelector("#menu");
const nav = document.querySelector("nav");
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
for (const b of buttons)
  b.onclick = () => {
    buttons.forEach((other) =>
      other.setAttribute("aria-pressed", String(b === other)),
    );
    screenImg.src = "/assets/images/" + b.dataset.view + "-Navy.png";
    screenImg.alt = "Contoh tampilan " + b.dataset.view + " CopyFront";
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
