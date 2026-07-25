"use client";

import { useLanguage } from "@/components/LanguageProvider";
import { AnimatePresence, motion } from "framer-motion";
import {
  ComponentPropsWithoutRef,
  isValidElement,
  ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import styles from "./CodeBlock.module.css";

type CopyState = "idle" | "copied" | "failed";

function nodeToText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(nodeToText).join("");
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return nodeToText(node.props.children);
  }
  return "";
}

function legacyCopy(text: string) {
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand("copy");
  textarea.remove();
  if (!copied) throw new Error("Copy command was rejected");
}

export function CodeBlock({
  children,
  ...props
}: ComponentPropsWithoutRef<"pre">) {
  const { t } = useLanguage();
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const resetTimer = useRef<number | null>(null);
  const code = useMemo(
    () => nodeToText(children).replace(/\n$/, ""),
    [children]
  );

  useEffect(
    () => () => {
      if (resetTimer.current !== null) {
        window.clearTimeout(resetTimer.current);
      }
    },
    []
  );

  async function copyCode() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      } else {
        legacyCopy(code);
      }
      setCopyState("copied");
    } catch {
      try {
        legacyCopy(code);
        setCopyState("copied");
      } catch {
        setCopyState("failed");
      }
    }

    if (resetTimer.current !== null) {
      window.clearTimeout(resetTimer.current);
    }
    resetTimer.current = window.setTimeout(() => setCopyState("idle"), 1800);
  }

  const label =
    copyState === "copied"
      ? t("code.copied")
      : copyState === "failed"
        ? t("code.copyFailed")
        : t("code.copy");

  return (
    <div className={styles.shell}>
      <pre {...props}>{children}</pre>
      <button
        aria-label={label}
        className={`${styles.copyButton} ${
          copyState === "copied"
            ? styles.copied
            : copyState === "failed"
              ? styles.failed
              : ""
        }`}
        onClick={copyCode}
        type="button"
      >
        <AnimatePresence initial={false} mode="wait">
          <motion.span
            animate={{ opacity: 1, y: 0 }}
            className={styles.label}
            exit={{ opacity: 0, y: -4 }}
            initial={{ opacity: 0, y: 4 }}
            key={copyState}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          >
            {label}
          </motion.span>
        </AnimatePresence>
      </button>
    </div>
  );
}
