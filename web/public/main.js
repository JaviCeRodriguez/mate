// Match the IDE theme contract. Absent or invalid means system.
const themeChoice = document.getElementById("theme-choice");
const themes = new Set(["system", "light", "dark"]);
let preference = "system";
try {
  const saved = localStorage.getItem("mate-theme");
  if (themes.has(saved)) preference = saved;
} catch {}
function applyTheme(value) {
  if (!themes.has(value)) value = "system";
  if (value === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = value;
  if (themeChoice) themeChoice.value = value;
}
applyTheme(preference);
themeChoice?.addEventListener("change", () => {
  const value = themeChoice.value;
  if (!themes.has(value)) return;
  applyTheme(value);
  try { localStorage.setItem("mate-theme", value); } catch {}
});
window.addEventListener("storage", (event) => {
  if (event.key === "mate-theme") applyTheme(event.newValue);
});

// A small pointer highlight keeps the real IDE screenshot as the hero.
const studio = document.querySelector(".studio");
if (studio && matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) {
  studio.addEventListener("pointermove", (event) => {
    const bounds = studio.getBoundingClientRect();
    studio.style.setProperty("--studio-x", `${event.clientX - bounds.left}px`);
    studio.style.setProperty("--studio-y", `${event.clientY - bounds.top}px`);
    studio.classList.add("is-pointing");
  });
  studio.addEventListener("pointerleave", () => studio.classList.remove("is-pointing"));
}

// Motion is decorative; content stays visible with JavaScript disabled or reduced motion.
if (
  !matchMedia("(prefers-reduced-motion: reduce)").matches &&
  "IntersectionObserver" in window
) {
  const elements = [...document.querySelectorAll(".reveal")];
  if (elements.length) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
      },
      { threshold: 0.05 },
    );
    document.documentElement.classList.add("reveal-ready");
    for (const element of elements) observer.observe(element);
  }
}
for (const menu of document.querySelectorAll(
  "details.mobile-nav, details.doc-mobile",
)) {
  menu.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.open) {
      menu.open = false;
      menu.querySelector("summary")?.focus();
    }
  });
}

for (const block of document.querySelectorAll(".doc-article pre")) {
  if (!navigator.clipboard?.writeText) continue;
  const code = block.querySelector("code");
  if (!code) continue;
  const wrap = document.createElement("div");
  wrap.className = "copy-block";
  block.before(wrap);
  wrap.append(block);
  const button = document.createElement("button");
  button.type = "button";
  button.className = "copy-code";
  button.textContent = "Copy";
  button.setAttribute("aria-label", "Copy code block");
  wrap.append(button);
  const status = document.createElement("span");
  status.className = "sr-only";
  status.setAttribute("role", "status");
  wrap.append(status);
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(code.textContent || "");
      button.textContent = "Copied";
      status.textContent = "Code copied to clipboard";
    } catch {
      button.textContent = "Select code";
      status.textContent =
        "Clipboard unavailable. Select and copy the code manually.";
    }
    setTimeout(() => {
      button.textContent = "Copy";
    }, 1800);
  });
}
