"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { useReducedMotion } from "framer-motion";
import {
  defaults,
  areaFor,
  readerFor,
  type Area,
  names,
  occupants,
  preferenceKey,
  readPreferences,
  type Companion,
  type Position,
  type Preferences,
} from "./positions";
import "./companions.css";

type Reaction = { who: Companion; friend?: Companion; landed: boolean };
type CompanionState = {
  prefs: Preferences;
  area: Area;
  reader: Companion;
  toggle: (name: Companion) => void;
  change: (patch: Partial<Preferences>) => void;
  reduced: boolean;
  asleep: boolean;
  napping: boolean;
  idle?: Companion;
  reaction?: Reaction;
  dragging?: Companion;
  lift: (name?: Companion) => void;
  interact: (name: Companion, position?: Position) => void;
};

const Context = createContext<CompanionState | null>(null);
export function useCompanions() {
  const value = useContext(Context);
  if (!value) throw new Error("Missing CompanionProvider");
  return value;
}

export function CompanionProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState(defaults);
  const path = usePathname();
  const area = areaFor(path);
  const reader = readerFor(prefs, path);
  const [dragging, lift] = useState<Companion>();
  const [idle, setIdle] = useState<Companion>();
  const [reaction, setReaction] = useState<Reaction>();
  const [napping, setNapping] = useState(false);
  const [asleep, setAsleep] = useState(false);
  const reduced = !!useReducedMotion() || prefs.activity === 0;
  const turn = useRef(0);

  useEffect(() => {
    const sync = () => setPrefs(readPreferences());
    const clock = () => {
      const hour = new Date().getHours();
      setAsleep(hour >= 23 || hour < 6);
    };
    const frame = requestAnimationFrame(() => {
      sync();
      clock();
    });
    window.addEventListener("storage", sync);
    document.addEventListener("visibilitychange", clock);
    const minute = setInterval(clock, 60000);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("storage", sync);
      document.removeEventListener("visibilitychange", clock);
      clearInterval(minute);
    };
  }, []);

  // Decode the alternate sheet before the first pickup so changing poses never blanks a frame.
  useEffect(() => {
    if (!prefs.visible) return;
    const sheet = new Image();
    sheet.fetchPriority = "low";
    sheet.src =
      area === "studio" ? "/companions.webp" : "/companions-standing.webp";
    void sheet.decode().catch(() => {});
  }, [area, prefs.visible]);

  useEffect(() => {
    if (reduced || !prefs.visible || dragging) return;
    const cheer = () => {
      const visible = Array.from(
        document.querySelectorAll<HTMLElement>(".companion[data-name]"),
      ).filter((node) => {
        const rect = node.getBoundingClientRect();
        if (rect.top < 0 || rect.bottom > innerHeight) return false;
        const clip = node.closest(".gallery-viewport")?.getBoundingClientRect();
        return (
          rect.left >= (clip?.left ?? 0) &&
          rect.right <= (clip?.right ?? innerWidth)
        );
      });
      visible.forEach((node, i) => {
        node
          .querySelector(".companion-body")
          ?.animate(
            [
              { transform: "scale(1.06,.94)" },
              { transform: "translateY(-19%) rotate(-6deg)", offset: 0.4 },
              { transform: "none" },
            ],
            { duration: 480, delay: i * 66, easing: "ease-out" },
          );
      });
    };
    document.addEventListener("xf:cheer", cheer);
    return () => document.removeEventListener("xf:cheer", cheer);
  }, [reduced, prefs.visible, dragging]);

  function change(patch: Partial<Preferences>) {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    try {
      localStorage.setItem(preferenceKey, JSON.stringify(next));
    } catch {
      /* Session-only preferences. */
    }
  }

  function toggle(name: Companion) {
    const enabled =
      prefs.enabled.includes(name) && prefs.visible
        ? prefs.enabled.filter((n) => n !== name)
        : names.filter(
            (n) => n === name || (prefs.visible && prefs.enabled.includes(n)),
          );
    change({
      visible: !!enabled.length,
      enabled: enabled.length ? enabled : [...names],
    });
  }

  function interact(who: Companion, position?: Position) {
    let friend: Companion | undefined;
    if (position) {
      const { seat, x } = position;
      const loose = { ...prefs.free[area] };
      delete loose[who];
      const patch: Partial<Preferences> = {
        free: { ...prefs.free, [area]: loose },
      };
      if (seat === "free") {
        const { y } = position;
        friend =
          area === "reading"
            ? undefined
            : prefs.enabled.find((n) => {
                const other = loose[n];
                return (
                  other &&
                  Math.hypot(
                    (x - other.x) * innerWidth,
                    (y - other.y) * innerHeight,
                  ) < 110
                );
              });
        loose[who] = { x, y };
      } else {
        if (seat === "studio" || seat === "library")
          patch[seat] = { ...prefs[seat], [who]: x };
        else if (seat === "reading") patch.reading = x;
        else patch.home = { ...prefs.home, [who]: position };
        const other = occupants(prefs, seat, reader)
          .filter((p) => p.name !== who)
          .sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
        if (
          other &&
          Math.abs(other.x - x) <
            (seat === "recent" || seat === "library" || seat === "studio"
              ? 0.14
              : 0.48)
        )
          friend = other.name;
      }
      change(patch);
    }
    if (who === "DeepSeek" || friend === "DeepSeek") setNapping(false);
    setReaction({ who, friend, landed: !!position });
  }

  useEffect(() => {
    if (!reaction) return;
    const timeout = setTimeout(() => {
      if (reaction.who === "DeepSeek" && !reaction.landed && !reduced)
        setNapping(true);
      setReaction(undefined);
    }, 3000);
    return () => clearTimeout(timeout);
  }, [reaction, reduced]);

  useEffect(() => {
    if (!napping) return;
    const timeout = setTimeout(() => setNapping(false), 5600);
    return () => clearTimeout(timeout);
  }, [napping]);

  useEffect(() => {
    if (reduced || !prefs.visible || asleep) return;
    const interval = setInterval(
      () => {
        if (
          document.hidden ||
          document.querySelector("dialog[open],[data-site-content][inert]")
        )
          return;
        const enabled = area === "reading" ? [reader] : prefs.enabled;
        setIdle(enabled[turn.current++ % enabled.length]);
      },
      prefs.activity === 2 ? 3400 : 6700,
    );
    return () => clearInterval(interval);
  }, [
    prefs.enabled,
    prefs.visible,
    prefs.activity,
    reduced,
    asleep,
    area,
    reader,
  ]);

  useEffect(() => {
    if (!idle) return;
    const duration = { Gemini: 2000, Claude: 3200, DeepSeek: 2500, GPT: 2600 };
    const timeout = setTimeout(() => setIdle(undefined), duration[idle]);
    return () => clearTimeout(timeout);
  }, [idle]);

  return (
    <Context.Provider
      value={{
        prefs,
        area,
        reader,
        toggle,
        change,
        reduced,
        asleep,
        napping,
        idle,
        reaction,
        dragging,
        lift,
        interact,
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function Sprite({
  name,
  pose = 0,
  standing = false,
}: {
  name: Companion;
  pose?: 0 | 1 | 2 | 3;
  standing?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className="companion-sprite"
      style={
        standing && pose < 2
          ? {
              backgroundImage: "url(/companions-standing.webp)",
              backgroundSize: "400% 200%",
              backgroundPosition:
                (names.indexOf(name) * 100) / 3 + "% " + pose * 100 + "%",
            }
          : {
              backgroundPosition:
                (pose * 100) / 3 + "% " + (names.indexOf(name) * 100) / 3 + "%",
            }
      }
    />
  );
}
