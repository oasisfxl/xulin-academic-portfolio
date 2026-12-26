"use client";

import { useCompanions } from "./companions/Companions";
import { Perch } from "./companions/Perch";
import { useLanguage } from "@/components/LanguageProvider";
import { LineSidebar } from "@/components/react-bits/LineSidebar";
import type { DocumentHeading } from "@/components/react-bits/LineSidebar";
import { ChevronDown, List } from "lucide-react";
import { useState } from "react";

export function DocumentOutline({ headings }: { headings: DocumentHeading[] }) {
  const { language } = useLanguage();
  const { prefs, reader, interact, reduced } = useCompanions();
  const [open, setOpen] = useState(false);
  if (!headings.length) return null;
  const label = language === "zh" ? "文章目录" : "On this page";
  return (
    <div className="document-outline">
      <Perch seat="reading" />
      <p className="outline-label section-label">{label}</p>
      <button
        type="button"
        className="outline-toggle"
        aria-expanded={open}
        aria-controls="document-headings"
        onClick={() => setOpen(!open)}
      >
        <List size={16} />
        <span>{label}</span>
        <ChevronDown
          size={16}
          style={{ transform: open ? "rotate(180deg)" : undefined }}
        />
      </button>
      <div id="document-headings" className="outline-content" data-open={open}>
        <LineSidebar
          headings={headings}
          onItemClick={() => {
            if (prefs.visible && !reduced) interact(reader);
          }}
          accentColor="var(--accent)"
          textColor="var(--muted)"
          showIndex={!headings.some((h) => /^\d+\./.test(h.label))}
          markerColor="var(--faint)"
          fontSize={0.82}
          markerLength={28}
          maxShift={12}
          itemGap={14}
        />
      </div>
    </div>
  );
}
