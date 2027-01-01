"use strict";

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const menu = document.querySelector(".menu-toggle");
const nav = document.querySelector(".site-nav");
const header = document.querySelector(".site-header");
const narrow = matchMedia("(max-width: 620px)");
const lightbox = document.querySelector(".lightbox");

function setMenu(open, returnFocus = false) {
  if (!menu || !nav) return;
  menu.setAttribute("aria-expanded", String(open));
  nav.classList.toggle("is-open", open);
  if (returnFocus) menu.focus();
}

if (menu && nav && header) {
  header.classList.add("menu-ready");
  const updateMenu = () => {
    menu.hidden = !narrow.matches;
    setMenu(false);
  };
  updateMenu();
  narrow.addEventListener("change", updateMenu);
  menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") !== "true"));
  header.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") setMenu(false, true);
  });
  document.addEventListener("pointerdown", (event) => {
    if (!header.contains(event.target)) setMenu(false);
  });
}

// Figma scroll curve: cubic-bezier(.35, 0, .2, 1) over 580ms.
function scrollCurve(progress) {
  const curve = (t, a, b) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
  let low = 0;
  let high = 1;
  for (let step = 0; step < 14; step += 1) {
    const t = (low + high) / 2;
    if (curve(t, .35, .2) < progress) low = t;
    else high = t;
  }
  return curve((low + high) / 2, 0, 1);
}

let scrollFrame = 0;
function scrollToSection(target) {
  cancelAnimationFrame(scrollFrame);
  const offset = header?.getBoundingClientRect().height ?? 0;
  const start = window.scrollY;
  const root = document.scrollingElement;
  const end = target === document.body ? 0 : Math.min(root.scrollHeight - root.clientHeight, Math.max(0, start + target.getBoundingClientRect().top - offset));
  if (target === document.body) document.querySelector(".brand")?.focus({ preventScroll: true });
  else target.focus({ preventScroll: true });
  if (reducedMotion.matches || Math.abs(start - end) < 2) {
    window.scrollTo(0, end);
    return;
  }
  const started = performance.now();
  const step = (timestamp) => {
    const progress = Math.min(1, (timestamp - started) / 580);
    window.scrollTo(0, progress === 1 ? end : start + (end - start) * scrollCurve(progress));
    if (progress < 1) scrollFrame = requestAnimationFrame(step);
  };
  scrollFrame = requestAnimationFrame(step);
}

function updateActiveLink() {
  for (const link of nav?.querySelectorAll("a") ?? []) {
    if (location.hash === link.hash) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}

if (nav) {
  updateActiveLink();
  window.addEventListener("hashchange", updateActiveLink);
  for (const action of ["wheel", "touchstart"]) {
    window.addEventListener(action, () => cancelAnimationFrame(scrollFrame), { passive: true });
  }
  for (const link of document.querySelectorAll('a[href^="#"]')) {
    link.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const target = document.getElementById(link.hash.slice(1));
      if (!target) return;
      event.preventDefault();
      setMenu(false);
      if (location.hash !== link.hash) history.pushState(null, "", link.hash);
      updateActiveLink();
      scrollToSection(target);
    });
  }
}

function watchImage(image) {
  const showFallback = () => {
    const holder = image.closest(".media");
    if (!holder || image.hidden) return;
    const fallback = document.createElement("span");
    fallback.className = "image-fallback";
    fallback.textContent = `Gambar tidak tersedia: ${image.alt}`;
    image.hidden = true;
    holder.classList.add("is-missing");
    holder.append(fallback);
  };
  image.addEventListener("error", showFallback, { once: true });
  if (image.complete && !image.naturalWidth && image.getAttribute("src")) showFallback();
}

document.querySelectorAll(".media img").forEach(watchImage);

if (lightbox && typeof lightbox.showModal === "function") {
  let opener;
  const media = lightbox.querySelector(".lightbox-media");
  const caption = lightbox.querySelector("figcaption");
  for (const preview of document.querySelectorAll(".project-preview")) {
    preview.setAttribute("aria-haspopup", "dialog");
    preview.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = preview;
      const image = new Image();
      image.alt = preview.querySelector("img").alt;
      media.classList.remove("is-missing");
      media.replaceChildren(image);
      caption.textContent = preview.closest("figure").querySelector("h3").textContent;
      watchImage(image);
      image.src = preview.href;
      lightbox.showModal();
    });
  }
  lightbox.addEventListener("click", (event) => {
    if (event.target !== lightbox) return;
    const rect = lightbox.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) lightbox.close();
  });
  lightbox.addEventListener("close", () => {
    media.replaceChildren();
    opener?.focus();
  });
}

// Pass the Smart Animate timing to the native cross-document transition, when available.
let smartNavigation = false;
document.querySelectorAll('[data-transition="smart"]').forEach((link) => {
  link.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    smartNavigation = true;
    setTimeout(() => { smartNavigation = false; }, 1000);
  });
});
window.addEventListener("pageswap", (event) => {
  if (smartNavigation && !reducedMotion.matches) event.viewTransition?.types?.add("smart");
});
