"use client";

import { useLanguage } from "./LanguageProvider";
import { BorderGlow } from "@/components/react-bits/BorderGlow";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

type ComingSoonModalProps = {
  open: boolean;
  projectTitle?: string;
  onClose: () => void;
};

export function ComingSoonModal({
  open,
  projectTitle,
  onClose,
}: ComingSoonModalProps) {
  const zh = useLanguage().language === "zh";
  const closeButton = useRef<HTMLButtonElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);
  const mounted = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );

  useEffect(() => {
    if (!open) {
      return;
    }

    const previousFocus = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    const content = document.querySelector<HTMLElement>("[data-site-content]");
    const wasInert = content?.inert ?? false;
    const preview = document.querySelector<HTMLElement>(".gallery-preview");
    document.body.style.overflow = "hidden";
    if (content) content.inert = true;
    if (preview) preview.inert = true;
    const frame = requestAnimationFrame(() => closeButton.current?.focus());
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
      }
      if (event.key === "Tab") {
        event.preventDefault();
        closeButton.current?.focus();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = overflow;
      if (content) content.inert = wasInert;
      if (preview) preview.inert = false;
      previousFocus?.focus({ preventScroll: true });
    };
  }, [open]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          aria-modal="true"
          className="fixed inset-0 z-[210] grid place-items-center bg-black/80 px-5"
          aria-labelledby="coming-soon-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          onClick={onClose}
        >
          <motion.div
            className="relative w-full max-w-sm"
            initial={{ opacity: 0, y: 22, scale: 0.965 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.985 }}
            transition={{
              type: "spring",
              stiffness: 290,
              damping: 28,
              mass: 0.8,
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <BorderGlow
              animated
              backgroundColor="var(--paper)"
              borderRadius={8}
              colors={["#aebbd1", "#a899c7", "#c8b78a"]}
              fillOpacity={0.28}
              glowColor="215 32 76"
              glowIntensity={0.72}
              glowRadius={34}
            >
              <div className="relative p-7 bg-[var(--paper)] text-[var(--foreground)]">
                <motion.button
                  aria-label="Close dialog"
                  ref={closeButton}
                  className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full text-xl text-[var(--muted)] transition-colors hover:bg-[var(--subtle)] hover:text-[var(--accent)]"
                  title="Close"
                  type="button"
                  whileTap={{ scale: 0.88 }}
                  onClick={onClose}
                >
                  ×
                </motion.button>
                <p className="text-xs uppercase text-[var(--accent)]">
                  {projectTitle}
                </p>
                <h2
                  id="coming-soon-title"
                  className="mt-3 pr-8 text-xl font-medium"
                >
                  {zh ? "项目完善中，Coming soon." : "Coming soon."}
                </h2>
                <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
                  {zh
                    ? "目前仅公开摘要，完整内容尚未发布。"
                    : "Only the summary is available for now."}
                </p>
              </div>
            </BorderGlow>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
