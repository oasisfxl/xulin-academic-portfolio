"use client";

import NumberFlow from "@number-flow/react";
import { DAILY_HEARTS, HEART_BATCH } from "@/lib/applause";
import { useReducedMotion } from "framer-motion";
import { Heart, Sparkle, Star } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLanguage } from "./LanguageProvider";
import "./applause.css";

const rollTiming = { duration: 260, easing: "cubic-bezier(.2,.72,.22,1)" };
const fastTiming = { duration: 150, easing: "cubic-bezier(.18,.6,.24,1)" };
const fadeTiming = { duration: 130, easing: "ease-out" };

function Counter({ value, fast }: { value: number; fast: boolean }) {
  return (
    <NumberFlow
      value={value}
      locales="en-US"
      transformTiming={rollTiming}
      spinTiming={fast ? fastTiming : rollTiming}
      opacityTiming={fadeTiming}
    />
  );
}

export function Applause({ path }: { path: string }) {
  const zh = useLanguage().language === "zh";
  const reduced = useReducedMotion();
  const url = "/api/applause?page=" + encodeURIComponent(path);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState(false);
  const [streak, setStreak] = useState(0);
  const [liked, setLiked] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const effects = useRef<HTMLSpanElement>(null);
  const combo = useRef(0);
  const hold = useRef(0);
  const reset = useRef(0);
  const schedule = useRef<() => void>(() => {});
  const pressed = useRef(false);
  const acted = useRef(false);
  const label = zh
    ? path === "/"
      ? "给网站点赞"
      : "给本文点赞"
    : path === "/"
      ? "Like this site"
      : "Like this post";

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    let allowance = DAILY_HEARTS;
    let day = Math.floor(Date.now() / 86400000);
    let confirmed = 0;
    let queued = 0;
    let inFlight = 0;
    let timer = 0;
    // On the first write we stop listening to the initial read: a late GET
    // might already include our batch. Serialize writes except at page exit.
    let started = false;
    fetch(url, { signal, credentials: "omit" })
      .then(async (res) => {
        if (!res.ok) return;
        const data = await res.json();
        if (!started && !signal.aborted && Number.isSafeInteger(data.total)) {
          confirmed = data.total;
          setTotal(confirmed + queued);
        }
      })
      .catch(() => {});

    async function flush(leaving = false) {
      clearTimeout(timer);
      timer = 0;
      if (!queued || (inFlight && !leaving)) return;
      started = true;
      const amount = Math.min(queued, HEART_BATCH);
      inFlight += amount;
      queued -= amount;
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: {
            "x-hearts": String(amount),
            "x-batch": crypto.randomUUID(),
          },
          credentials: "omit",
          keepalive: true,
        });
        if (!res.ok) throw Error();
        const data = await res.json();
        if (
          !Number.isSafeInteger(data.total) ||
          !Number.isSafeInteger(data.remaining)
        )
          throw Error();
        confirmed = Math.max(confirmed, data.total);
        allowance = Math.min(allowance, Math.max(0, data.remaining - queued));
        if (!signal.aborted) setError(false);
      } catch {
        allowance += amount;
        if (!signal.aborted) setError(true);
      } finally {
        inFlight -= amount;
        // Reconcile only this batch; do not erase taps made during the request.
        if (!signal.aborted && !inFlight) setTotal(confirmed + queued);
        if (queued && !timer) void flush(leaving);
      }
    }
    const stop = () => {
      stopHold();
      void flush();
    };
    const leave = () => {
      stopHold();
      void flush(true);
    };
    schedule.current = () => {
      const today = Math.floor(Date.now() / 86400000);
      if (today !== day) {
        day = today;
        allowance = DAILY_HEARTS;
      }
      if (allowance <= 0) return;
      allowance--;
      queued++;
      setTotal((old) => old + 1);
      clearTimeout(timer);
      if (queued >= HEART_BATCH) void flush();
      else timer = window.setTimeout(() => void flush(), 520);
    };
    window.addEventListener("pagehide", leave);
    window.addEventListener("blur", stop);
    return () => {
      controller.abort();
      clearTimeout(reset.current);
      leave();
      schedule.current = () => {};
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("blur", stop);
    };
  }, [url]);

  function pulse() {
    const n = ++combo.current;
    schedule.current();
    setError(false);
    setLiked(true);
    setStreak(n);
    clearTimeout(reset.current);
    reset.current = window.setTimeout(() => {
      combo.current = 0;
      setStreak(0);
    }, 930);
    if (reduced || !button.current) return;
    const node = button.current;
    const tier = n >= 20 ? 3 : n >= 10 ? 2 : n >= 4 ? 1 : 0;
    const milestone =
      [4, 10, 20, 35, 50].includes(n) || (n > 50 && n % 20 === 0);
    const icon = node.querySelector(".heart-icon")!;
    icon.getAnimations().forEach((a) => a.cancel());
    icon.animate(
      [
        { transform: "scale(.76)" },
        { transform: "scale(" + (1.28 + tier * 0.06) + ") rotate(-9deg)" },
        { transform: "scale(.96) rotate(3deg)" },
        { transform: "none" },
      ],
      { duration: 390, easing: "cubic-bezier(.2,.7,.25,1)" },
    );
    const sparks = effects.current!.children;
    // Keep just three original shapes in the initial page. Reuse a bounded
    // particle pool after the first tap instead of mounting nodes per pulse.
    if (sparks.length === 3) {
      for (let i = 0; i < 18; i++)
        effects.current!.append(sparks[i % 3].cloneNode(true));
    }
    const count = milestone ? 16 : [3, 5, 7, 9][tier];
    for (let i = 0; i < count; i++) {
      const el = sparks[(n * 7 + i) % sparks.length];
      el.getAnimations().forEach((a) => a.cancel());
      const angle = ((i + Math.random() * 0.75) / count) * Math.PI;
      const radius =
        (milestone ? 106 : 43 + tier * 13) * (0.6 + Math.random() * 0.4);
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius + 28;
      el.animate(
        [
          { transform: "translateY(10px) scale(.3)", opacity: 0 },
          {
            transform: `translate(${x * 0.48}px,${y * 0.28 + 11}px) scale(1)`,
            opacity: 1,
            offset: 0.3,
          },
          {
            transform: `translate(${x}px,${y}px) rotate(${x * 1.5}deg) scale(.38)`,
            opacity: 0,
          },
        ],
        {
          duration: 550 + 180 * Math.random(),
          easing: "cubic-bezier(.16,.7,.38,1)",
        },
      );
    }
    if (milestone) {
      node.querySelector(".heart-ring")?.animate(
        [
          { opacity: 0.8, transform: "scale(.55)" },
          { opacity: 0, transform: "scale(2.45)" },
        ],
        { duration: 560, easing: "ease-out" },
      );
      document.dispatchEvent(new Event("xf:cheer"));
    }
  }
  function stopHold() {
    clearTimeout(hold.current);
    pressed.current = false;
  }
  const message = error
    ? zh
      ? "点赞未保存，请重试"
      : "Like not saved. Try again."
    : label + (zh ? " · 可连点或长按" : " · Tap or hold");
  return (
    <div className="heart-slot">
      <button
        ref={button}
        type="button"
        className="heart-button"
        aria-label={label + " · " + total}
        title={message}
        data-liked={liked || undefined}
        data-level={streak >= 20 ? 3 : streak >= 10 ? 2 : streak >= 4 ? 1 : 0}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0 || pressed.current) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          pressed.current = true;
          acted.current = false;
          const repeat = () => {
            acted.current = true;
            pulse();
            hold.current = window.setTimeout(
              repeat,
              combo.current < 6 ? 170 : 115,
            );
          };
          hold.current = window.setTimeout(repeat, 320);
        }}
        onPointerUp={stopHold}
        onPointerCancel={stopHold}
        onLostPointerCapture={stopHold}
        onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => {
          if (!acted.current || !e.detail) pulse();
          acted.current = false;
        }}
      >
        <span className="heart-origin" aria-hidden="true">
          <Heart className="heart-icon" size={20} strokeWidth={1.9} />
          <span className="heart-ring" />
          <span ref={effects} className="heart-particles">
            <span className="heart-spark">
              <Heart size={12} fill="currentColor" />
            </span>
            <span className="heart-spark">
              <Sparkle size={9} fill="currentColor" />
            </span>
            <span className="heart-spark">
              <Star size={11} fill="currentColor" />
            </span>
          </span>
        </span>
        <span className="heart-total" aria-hidden="true">
          <Counter value={total} fast={streak > 2} />
        </span>
        {streak > 0 && (
          <span className="heart-combo" aria-hidden="true">
            {streak === 1 ? "+" : "×"}
            <Counter value={streak} fast />
          </span>
        )}
      </button>
      <span className={error ? "heart-fail" : "sr-only"} role="status">
        {error
          ? message
          : streak
            ? ""
            : String(total) + (zh ? " 个赞" : " likes")}
      </span>
    </div>
  );
}
