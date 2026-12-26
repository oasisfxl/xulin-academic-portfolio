"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import {
  ArrowLeft,
  Camera,
  Check,
  History,
  ListTree,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { useLanguage } from "../LanguageProvider";
import { type Draft } from "./draft";
import { historyFor, version, clearHistory, type Version } from "./history";
import type { Section, EditorMode } from "./writing";

export type Panel = "outline" | "history";

type InspectorProps = {
  panel: Panel;
  switchTo: (panel: Panel | null) => void;
  scroll: RefObject<HTMLDivElement | null>;
  sections: Section[];
  mode: EditorMode;
  draft: Draft;
  base?: Draft;
  owner: string;
  take: () => Promise<boolean>;
  restore: (item: Version) => Promise<void>;
  refresh: number;
  ready: boolean;
  busy: boolean;
};

function headings(el: HTMLElement) {
  return el.querySelectorAll<HTMLElement>(
    ".doc-prose > :is(h1,h2,h3,h4,h5,h6)",
  );
}

export function Inspector({
  panel,
  switchTo,
  scroll,
  sections,
  mode,
  draft,
  base,
  owner,
  take,
  restore,
  refresh,
  ready,
  busy,
}: InspectorProps) {
  const zh = useLanguage().language === "zh";
  const l = (a: string, b: string) => (zh ? a : b);
  const [active, setActive] = useState(-1);
  const [past, setPast] = useState<Version[]>([]);
  const [selected, select] = useState<Version>();
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);
  const list = useRef<HTMLElement>(null);
  const reasons = {
    auto: l("自动快照", "Autosave"),
    manual: l("手动快照", "Manual"),
    saved: l("提交前", "Before save"),
    restore: l("恢复前", "Before restore"),
    base: l("仓库版本", "Repository"),
  };
  useEffect(() => {
    if (panel !== "history") return;
    let stale = false;
    historyFor(owner, draft.id)
      .then((data) => {
        if (!stale) {
          setPast(data);
          setError(false);
        }
      })
      .catch(() => {
        if (!stale) setError(true);
      });
    return () => {
      stale = true;
    };
  }, [panel, draft.id, refresh, owner]);

  useEffect(() => {
    const el = scroll.current;
    if (panel !== "outline" || !el) return;
    const source = el.querySelector(
      "textarea.source-area",
    ) as HTMLTextAreaElement | null;
    const sync = () => {
      if (source) {
        const offset = source.selectionStart;
        setActive(sections.filter((s) => s.offset <= offset).length - 1);
      } else {
        const y =
          el.getBoundingClientRect().top +
          (el.querySelector(".mdxeditor-toolbar")?.clientHeight || 0) +
          50;
        let index = -1;
        const nodes = headings(el);
        for (let i = 0; i < nodes.length; i++) {
          if (nodes[i].getBoundingClientRect().top > y) break;
          index = i;
        }
        setActive(index);
      }
    };
    const frame = requestAnimationFrame(sync);
    el.addEventListener("scroll", sync, { passive: true });
    source?.addEventListener("selectionchange", sync);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", sync);
      source?.removeEventListener("selectionchange", sync);
    };
  }, [panel, scroll, sections, mode, ready]);

  useEffect(() => {
    const el = list.current;
    const item = el?.querySelector<HTMLElement>("[aria-current=true]");
    if (!el || !item) return;
    if (
      item.offsetTop < el.scrollTop ||
      item.offsetTop + item.offsetHeight > el.scrollTop + el.clientHeight
    )
      el.scrollTop = item.offsetTop - el.clientHeight / 2;
  }, [active]);

  function jump(index: number) {
    const el = scroll.current;
    if (!el) return;
    if (matchMedia("(max-width:1100px)").matches) switchTo(null);
    const source = el.querySelector<HTMLTextAreaElement>(
      "textarea.source-area",
    );
    const smooth = matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth";
    if (index === -1) {
      el.scrollTo({ top: 0, behavior: smooth });
      if (source) {
        source.setSelectionRange(0, 0);
        source.scrollTop = 0;
      }
    } else if (source) {
      const offset = sections[index].offset;
      source.focus({ preventScroll: true });
      source.setSelectionRange(offset, offset);
      // Mirror line wrapping instead of assuming every source line is one row.
      const mirror = source.cloneNode(false) as HTMLTextAreaElement;
      mirror.value = source.value.slice(0, offset) + "|";
      mirror.tabIndex = -1;
      Object.assign(mirror.style, {
        position: "absolute",
        visibility: "hidden",
        top: "0",
        width: source.offsetWidth + "px",
        height: "0",
        minHeight: "0",
      });
      source.after(mirror);
      const y =
        mirror.scrollHeight - parseFloat(getComputedStyle(source).lineHeight);
      mirror.remove();
      source.scrollTop = y;
      el.scrollTo({
        top:
          source.getBoundingClientRect().top -
          el.getBoundingClientRect().top +
          el.scrollTop +
          y -
          source.scrollTop -
          36,
        behavior: smooth,
      });
    } else {
      const target = headings(el)[index];
      if (!target) return;
      const offset = el.querySelector(".mdxeditor-toolbar")?.clientHeight || 0;
      el.scrollTo({
        top:
          target.getBoundingClientRect().top -
          el.getBoundingClientRect().top +
          el.scrollTop -
          offset -
          24,
        behavior: smooth,
      });
      target.animate(
        [
          { backgroundColor: "var(--tint)" },
          { backgroundColor: "transparent" },
        ],
        { duration: smooth === "instant" ? 0 : 950 },
      );
    }
    setActive(index);
  }
  const records = base ? [version(base, "base"), ...past] : past;
  const level = sections.reduce((d, h) => Math.min(d, h.depth), 6);
  return (
    <>
      <button
        className="inspector-scrim"
        type="button"
        aria-label={l("收起侧栏", "Dismiss panel")}
        onClick={() => switchTo(null)}
      />
      <aside className="inspector" aria-label={l("文档工具", "Document tools")}>
        <header>
          <div className="segments">
            <button
              aria-pressed={panel === "outline"}
              onClick={() => switchTo("outline")}
            >
              <ListTree size={15} />
              {l("大纲", "Outline")}
            </button>
            <button
              aria-pressed={panel === "history"}
              onClick={() => switchTo("history")}
            >
              <History size={15} />
              {l("历史", "History")}
            </button>
          </div>
          <button
            className="tool"
            title={l("关闭侧栏", "Close panel")}
            onClick={() => switchTo(null)}
          >
            <X size={17} />
          </button>
        </header>
        {panel === "outline" ? (
          <nav ref={list} className="outline-tree">
            <button aria-current={active === -1} onClick={() => jump(-1)}>
              {draft.meta.title || l("无标题", "Untitled")}
            </button>
            {sections.map((s, i) => (
              <button
                key={s.offset}
                aria-current={i === active}
                style={{ paddingLeft: 12 + (s.depth - level) * 13 }}
                onClick={() => jump(i)}
              >
                <span>{String(i + 1).padStart(2, "0")}</span>
                {s.title || l("无标题", "Untitled")}
              </button>
            ))}
            {!sections.length && <p>{l("暂无章节", "No headings")}</p>}
          </nav>
        ) : selected ? (
          <div className="version-detail">
            <button className="inline-action" onClick={() => select(undefined)}>
              <ArrowLeft size={15} />
              {reasons[selected.reason]}
            </button>
            <strong>{selected.title || l("无标题", "Untitled")}</strong>
            <pre>{selected.body}</pre>
            <button
              disabled={saving || busy}
              className="inline-action"
              onClick={async () => {
                setSaving(true);
                try {
                  await restore(selected);
                  select(undefined);
                } finally {
                  setSaving(false);
                }
              }}
            >
              <RotateCcw size={15} />
              {l("恢复标题和正文", "Restore title and text")}
            </button>
          </div>
        ) : (
          <div className="version-list">
            <button
              className="inline-action"
              disabled={saving || busy || (!draft.meta.title && !draft.body)}
              onClick={async () => {
                setSaving(true);
                setError(!(await take()));
                setSaving(false);
              }}
            >
              <Camera size={16} />
              {l("保存本机快照", "Save local snapshot")}
            </button>
            {error && (
              <p role="alert">{l("无法访问本机历史", "History unavailable")}</p>
            )}
            {!records.length && <p>{l("暂无历史版本", "No versions yet")}</p>}
            {records.map((item) => (
              <button
                key={item.reason === "base" ? "base" : item.reason + item.time}
                className="version-row"
                onClick={() => select(item)}
              >
                <small>
                  {reasons[item.reason]}{" "}
                  {item.reason !== "base" &&
                    new Date(item.time).toLocaleString(zh ? "zh-CN" : "en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                </small>
                <strong>{item.title || l("无标题", "Untitled")}</strong>
                <span>{item.body.slice(0, 165)}</span>
                {item.body === draft.body &&
                  item.title === draft.meta.title && (
                    <small>
                      <Check size={13} />
                      {l("与当前一致", "Current text")}
                    </small>
                  )}
              </button>
            ))}
            {!!past.length && (
              <button
                className="inline-action clear-versions"
                disabled={saving || busy}
                onClick={async () => {
                  if (
                    !confirm(
                      l(
                        "清除此文档在本机的全部历史快照？当前正文不变。",
                        "Clear local snapshots for this document? Current text is unchanged.",
                      ),
                    )
                  )
                    return;
                  try {
                    await clearHistory(owner, draft.id);
                    setPast([]);
                  } catch {
                    setError(true);
                  }
                }}
              >
                <Trash2 size={14} />
                {l("清空本机历史", "Clear local history")}
              </button>
            )}
          </div>
        )}
      </aside>
    </>
  );
}
