"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { createPortal } from "react-dom";
import { Heart, MoonStar, Sparkles } from "lucide-react";
import { useLanguage } from "../LanguageProvider";
import { CompanionMenu } from "./CompanionMenu";
import { Sprite, useCompanions } from "./Companions";
import {
  arrange,
  occupants,
  type Companion,
  type Seat,
  type Point,
} from "./positions";

type Target = { element: HTMLElement; seat: Seat; x: number };
type Grab = {
  pointer: number;
  x: number;
  y: number;
  moved: boolean;
  offset: Point;
  trail: (Point & { time: number })[];
  timer?: ReturnType<typeof setTimeout>;
  target?: Target;
};

// Only land on whitespace owned by a shelf, never on a link, text or a clipped copy.
function nearest(
  x: number,
  y: number,
  span: number,
  tossed = false,
): Target | undefined {
  // The invisible strip above a cover is not a magnet: aim with the feet.
  let distance = 23;
  let target: Target | undefined;
  for (const element of document.querySelectorAll<HTMLElement>(
    "[data-perch]",
  )) {
    const rect = element.getBoundingClientRect();
    const clip = element.closest(".gallery-viewport")?.getBoundingClientRect();
    const left = Math.max(rect.left, clip?.left ?? 0);
    const right = Math.min(rect.right, clip?.right ?? window.innerWidth);
    if (
      !rect.width ||
      right - left < Math.min(90, rect.width / 2) ||
      rect.bottom < 0 ||
      rect.top > innerHeight
    )
      continue;
    const gap = Math.max(0, left - x, x - right);
    if (gap > (tossed ? span * 0.4 : 0)) continue;
    const center = Math.max(left + span / 2, Math.min(x, right - span / 2));
    const d =
      gap * 0.5 +
      Math.min(
        Math.abs(y + span * 0.365 - rect.bottom),
        Math.abs(y - rect.bottom),
      );
    if (d < distance) {
      distance = d;
      target = {
        element,
        seat: element.dataset.perch as Seat,
        x: (center - rect.left) / rect.width,
      };
    }
  }
  return target;
}

function viewport() {
  const header =
    document
      .querySelector(".site-header, .writer-header")
      ?.getBoundingClientRect().bottom ?? 0;
  return { width: innerWidth, height: innerHeight, header };
}

function clampToView(x: number, y: number, span: number, view = viewport()) {
  const r = span / 2 + 2;
  return {
    x: Math.max(r, Math.min(view.width - r, x)),
    y: Math.min(view.height - r, Math.max(r + view.header, y)),
  };
}

// Keep each character independently grabbable even after the viewport shrinks.
function separate(
  point: Point,
  taken: Point[],
  span: number,
  view: ReturnType<typeof viewport>,
) {
  const clear = (p: Point) =>
    taken.every(
      (other) => Math.hypot(p.x - other.x, p.y - other.y) >= span * 0.82,
    );
  if (clear(point)) return point;
  const candidates: Point[] = [];
  for (const p of taken) {
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const next = clampToView(p.x + dx * span, p.y + dy * span, span, view);
      if (clear(next)) candidates.push(next);
    }
  }
  const distance = (p: Point) => Math.hypot(p.x - point.x, p.y - point.y);
  return candidates.sort((a, b) => distance(a) - distance(b))[0] ?? point;
}

export function FreeCompanions() {
  const { prefs, area, reader } = useCompanions();
  const [view, setView] = useState({ width: 0, height: 0, header: 0 });
  useEffect(() => {
    const measure = () => setView(viewport());
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  if (!view.width || !prefs.visible) return null;
  const span = (view.width < 768 ? [58, 74, 92] : [66, 84, 104])[prefs.size];
  const members = area === "reading" ? [reader] : prefs.enabled;
  const taken: Point[] = [];
  return (
    <div className="companion-free">
      {members.map((name) => {
        const saved = prefs.free[area]?.[name];
        if (!saved) return null;
        const requested = clampToView(
          saved.x * view.width,
          saved.y * view.height,
          span,
          view,
        );
        const point = separate(requested, taken, span, view);
        taken.push(point);
        return (
          <Resident
            key={name}
            name={name}
            seat="free"
            center={point.x}
            top={point.y}
            span={span}
            width={view.width}
            duplicate={false}
          />
        );
      })}
    </div>
  );
}

export function Perch({
  seat,
  duplicate = false,
}: {
  seat: Seat;
  duplicate?: boolean;
}) {
  const { prefs, reader } = useCompanions();
  const shelf = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const group = occupants(prefs, seat, reader);
  const height =
    seat === "studio" ? [48, 58, 70][prefs.size] : [66, 84, 104][prefs.size];
  useEffect(() => {
    const node = shelf.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [prefs.visible]);
  if (!prefs.visible) return null;
  const items = width ? arrange(group, width, height) : [];
  return (
    <div
      ref={shelf}
      className="companion-perch"
      data-perch={seat}
      data-size={prefs.size}
      data-empty={!group.length || undefined}
    >
      {items.map(({ name, center, span }) => (
        <Resident
          key={name}
          name={name}
          seat={seat}
          center={center}
          span={span}
          width={width}
          duplicate={duplicate}
        />
      ))}
    </div>
  );
}

function Resident({
  name,
  seat,
  center,
  top,
  span,
  width,
  duplicate,
}: {
  name: Companion;
  seat: Seat | "free";
  top?: number;
  center: number;
  span: number;
  width: number;
  duplicate: boolean;
}) {
  const { reduced, idle, dragging, lift, interact, reaction, asleep, napping } =
    useCompanions();
  const zh = useLanguage().language === "zh";
  const ghost = useRef<HTMLDivElement>(null);
  const grab = useRef<Grab | null>(null);
  const [origin, setOrigin] = useState<{ x: number; y: number }>();
  const flight = useRef<{ stop?: () => void } | null>(null);
  const [watch, setWatch] = useState(false);
  const suppressClick = useRef(false);
  const [menu, setMenu] = useState<Point>();
  const closeMenu = useCallback(() => setMenu(undefined), []);
  const standing = seat === "free" || seat === "studio";
  function openMenu(x: number, y: number) {
    if (grab.current?.timer) clearTimeout(grab.current.timer);
    grab.current = null;
    suppressClick.current = true;
    setMenu({ x, y });
  }
  const active = reaction?.who === name || reaction?.friend === name;
  const friends = active && !!reaction?.friend;
  const sleepy =
    !active && (asleep || (name === "DeepSeek" && napping && !reduced));
  const reading = seat === "reading" && name === "Claude";
  const action = active || (!reduced && (watch || idle === name));
  const busy = reading ? !active : action;
  const pose = sleepy ? 3 : busy ? 1 : 0;
  const label = zh ? name + " · 互动或拖动" : name + " · Interact or drag";

  useEffect(
    () => () => {
      const current = grab.current;
      if (current?.timer) clearTimeout(current.timer);
      if (current?.target) delete current.target.element.dataset.landing;
      if (current?.moved || flight.current) lift(undefined);
      flight.current?.stop?.();
      flight.current = null;
    },
    [lift],
  );

  useEffect(() => {
    if (!origin) return;
    const cancel = () => {
      const current = grab.current;
      if (current?.target) delete current.target.element.dataset.landing;
      if (current?.timer) clearTimeout(current.timer);
      grab.current = null;
      flight.current?.stop?.();
      flight.current = null;
      setOrigin(undefined);
      lift(undefined);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") cancel();
    };
    window.addEventListener("resize", cancel);
    document.addEventListener("visibilitychange", cancel);
    document.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("resize", cancel);
      document.removeEventListener("visibilitychange", cancel);
      document.removeEventListener("keydown", escape);
    };
  }, [origin, lift]);

  function start(e: PointerEvent<HTMLElement>) {
    e.stopPropagation();
    if (
      e.pointerType === "touch" &&
      !e.isPrimary &&
      grab.current &&
      !grab.current.moved
    ) {
      openMenu(e.clientX, e.clientY);
      return;
    }
    const caught = !!flight.current && e.currentTarget === ghost.current;
    if (!e.isPrimary || e.button !== 0 || (dragging && !caught)) return;
    if (caught) {
      flight.current?.stop?.();
      flight.current = null;
    }

    const box = e.currentTarget.getBoundingClientRect();
    const { clientX: x, clientY: y } = e;
    e.currentTarget.setPointerCapture(e.pointerId);
    suppressClick.current = false;
    grab.current = {
      pointer: e.pointerId,
      x,
      y,
      offset: { x: box.x + box.width / 2 - x, y: box.y + box.height / 2 - y },
      moved: caught,
      trail: [{ x, y, time: e.timeStamp }],
      timer:
        e.pointerType === "touch" && !caught
          ? setTimeout(() => openMenu(x, y), 480)
          : undefined,
    };
  }

  function move(e: PointerEvent<HTMLElement>) {
    const current = grab.current;
    if (!current || current.pointer !== e.pointerId) {
      if (
        !flight.current &&
        name === "Gemini" &&
        !reduced &&
        !asleep &&
        e.pointerType === "mouse"
      ) {
        const box = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty(
          "--tilt",
          ((e.clientX - box.left) / box.width - 0.5) * 12 + "deg",
        );
        setWatch(true);
      }
      return;
    }
    e.stopPropagation();
    const x = e.clientX + current.offset.x;
    const y = e.clientY + current.offset.y;
    if (!current.moved) {
      if (Math.hypot(e.clientX - current.x, e.clientY - current.y) < 5) return;
      clearTimeout(current.timer);
      current.moved = true;
      if (!reduced) void import("./flight").catch(() => {});
      suppressClick.current = true;
      lift(name);
      setOrigin({ x, y });
      setWatch(false);
    }
    current.trail.push({ x: e.clientX, y: e.clientY, time: e.timeStamp });
    while (current.trail.length > 2 && current.trail[1].time < e.timeStamp - 72)
      current.trail.shift();
    if (ghost.current) ghost.current.style.transform = translate(x, y);
    const target = nearest(x, y, span);
    if (current.target?.element !== target?.element && current.target)
      delete current.target.element.dataset.landing;
    if (target) {
      target.element.dataset.landing = "true";
      target.element.style.setProperty("--landing", target.x * 100 + "%");
    }
    current.target = target;
  }

  function place({ x, y }: Point, tossed = false) {
    flight.current = null;
    setOrigin(undefined);
    lift(undefined);
    const target = nearest(x, y, span, tossed);
    if (target) interact(name, { seat: target.seat, x: target.x });
    else {
      const point = clampToView(x, y, span);
      // Only automatic landings yield to links and reading surfaces. A deliberate
      // drop still belongs to the visitor, including in narrow gutters.
      if (tossed) {
        const blocked = (cx: number) =>
          [-0.32, 0, 0.32].some((dx) =>
            [-0.32, 0, 0.32].some((dy) =>
              document
                .elementFromPoint(cx + span * dx, point.y + span * dy)
                ?.closest(
                  "a,button,input,textarea,[role=button],.doc-prose,h1,h2,h3,p,figure,video",
                ),
            ),
          );
        if (blocked(point.x)) {
          const edge = span / 2 + 2;
          const clear = [edge, innerWidth - edge]
            .sort((a, b) => Math.abs(a - x) - Math.abs(b - x))
            .find((cx) => !blocked(cx));
          if (clear === undefined) return;
          point.x = clear;
        }
      }
      interact(name, {
        seat: "free",
        x: point.x / innerWidth,
        y: point.y / innerHeight,
      });
    }
  }

  function end(e: PointerEvent<HTMLElement>) {
    const current = grab.current;
    if (!current || current.pointer !== e.pointerId) return;
    e.stopPropagation();
    clearTimeout(current.timer);
    grab.current = null;
    if (!current.moved) return;
    if (current.target) delete current.target.element.dataset.landing;
    if (e.type !== "pointerup") {
      setOrigin(undefined);
      lift(undefined);
      return;
    }
    const x = e.clientX + current.offset.x;
    const y = e.clientY + current.offset.y;
    const first =
      current.trail.find((p) => e.timeStamp - p.time <= 100) ??
      current.trail[current.trail.length - 1];
    const last = current.trail[current.trail.length - 1];
    const prior = current.trail[current.trail.length - 2];
    const sample =
      first === last && prior && last.time - prior.time < 150 ? prior : first;
    const seconds = Math.max(0.03, (e.timeStamp - sample.time) / 1000);
    const vx = (e.clientX - sample.x) / seconds,
      vy = (e.clientY - sample.y) / seconds;
    const speed = Math.hypot(vx, vy);
    const flick =
      speed > 520 &&
      e.timeStamp - last.time < 85 &&
      Math.hypot(e.clientX - current.x, e.clientY - current.y) >= 18;
    if (!flick || reduced) return place({ x, y });
    const pending: { stop?: () => void } = {};
    flight.current = pending;
    const view = viewport();
    const start = clampToView(x, y, span, view);
    const factor = Math.min(
      0.92,
      Math.min(2300, view.width * 2.4 + 650) / speed,
    );
    void import("./flight")
      .then(({ throwCompanion }) => {
        if (!ghost.current || flight.current !== pending) return;
        pending.stop = throwCompanion(
          ghost.current,
          name,
          start,
          { x: vx * factor, y: vy * factor },
          span,
          view.header,
          (p) => place(p, true),
        );
      })
      .catch(() => {
        if (flight.current === pending) place(start);
      });
  }
  function translate(x: number, y: number) {
    return "translate3d(" + (x - span / 2) + "px," + (y - span / 2) + "px,0)";
  }
  return (
    <>
      <button
        type="button"
        aria-label={label}
        aria-expanded={!!menu}
        title={label}
        tabIndex={duplicate ? -1 : 0}
        className="companion"
        data-name={name}
        data-pose={pose}
        data-rest={reduced || undefined}
        data-hidden={dragging === name || undefined}
        data-react={
          active
            ? friends
              ? "friends"
              : reaction.landed
                ? "land"
                : "tap"
            : undefined
        }
        data-standing={standing || undefined}
        style={{ left: center, width: span, top }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!grab.current?.moved) openMenu(e.clientX, e.clientY);
        }}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={end}
        onPointerLeave={(e) => {
          setWatch(false);
          e.currentTarget.style.removeProperty("--tilt");
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (e.detail && suppressClick.current) {
            suppressClick.current = false;
            return;
          }
          interact(name);
        }}
        onKeyDown={(e) => {
          if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
            e.preventDefault();
            const rect = e.currentTarget.getBoundingClientRect();
            openMenu(rect.left, rect.bottom);
            return;
          }
          if (
            seat === "free" &&
            top !== undefined &&
            e.key.startsWith("Arrow")
          ) {
            e.preventDefault();
            const pt = clampToView(
              center +
                (e.key === "ArrowLeft" ? -12 : e.key === "ArrowRight" ? 12 : 0),
              top +
                (e.key === "ArrowUp" ? -12 : e.key === "ArrowDown" ? 12 : 0),
              span,
            );
            interact(name, {
              seat: "free",
              x: pt.x / innerWidth,
              y: pt.y / innerHeight,
            });
            return;
          }
          if (
            seat === "free" ||
            (e.key !== "ArrowLeft" && e.key !== "ArrowRight")
          )
            return;
          e.preventDefault();
          const x =
            (center + ((e.key === "ArrowRight" ? 1 : -1) * width) / 10) / width;
          interact(name, { seat, x: Math.min(1, Math.max(0, x)) });
        }}
      >
        <span className="companion-body">
          <span className="companion-motion">
            <Sprite name={name} pose={pose} standing={standing} />
          </span>
        </span>
        {friends ? (
          <Heart className="companion-emote love" fill="currentColor" />
        ) : sleepy ? (
          <MoonStar className="companion-emote night" />
        ) : active && !reaction.landed ? (
          <Sparkles className="companion-emote" />
        ) : null}
      </button>
      {menu && <CompanionMenu name={name} point={menu} close={closeMenu} />}
      {origin &&
        createPortal(
          <div
            ref={ghost}
            className="companion-held"
            aria-hidden="true"
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
            onLostPointerCapture={end}
            onClick={(e) => e.stopPropagation()}
            data-name={name}
            data-rest={reduced || undefined}
            style={{ width: span, transform: translate(origin.x, origin.y) }}
          >
            <Sprite name={name} pose={2} />
          </div>,
          document.body,
        )}
    </>
  );
}
