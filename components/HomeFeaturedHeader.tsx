"use client";

import { useLanguage } from "@/components/LanguageProvider";
import { motion } from "framer-motion";

export function HomeFeaturedHeader() {
  const { t } = useLanguage();

  return (
    <motion.div
      className="research-index-heading"
      initial={{ opacity: 0, y: 14 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      viewport={{ once: true, margin: "-80px" }}
      whileInView={{ opacity: 1, y: 0 }}
    >
      <h2 className="editorial text-4xl sm:text-5xl">
        {t("homeProjects.title")}
      </h2>
    </motion.div>
  );
}
