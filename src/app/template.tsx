"use client";

import { motion } from "framer-motion";

// Re-mounts on every navigation — a short fade + 8px rise for each page.
// Framer resets the transform once the animation lands, so sticky/fixed
// descendants (navbar, Learn panels) behave normally afterwards.
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.2, 0.7, 0.2, 1] }}
    >
      {children}
    </motion.div>
  );
}
