/**
 * Site-wide motion, installed once: a soft spotlight that follows the pointer over every card,
 * a gentle tilt on elements marked data-tilt, and a reveal for cards that scroll into view.
 * Everything is skipped for people who ask their system for reduced motion.
 */
export function installFx() {
  if (typeof window === "undefined") return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Spotlight: cards read --mx/--my in CSS
  window.addEventListener("pointermove", (e) => {
    const card = (e.target as Element | null)?.closest?.(".card") as HTMLElement | null;
    if (card) {
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    }
    if (reduce) return;
    const tilt = (e.target as Element | null)?.closest?.("[data-tilt]") as HTMLElement | null;
    document.querySelectorAll<HTMLElement>("[data-tilting]").forEach((el) => {
      if (el !== tilt) { el.style.transform = ""; el.removeAttribute("data-tilting"); }
    });
    if (tilt) {
      const r = tilt.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      tilt.setAttribute("data-tilting", "");
      tilt.style.transform = `perspective(700px) rotateX(${(-y * 6).toFixed(2)}deg) rotateY(${(x * 8).toFixed(2)}deg) translateY(-2px)`;
    }
  }, { passive: true });

  if (reduce || !("IntersectionObserver" in window)) return;

  // Reveal: cards that start below the fold fade and rise in as they arrive
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) {
        const el = en.target as HTMLElement;
        el.classList.add("fx-in");
        // Hand the element back to its own hover styles once it has arrived
        window.setTimeout(() => el.classList.remove("fx-reveal", "fx-in"), 700);
        io.unobserve(en.target);
      }
    });
  }, { rootMargin: "0px 0px -6% 0px" });
  const scan = () => {
    document.querySelectorAll<HTMLElement>(".card:not([data-fx]), [data-reveal]:not([data-fx])").forEach((el) => {
      el.setAttribute("data-fx", "");
      if (el.getBoundingClientRect().top > window.innerHeight * 0.96) {
        el.classList.add("fx-reveal");
        io.observe(el);
      }
    });
  };
  new MutationObserver(() => requestAnimationFrame(scan)).observe(document.body, { childList: true, subtree: true });
  scan();
}
