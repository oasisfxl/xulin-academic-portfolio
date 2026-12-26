"use client";

import { BookOpen, EyeOff, PinOff, UserRound, Shuffle } from "lucide-react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "../LanguageProvider";
import { useCompanions } from "./Companions";
import type { Companion, Point } from "./positions";

export function CompanionMenu({
  name,
  point,
  close,
}: {
  name: Companion;
  point: Point;
  close: () => void;
}) {
  const zh = useLanguage().language === "zh";
  const { prefs, area, change, toggle } = useCompanions();
  const menu = useRef<HTMLDivElement>(null);
  const pinned = prefs.reader === name;
  const floating = prefs.free[area]?.[name];
  useEffect(() => {
    const panel = menu.current;
    if (!panel) return;
    const previous = document.activeElement;
    panel.querySelector("button")?.focus({ preventScroll: true });
    function outside(e: Event) {
      if (e.target instanceof Node && !panel?.contains(e.target)) close();
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        close();
        if (previous instanceof HTMLElement)
          previous.focus({ preventScroll: true });
      }
    }
    window.addEventListener("pointerdown", outside, true);
    window.addEventListener("focusin", outside);
    window.addEventListener("keydown", escape);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close);
    return () => {
      window.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("focusin", outside);
      window.removeEventListener("keydown", escape);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close);
    };
  }, [close]);
  return createPortal(
    <div
      role="group"
      aria-label={name}
      ref={menu}
      className="companion-menu"
      style={{
        left: "clamp(8px, " + point.x + "px, 100vw - 190px)",
        top: "clamp(8px, " + point.y + "px, 100dvh - 212px)",
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        close();
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <strong>{name}</strong>
      <button
        type="button"
        onClick={() => change({ reader: pinned ? "auto" : name })}
      >
        {pinned ? <Shuffle /> : <BookOpen />}
        {pinned
          ? zh
            ? "按文章自动陪读"
            : "Auto by article"
          : zh
            ? "指定为陪读"
            : "Set as reader"}
      </button>
      {floating && (
        <button
          type="button"
          onClick={() => {
            const free = { ...prefs.free[area] };
            delete free[name];
            change({ free: { ...prefs.free, [area]: free } });
          }}
        >
          <PinOff />
          {zh ? "回到边框" : "Return to edge"}
        </button>
      )}
      {prefs.enabled.length > 1 && (
        <button type="button" onClick={() => change({ enabled: [name] })}>
          <UserRound />
          {zh ? "只留她" : "Keep only this one"}
        </button>
      )}
      <button type="button" onClick={() => toggle(name)}>
        <EyeOff />
        {zh ? "隐藏" : "Hide"} {name}
      </button>
    </div>,
    document.body,
  );
}
