import { motion } from "motion/react";
import type { ReactNode } from "react";

/** The one heading every app page opens with: a quiet label, a large title, a line of context and the page's actions. */
export default function PageHeader({ kicker, title, children, actions }: {
  kicker?: ReactNode; title: ReactNode; children?: ReactNode; actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <motion.div className="min-w-0 max-w-2xl" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}>
        {kicker && <p className="mb-2 text-sm font-medium text-muted">{kicker}</p>}
        <h1 className="page-title">{title}</h1>
        {children && <p className="mt-3 text-[1.02rem] leading-relaxed text-ink-soft">{children}</p>}
      </motion.div>
      {actions && (
        <motion.div className="flex flex-wrap items-center gap-2" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.15 }}>
          {actions}
        </motion.div>
      )}
    </header>
  );
}
