"use client";

import { useCompanions } from "./companions/Companions";
import { Perch } from "./companions/Perch";
import { seats } from "./companions/positions";
import { ComingSoonModal } from "@/components/ComingSoonModal";
import { useLanguage } from "@/components/LanguageProvider";
import { ProjectCover } from "@/components/ProjectCover";
import type { Project } from "@/data/projects";
import { projectHref } from "@/lib/project-routing";
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useReducedMotion,
} from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Pause,
  Play,
  X,
} from "lucide-react";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { PointerEvent } from "react";
import { createPortal } from "react-dom";

const ease = [0.22, 1, 0.36, 1] as const;

export function AlbumShowcase({ projects }: { projects: Project[] }) {
  const { language } = useLanguage();
  const reduced = useReducedMotion();
  const { dragging } = useCompanions();
  const groupId = useId();
  const rail = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const step = useRef(1);
  const drag = useRef({
    x: 0,
    lastX: 0,
    time: 0,
    velocity: 0,
    scroll: 0,
    active: false,
    moved: false,
  });
  const [active, setActive] = useState(0);
  const [seatOffset, setSeatOffset] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [inView, setInView] = useState(false);
  const [selection, setSelection] = useState<{
    index: number;
    origin: number;
  } | null>(null);
  const [direction, setDirection] = useState(1);
  const [locked, setLocked] = useState(false);
  const mounted = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
  const count = projects.length;
  const selectedProject = selection ? projects[selection.index] : undefined;
  const isPreviewOpen = Boolean(selection);
  const move = useCallback(
    (delta: number) => {
      const element = rail.current;
      if (!element) return;
      const next = Math.round(element.scrollLeft / step.current) + delta;
      element.scrollTo({
        left: next * step.current,
        behavior: reduced ? "instant" : "smooth",
      });
    },
    [reduced],
  );

  useEffect(() => {
    const element = rail.current;
    if (!element || !count) return;
    let settleTimer: ReturnType<typeof setTimeout>;
    const size = () => {
      const cover = element.querySelector<HTMLElement>(".gallery-item");
      if (!cover) return;
      const previous = Math.round(element.scrollLeft / step.current) % count;
      step.current =
        cover.getBoundingClientRect().width +
        parseFloat(getComputedStyle(element).columnGap);
      element.scrollTo({
        left: (count + previous) * step.current,
        behavior: "instant",
      });
    };
    const settle = () => {
      if (drag.current.active) return;
      const index = Math.round(element.scrollLeft / step.current);
      const normalized = ((index % count) + count) % count;
      setActive(normalized);
      // Three identical strips let the browser retain native touch inertia at the loop boundary.
      if (index < count || index >= count * 2) {
        // Rebase the four-seat cycle too, even when the content count is odd.
        const jump = index - count - normalized;
        setSeatOffset((offset) => (offset + jump) % seats.length);
        element.scrollTo({
          left: (count + normalized) * step.current,
          behavior: "instant",
        });
      }
    };
    const onScroll = () => {
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settle, 180);
    };
    size();
    const resize = new ResizeObserver(size);
    resize.observe(element);
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.2 },
    );
    observer.observe(element);
    element.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(settleTimer);
      resize.disconnect();
      observer.disconnect();
      element.removeEventListener("scroll", onScroll);
    };
  }, [count]);

  useEffect(() => {
    if (
      count < 2 ||
      reduced ||
      dragging ||
      paused ||
      hovered ||
      focused ||
      selection ||
      !inView
    )
      return;
    const timer = setInterval(() => {
      if (
        !document.hidden &&
        !document.querySelector(".companion-menu,dialog[open]")
      )
        move(1);
    }, 5200);
    return () => clearInterval(timer);
  }, [
    count,
    reduced,
    dragging,
    paused,
    hovered,
    focused,
    selection,
    inView,
    move,
  ]);

  const close = useCallback(() => setSelection(null), []);
  const selectNext = useCallback(
    (delta: number) => {
      setDirection(delta);
      setSelection((current) =>
        current
          ? { ...current, index: (current.index + delta + count) % count }
          : current,
      );
    },
    [count],
  );

  useEffect(() => {
    if (!isPreviewOpen) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const content = document.querySelector<HTMLElement>("[data-site-content]");
    if (content) content.inert = true;
    const frame = requestAnimationFrame(() => dialog.current?.focus());
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = overflow;
      if (content) content.inert = false;
      returnFocus.current?.focus({ preventScroll: true });
    };
  }, [isPreviewOpen]);

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    drag.current = {
      x: event.clientX,
      lastX: event.clientX,
      time: performance.now(),
      velocity: 0,
      scroll: event.currentTarget.scrollLeft,
      active: true,
      moved: false,
    };
  }
  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current.active) return;
    const now = performance.now();
    const velocity =
      (event.clientX - drag.current.lastX) /
      Math.max(1, now - drag.current.time);
    drag.current.velocity = drag.current.velocity * 0.35 + velocity * 0.65;
    drag.current.lastX = event.clientX;
    drag.current.time = now;
    const delta = event.clientX - drag.current.x;
    if (Math.abs(delta) > 6 && !drag.current.moved) {
      drag.current.moved = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.dataset.dragging = "true";
    }
    if (drag.current.moved)
      event.currentTarget.scrollLeft = drag.current.scroll - delta;
  }
  function pointerEnd(event: PointerEvent<HTMLDivElement>) {
    drag.current.active = false;
    delete event.currentTarget.dataset.dragging;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    if (drag.current.moved) {
      const velocity =
        drag.current.velocity *
        Math.exp(-(performance.now() - drag.current.time) / 90);
      const momentum = reduced
        ? 0
        : Math.max(
            -step.current * 2,
            Math.min(step.current * 2, -velocity * 180),
          );
      event.currentTarget.scrollTo({
        left:
          Math.round(
            (event.currentTarget.scrollLeft + momentum) / step.current,
          ) * step.current,
        behavior: reduced ? "instant" : "smooth",
      });
    }
  }

  if (!count) return null;
  return (
    <LayoutGroup id={groupId}>
      <section
        className="research-gallery"
        aria-label={language === "zh" ? "精选研究" : "Featured research"}
      >
        <div className="page-shell gallery-heading">
          <span className="section-label" role="heading" aria-level={2}>
            {language === "zh" ? "精选研究" : "Selected research"}
          </span>
          <div className="gallery-toolbar">
            <div
              className="gallery-pagination"
              aria-label={language === "zh" ? "当前封面" : "Current cover"}
            >
              <span>{String(active + 1).padStart(2, "0")}</span>
              <span className="pagination-rule" />
              <span>{String(count).padStart(2, "0")}</span>
            </div>
            <div className="gallery-controls">
              {!reduced && (
                <button
                  type="button"
                  className="icon-button"
                  aria-label={
                    paused
                      ? "Play automatic browsing"
                      : "Pause automatic browsing"
                  }
                  title={paused ? "Play" : "Pause"}
                  onClick={() => setPaused(!paused)}
                >
                  {paused ? <Play size={14} /> : <Pause size={14} />}
                </button>
              )}
              <button
                type="button"
                className="icon-button"
                aria-label="Previous project cover"
                title="Previous"
                onClick={() => move(-1)}
              >
                <ArrowLeft size={18} />
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label="Next project cover"
                title="Next"
                onClick={() => move(1)}
              >
                <ArrowRight size={18} />
              </button>
            </div>
          </div>
        </div>
        <motion.div
          layoutScroll
          className="gallery-viewport page-shell"
          ref={rail}
          onPointerDown={pointerDown}
          onPointerMove={pointerMove}
          onPointerUp={pointerEnd}
          onPointerCancel={pointerEnd}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => {
            setHovered(false);
            drag.current.active = false;
          }}
          onFocusCapture={(event) =>
            setFocused(event.target.matches(":focus-visible"))
          }
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node))
              setFocused(false);
          }}
        >
          {[0, 1, 2].flatMap((copy) =>
            projects.map((project, index) => {
              const origin = copy * count + index;
              const seat = (origin - count + seatOffset) % seats.length;
              return (
                <div
                  className="gallery-item"
                  key={`${copy}-${project.slug}`}
                  aria-hidden={copy !== 1 ? true : undefined}
                >
                  <Perch seat={seats.at(seat)!} duplicate={copy !== 1} />
                  <button
                    className="gallery-cover-button"
                    tabIndex={copy !== 1 ? -1 : 0}
                    type="button"
                    aria-label={`${language === "zh" ? "预览" : "Preview"} ${project.title}`}
                    onClick={(event) => {
                      if (drag.current.moved) {
                        drag.current.moved = false;
                        return;
                      }
                      returnFocus.current = event.currentTarget;
                      setSelection({ index, origin });
                    }}
                  >
                    <motion.div
                      layoutId={`cover-${origin}`}
                      className="gallery-cover-shared"
                      style={{
                        visibility:
                          selection?.origin === origin ? "hidden" : "visible",
                      }}
                      transition={{ duration: reduced ? 0 : 0.6, ease }}
                    >
                      <ProjectCover project={project} index={index} />
                    </motion.div>
                    <span className="gallery-open">
                      <ArrowUpRight size={20} />
                    </span>
                  </button>
                  <div className="gallery-caption">
                    <span>{project.subtitle || project.title}</span>
                    <span>{project.year}</span>
                  </div>
                </div>
              );
            }),
          )}
        </motion.div>
      </section>
      {mounted &&
        createPortal(
          <AnimatePresence
            onExitComplete={() =>
              returnFocus.current?.focus({ preventScroll: true })
            }
          >
            {selection && selectedProject && (
              <motion.div
                className="gallery-preview"
                role="dialog"
                aria-modal="true"
                aria-labelledby="preview-title"
                tabIndex={-1}
                ref={dialog}
                initial="closed"
                animate="open"
                exit="closed"
                onClick={(event) => {
                  if (
                    !(event.target as Element).closest(
                      "button, a, [data-preview-content]",
                    )
                  )
                    close();
                }}
                onKeyDown={(event) => {
                  if (locked) return;
                  if (event.key === "Escape") {
                    event.preventDefault();
                    close();
                  }
                  if (event.key === "ArrowLeft") selectNext(-1);
                  if (event.key === "ArrowRight") selectNext(1);
                  if (event.key === "Tab") {
                    const items =
                      dialog.current?.querySelectorAll<HTMLElement>(
                        "button, a[href]",
                      );
                    if (!items?.length) return;
                    if (
                      event.shiftKey &&
                      (document.activeElement === items[0] ||
                        document.activeElement === dialog.current)
                    ) {
                      event.preventDefault();
                      items[items.length - 1].focus();
                    } else if (
                      !event.shiftKey &&
                      document.activeElement === items[items.length - 1]
                    ) {
                      event.preventDefault();
                      items[0].focus();
                    }
                  }
                }}
              >
                <motion.div
                  className="preview-backdrop"
                  variants={{ closed: { opacity: 0 }, open: { opacity: 1 } }}
                  transition={{ duration: reduced ? 0 : 0.32 }}
                />
                <button
                  className="icon-button preview-close"
                  type="button"
                  aria-label="Close preview"
                  title="Close"
                  onClick={close}
                >
                  <X size={23} />
                </button>
                <div className="preview-layout">
                  <motion.div
                    layoutId={
                      selection.index === selection.origin % count
                        ? `cover-${selection.origin}`
                        : undefined
                    }
                    className="preview-artwork"
                    variants={{ closed: { opacity: 0 }, open: { opacity: 1 } }}
                    transition={{ duration: reduced ? 0 : 0.6, ease }}
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.div
                        key={selectedProject.slug}
                        initial={{ opacity: 0, x: direction * 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -direction * 20 }}
                        transition={{ duration: reduced ? 0 : 0.18, ease }}
                      >
                        {selectedProject.visibility === "public" ? (
                          <Link
                            className="preview-cover-link"
                            href={projectHref(selectedProject)}
                            aria-label={`${language === "zh" ? "打开" : "Open"} ${selectedProject.title}`}
                          >
                            <ProjectCover
                              project={selectedProject}
                              index={selection.index}
                            />
                          </Link>
                        ) : (
                          <button
                            className="preview-cover-link"
                            type="button"
                            onClick={() => setLocked(true)}
                            aria-label="Coming soon"
                          >
                            <ProjectCover
                              project={selectedProject}
                              index={selection.index}
                            />
                          </button>
                        )}
                      </motion.div>
                    </AnimatePresence>
                  </motion.div>
                  <motion.div
                    data-preview-content
                    className="preview-copy"
                    variants={{
                      closed: { opacity: 0, y: 10 },
                      open: { opacity: 1, y: 0 },
                    }}
                    transition={{ duration: reduced ? 0 : 0.35, delay: 0.14 }}
                  >
                    <p className="section-label">
                      {selectedProject.type} · {selectedProject.year}
                    </p>
                    <h2 id="preview-title">{selectedProject.title}</h2>
                    <p className="preview-description">
                      {selectedProject.description}
                    </p>
                    {selectedProject.visibility === "public" ? (
                      <Link
                        className="text-link"
                        href={projectHref(selectedProject)}
                      >
                        {language === "zh" ? "阅读项目" : "Read project"}
                        <ArrowUpRight size={18} />
                      </Link>
                    ) : (
                      <button
                        className="text-link"
                        type="button"
                        onClick={() => setLocked(true)}
                      >
                        Coming soon
                        <ArrowUpRight size={18} />
                      </button>
                    )}
                  </motion.div>
                </div>
                <motion.div
                  className="preview-controls"
                  variants={{ closed: { opacity: 0 }, open: { opacity: 1 } }}
                >
                  <button
                    className="icon-button"
                    type="button"
                    aria-label="Previous preview"
                    onClick={() => selectNext(-1)}
                  >
                    <ArrowLeft size={20} />
                  </button>
                  <span className="tabular-nums">
                    {String(selection.index + 1).padStart(2, "0")} /{" "}
                    {String(count).padStart(2, "0")}
                  </span>
                  <button
                    className="icon-button"
                    type="button"
                    aria-label="Next preview"
                    onClick={() => selectNext(1)}
                  >
                    <ArrowRight size={20} />
                  </button>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
      <ComingSoonModal
        open={locked}
        projectTitle={selectedProject?.title}
        onClose={() => {
          setLocked(false);
          dialog.current?.focus();
        }}
      />
    </LayoutGroup>
  );
}
