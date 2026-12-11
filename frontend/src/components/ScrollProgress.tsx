import { motion, useScroll, useSpring } from "motion/react";

/** A thin lapis-to-marigold bar along the top of the window that fills as the page scrolls. */
export default function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 220, damping: 32, restDelta: 0.001 });
  return (
    <motion.div aria-hidden="true" style={{ scaleX }}
      className="pointer-events-none fixed inset-x-0 top-0 z-[3000] h-[3px] origin-left bg-gradient-to-r from-lapis via-lapis-glow to-marigold print:hidden" />
  );
}
