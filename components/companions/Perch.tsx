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
  timer?: ReturnType<typeof setTimeout>;
  target?: Target;
};

// Only land on whitespace owned by a shelf, never on a link, text or a clipped copy.
function nearest(x: number, y: number, span: number): Target | undefined {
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
    if (x < left || x > right) continue;
    const center = Math.max(left + span / 2, Math.min(x, right - span / 2));
    const d = Math.min(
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
      if (current?.moved) lift(undefined);
    },
    [lift],
  );

  function start(e: PointerEvent<HTMLButtonElement>) {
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
    if (!e.isPrimary || e.button !== 0 || dragging) return;
    const box = e.currentTarget.getBoundingClientRect();
    const { clientX: x, clientY: y } = e;
    e.currentTarget.setPointerCapture(e.pointerId);
    suppressClick.current = false;
    grab.current = {
      pointer: e.pointerId,
      x,
      y,
      offset: { x: box.x + box.width / 2 - x, y: box.y + box.height / 2 - y },
      moved: false,
      timer:
        e.pointerType === "touch"
          ? setTimeout(() => openMenu(x, y), 480)
          : undefined,
    };
  }

  function move(e: PointerEvent<HTMLButtonElement>) {
    const current = grab.current;
    if (!current || current.pointer !== e.pointerId) {
      if (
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
      suppressClick.current = true;
      lift(name);
      setOrigin({ x, y });
      setWatch(false);
    }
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

  function end(e: PointerEvent<HTMLButtonElement>) {
    const current = grab.current;
    if (!current || current.pointer !== e.pointerId) return;
    e.stopPropagation();
    clearTimeout(current.timer);
    grab.current = null;
    if (!current.moved) return;
    if (current.target) delete current.target.element.dataset.landing;
    setOrigin(undefined);
    lift(undefined);
    if (e.type === "pointerup") {
      const x = e.clientX + current.offset.x;
      const y = e.clientY + current.offset.y;
      const target = nearest(x, y, span);
      if (target) interact(name, { seat: target.seat, x: target.x });
      else {
        const point = clampToView(x, y, span);
        interact(name, {
          seat: "free",
          x: point.x / innerWidth,
          y: point.y / innerHeight,
        });
      }
    }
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
