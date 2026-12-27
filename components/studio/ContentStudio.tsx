"use client";

import {
  useState,
  useRef,
  useEffect,
  useMemo,
  useDeferredValue,
  type ReactNode,
} from "react";
import { FluxDevices } from "./FluxDevices";
import dynamic from "next/dynamic";
import Link from "next/link";
import { upload } from "@vercel/blob/client";
import {
  BookOpen,
  FilePlus2,
  FolderPlus,
  FileText,
  PanelLeft,
  Settings2,
  FileUp,
  Download,
  Paperclip,
  X,
  LogOut,
  Search,
  Trash2,
  Clipboard,
  ClipboardPaste,
  SquarePen,
  Link2,
  ArrowLeft,
  Check,
  MonitorPlay,
  Maximize2,
  Minimize2,
  ListTree,
  History,
  Camera,
  CloudOff,
  HardDrive,
  FileCode2,
  NotebookPen,
  ScrollText,
  FlaskConical,
  Layers,
  BookMarked,
} from "lucide-react";
import type { MDXEditorMethods } from "@mdxeditor/editor";
import type { Project } from "@/data/projects";
import type { ContentMeta } from "@/lib/content";
import { previewDocument } from "@/app/studio/preview";
import { Perch } from "../companions/Perch";
import { Appearance } from "../Appearance";
import { useLanguage } from "../LanguageProvider";
import { coverGradients } from "@/lib/covers";
import {
  createDraft,
  fromDocument,
  download,
  importDraft,
  pastedDraft,
  today,
  excerpt,
  type Draft,
  type StudioDocument,
} from "./draft";
import { Inspector, type Panel } from "./Inspector";
import { snapshot, moveHistory, clearHistory, type Version } from "./history";
import { inspectDraft, startDocument, type EditorMode } from "./writing";
import { AgentDelivery } from "./AgentDelivery";
import { Review } from "./Review";
import { VideoEmbed } from "./VideoEmbed";
import { safeUrl } from "@/lib/publication.mjs";
import "./studio.css";
import "./workspace.css";

const RichEditor = dynamic(() => import("./RichEditor"), {
  ssr: false,
  loading: () => <div className="editor-load" role="status" />,
});
const remote = process.env.NODE_ENV === "production";
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const items = [
  "Note",
  "Paper",
  "Project",
  "Reproduction",
  "Experiment",
] as const;
const list = (s: string) =>
  s
    .split(/[,，]/)
    .map((v) => v.trim())
    .filter(Boolean);

export function ContentStudio({
  initialDocuments,
  projectOptions,
  adminLogin,
}: {
  initialDocuments: StudioDocument[];
  projectOptions: Project[];
  adminLogin: string;
}) {
  const { language, toggleLanguage } = useLanguage();
  const zh = language === "zh";
  const l = (cn: string, en: string) => (zh ? cn : en);
  const [docs, setDocs] = useState(() => initialDocuments.map(fromDocument));
  const [copies, setCopies] = useState<Record<string, Draft>>({});
  const [current, setCurrent] = useState<Draft | null>(null);
  const [mode, setMode] = useState<EditorMode>("rich");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [focus, setFocus] = useState(false);
  const [structured, setStructured] = useState(true);
  const [historyRefresh, setHistoryRefresh] = useState(0);
  const [snapshotNotice, setSnapshotNotice] = useState(0);
  useEffect(() => {
    if (!snapshotNotice) return;
    const timeout = setTimeout(() => setSnapshotNotice(0), 2200);
    return () => clearTimeout(timeout);
  }, [snapshotNotice]);
  const [editorKey, setEditorKey] = useState(0);
  const [stored, setStored] = useState<Draft | null>(null);
  const [agent, setAgent] = useState(false);
  const [review, setReview] = useState(false);
  const embed = useRef<HTMLDialogElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const deferredText = useDeferredValue(current?.body ?? "");
  const stats = useMemo(() => inspectDraft(deferredText), [deferredText]);
  const [view, setView] = useState<ReactNode>();
  const [message, notify] = useState("");
  const [busy, setBusy] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [library, setLibrary] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const persisted = useRef<Record<string, Draft> | null>(null);
  const lastChange = useRef<(() => void) | null>(null);
  const settings = useRef<HTMLDialogElement>(null);
  const add = useRef<HTMLDialogElement>(null);
  const paste = useRef<HTMLDialogElement>(null);
  const [pasteError, setPasteError] = useState(false);
  const rich = useRef<MDXEditorMethods>(null);
  const source = useRef<HTMLTextAreaElement>(null);
  const media = useRef<HTMLInputElement>(null);
  const imported = useRef<HTMLInputElement>(null);
  const key = "xf.drafts.2." + adminLogin;
  const labels = [
    l("笔记", "Note"),
    l("论文", "Paper"),
    l("项目", "Project"),
    l("复现", "Reproduction"),
    l("实验", "Experiment"),
  ];
  useEffect(() => {
    const restore = () => {
      try {
        const saved: Record<string, Draft> = JSON.parse(
          localStorage.getItem(key) || "{}",
        );
        const requested = new URLSearchParams(window.location.search).get(
          "doc",
        );
        const last = requested || localStorage.getItem(key + ".active") || "";
        if (requested && !saved[last] && !docs.some((d) => d.id === last)) {
          notify(
            zh
              ? "未找到这篇文档，请确认部署是否完成。"
              : "Document not found. Check deployment status.",
          );
        }
        if (!saved || typeof saved !== "object" || Array.isArray(saved))
          throw Error("Invalid drafts");
        persisted.current = saved;
        setCopies(saved);
        setCurrent(
          saved[last] || docs.find((d) => d.id === last) || createDraft(),
        );
      } catch {
        setStorageError(true);
        setCurrent(createDraft());
      }
    };
    const token = requestAnimationFrame(restore);
    return () => cancelAnimationFrame(token);
    // Read the library only on mount. A save updates docs without resetting focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    if (!current) return;
    const persist = () => {
      const previous = persisted.current;
      if (!previous) return;
      try {
        // Update only this tab's edits. Another tab may have saved a different note.
        if (copies !== previous) {
          const latest: Record<string, Draft> = JSON.parse(
            localStorage.getItem(key) || "{}",
          );
          for (const id of Object.keys(previous))
            if (!copies[id]) delete latest[id];
          for (const [id, copy] of Object.entries(copies)) {
            if (copy !== previous[id]) latest[id] = copy;
          }
          localStorage.setItem(key, JSON.stringify(latest));
          persisted.current = copies;
        }
        localStorage.setItem(key + ".active", current.id);
        setStored(current);
        setStorageError(false);
      } catch {
        setStorageError(true);
      }
    };
    lastChange.current = persist;
    const id = setTimeout(persist, 180);
    window.addEventListener("pagehide", persist);
    return () => {
      clearTimeout(id);
      window.removeEventListener("pagehide", persist);
    };
  }, [copies, current, key]);
  useEffect(() => () => lastChange.current?.(), []);
  useEffect(() => {
    if (mode !== "preview" || !current) return;
    let active = true;
    previewDocument(current.body)
      .then((r) => {
        if (active) setView(r.view || <p role="alert">{r.error}</p>);
      })
      .catch(() => {
        if (active)
          setView(
            <p role="alert">
              {zh
                ? "预览失败，请检查登录状态"
                : "Preview failed. Check sign-in."}
            </p>,
          );
      });
    return () => {
      active = false;
    };
  }, [current, mode, zh]);
  useEffect(() => {
    if (!focus || mode !== "rich") return;
    const surface = scroll.current;
    let last: Element | null = null;
    const highlight = () => {
      const range = document.getSelection();
      const area = surface?.querySelector(".rich-body");
      const anchor = range?.anchorNode;
      let block = anchor instanceof Element ? anchor : anchor?.parentElement;
      while (block && block.parentElement !== area) block = block.parentElement;
      if (!range?.isCollapsed || !area?.contains(document.activeElement))
        block = null;
      if (block === last) return;
      last?.removeAttribute("data-writing");
      block?.setAttribute("data-writing", "");
      last = block ?? null;
    };
    document.addEventListener("selectionchange", highlight);
    surface?.addEventListener("focusin", highlight);
    highlight();
    return () => {
      document.removeEventListener("selectionchange", highlight);
      surface?.removeEventListener("focusin", highlight);
      last?.removeAttribute("data-writing");
    };
  }, [focus, mode, editorKey]);

  const localDraft = current && copies[current.id];
  useEffect(() => {
    if (!localDraft) return;
    const timer = setTimeout(() => {
      snapshot(key, localDraft, "auto")
        .then(() => setHistoryRefresh((n) => n + 1))
        .catch(() =>
          notify(
            zh
              ? "无法保存历史快照，请导出备份"
              : "History unavailable. Export a backup.",
          ),
        );
    }, 12000);
    return () => clearTimeout(timer);
  }, [localDraft, key, zh]);

  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (e.isComposing || document.querySelector("dialog[open]")) return;
      if (e.key === "Escape") {
        if (focus) setFocus(false);
        else if (panel) setPanel(null);
        else if (library) setLibrary(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (
          current &&
          (current.body || current.meta.title) &&
          !busy &&
          !e.repeat
        ) {
          lastChange.current?.();
          snapshot(key, current, "manual")
            .then(() => {
              setHistoryRefresh((n) => n + 1);
              setSnapshotNotice(Date.now());
            })
            .catch(() =>
              notify(
                zh
                  ? "快照保存失败，请导出备份"
                  : "Unable to save snapshot. Export a backup.",
              ),
            );
        }
      }
    }
    window.addEventListener("keydown", shortcut, true);
    return () => window.removeEventListener("keydown", shortcut, true);
  }, [busy, current, key, library, panel, focus, zh]);

  if (!current) return <div role="status" className="editor-load" />;
  const draft = current;
  const m = draft.meta;
  const local = !!copies[draft.id];
  const all = [...Object.values(copies), ...docs.filter((d) => !copies[d.id])];
  const needle = query.trim().toLowerCase();
  const shown = all.filter(
    (d) =>
      (filter === "all" ||
        (filter === "local" ? copies[d.id] : d.kind === filter)) &&
      (!needle ||
        [
          d.meta.title,
          d.meta.summary,
          d.meta.slug,
          ...d.meta.tags,
          d.body,
        ].some((v) => v.toLowerCase().includes(needle))),
  );
  function open(d: Draft, keepHistory = true) {
    if (busy) return;
    if (!d.fixed) {
      setFilter("all");
      setQuery("");
    }
    if (keepHistory && local && d.id !== draft.id)
      void snapshot(key, draft, "auto").catch(() =>
        notify(l("历史快照未保存", "Snapshot unavailable")),
      );
    setSnapshotNotice(0);
    setCurrent(d);
    setEditorKey((n) => n + 1);
    if (matchMedia("(max-width:1100px)").matches) setPanel(null);
    setView(null);
    setMode("rich");
    notify("");
    setLibrary(false);
    add.current?.close();
  }
  function edit(change: Partial<Draft>) {
    setCurrent((prev) =>
      prev?.id === draft.id ? { ...prev, ...change } : prev,
    );
    setCopies((prev) => ({
      ...prev,
      [draft.id]: { ...(prev[draft.id] || draft), ...change },
    }));
    notify("");
  }
  function meta(change: Partial<ContentMeta>) {
    edit({ meta: { ...m, ...change } });
  }
  async function take(reason: Version["reason"] = "manual") {
    try {
      await snapshot(key, draft, reason);
      setHistoryRefresh((n) => n + 1);
      return true;
    } catch {
      notify(
        l("快照保存失败，请导出备份", "Snapshot failed. Export a backup."),
      );
      return false;
    }
  }
  async function restore(item: Version) {
    if (
      !confirm(
        l(
          "将快照的标题和正文恢复为本机草稿？发布设置保持不变。",
          "Restore this title and text as a local draft? Publication settings stay unchanged.",
        ),
      )
    )
      return;
    setBusy(true);
    try {
      if (!(await take("restore"))) return;
      edit({ body: item.body, meta: { ...m, title: item.title } });
      setMode("rich");
      setEditorKey((n) => n + 1);
      setView(null);
      setPanel(null);
      notify(l("已恢复至本机草稿，未发布", "Restored locally. Not published."));
    } finally {
      setBusy(false);
    }
  }
  function discard() {
    const saved = docs.find((d) => d.id === draft.id);
    if (
      !confirm(
        !saved && !draft.fixed
          ? l(
              "丢弃这篇未提交的草稿及其本机快照？此操作无法撤销。",
              "Discard this unpublished draft and its local snapshots? This cannot be undone.",
            )
          : l(
              "丢弃此设备上这篇文档的修改？",
              "Discard local changes to this document?",
            ),
      )
    )
      return;
    setCopies((prev) => {
      const next = { ...prev };
      delete next[draft.id];
      return next;
    });
    open(saved || createDraft(), false);
    if (!saved && !draft.fixed) {
      void clearHistory(key, draft.id).catch(() =>
        notify(l("未能清除本机快照", "Local snapshots could not be cleared")),
      );
    }
  }
  function openImport(d: Draft) {
    if (
      projectOptions.some((p) => p.slug === d.meta.slug) ||
      all.some((other) => other.meta.slug === d.meta.slug)
    )
      d.meta.slug = d.id.split("/")[1];
    open(d);
    setCopies((prev) => ({ ...prev, [d.id]: d }));
  }
  async function read(file: File) {
    try {
      openImport(importDraft(await file.text(), file.name));
    } catch {
      add.current?.close();
      notify(
        l("无法导入，请检查文件头格式。", "Check the file's YAML header."),
      );
    }
  }
  function checkForReview() {
    if (busy) return;
    if (m.visibility === "locked" && !m.summary.trim()) {
      notify(
        l("请在设置中填写可公开的摘要", "Enter a public summary in settings."),
      );
      return;
    }
    if (!m.title.trim() || !draft.body.trim()) {
      notify(l("请填写标题和正文", "Enter a title and body."));
      return;
    }
    if (
      !slugPattern.test(m.slug) ||
      (!draft.fixed &&
        (projectOptions.some((p) => p.slug === m.slug) ||
          [...docs, ...all].some(
            (other) => other.id !== draft.id && other.meta.slug === m.slug,
          )))
    ) {
      notify(
        l(
          "网址标识已存在或无效。请在设置中修改。",
          "Invalid or duplicate slug. Change it in settings.",
        ),
      );
      return;
    }
    if (![m.cover, ...Object.values(m.links || {})].every(safeUrl)) {
      notify(l("封面或链接格式不正确", "Check the cover and link URLs."));
      return;
    }
    setReview(true);
  }
  async function save() {
    if (busy) return;
    const updated = {
      ...m,
      title: m.title.trim(),
      summary: m.summary.trim() || excerpt(draft.body) || m.title.trim(),
      updated: draft.kind === "notes" ? today() : undefined,
    };
    setReview(false);
    setBusy(true);
    try {
      const res = await fetch("/api/studio/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...updated,
          kind: draft.kind,
          body: draft.body,
          revision: draft.revision,
          nested: draft.nested,
          codeLink: m.links?.code,
          paperLink: m.links?.paper,
          demoLink: m.links?.demo,
          noteLink: m.links?.note,
        }),
      });
      if (res.status === 409)
        throw Error(
          l(
            "仓库已更新或网址重复。请导出本机版本，刷新后合并。",
            "Conflict. Export your copy and reload to merge.",
          ),
        );
      if (res.status === 401)
        throw Error(l("请重新登录", "Please sign in again."));
      const result = await res.json();
      if (!res.ok) throw Error(result.error);
      const next = {
        ...draft,
        meta: updated,
        revision: result.revision,
        fixed: true,
        id: draft.kind + "/" + m.slug,
      };
      const previous = docs.find((d) => d.id === next.id);
      try {
        if (previous) await snapshot(key, previous, "saved");
        await moveHistory(key, draft.id, next.id);
        setHistoryRefresh((n) => n + 1);
      } catch {
        setPanel("history");
      }
      setDocs((prev) => [next, ...prev.filter((d) => d.id !== next.id)]);
      setCurrent(next);
      setCopies((prev) => {
        const out = { ...prev };
        delete out[draft.id];
        return out;
      });
      notify(
        remote
          ? l(
              "已提交至 GitHub，等待部署",
              "Committed to GitHub. Deployment pending.",
            )
          : l("已写入本地仓库", "Saved in local repository"),
      );
    } catch (e) {
      notify(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }
  function insert(snippet: string) {
    if (mode === "rich")
      rich.current?.focus(() => rich.current?.insertMarkdown(snippet), {
        defaultSelection: "rootEnd",
      });
    else {
      const el = source.current;
      const pos = el?.selectionStart ?? draft.body.length;
      edit({
        body:
          draft.body.slice(0, pos) +
          "\n\n" +
          snippet +
          "\n\n" +
          draft.body.slice(el?.selectionEnd ?? pos),
      });
    }
  }
  async function send(file: File) {
    if (!slugPattern.test(m.slug)) throw Error("Invalid slug");
    if (remote) {
      if (
        !confirm(
          l(
            "上传后，任何拥有文件网址的人都可查看该媒体，包括隐藏稿的附件。继续？",
            "Anyone with the URL can view uploaded media, even on hidden drafts. Continue?",
          ),
        )
      )
        throw Error("Cancelled");
      return (
        await upload("studio/" + m.slug + "/" + file.name, file, {
          access: "public",
          handleUploadUrl: "/api/studio/media",
        })
      ).url;
    }
    const form = new FormData();
    form.set("file", file);
    form.set("slug", m.slug);
    const res = await fetch("/api/studio/media", {
      method: "POST",
      body: form,
    });
    const json = await res.json();
    if (!res.ok) throw Error(json.error);
    return json.src as string;
  }
  async function attach(file: File, cover = false) {
    setBusy(true);
    notify(l("上传中…", "Uploading…"));
    try {
      const url = await send(file);
      notify("");
      if (cover) meta({ cover: url });
      else
        requestAnimationFrame(() =>
          insert(
            file.type.startsWith("video/")
              ? '<Video src="' + url + '" caption="" />'
              : '<Figure src="' + url + '" alt="" caption="" />',
          ),
        );
    } catch (e) {
      notify(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }
  const saveLabel =
    m.visibility === "public" ? l("发布", "Publish") : l("保存", "Save");
  const newLabel = l("新建", "New");
  const settingLabel = l("发布设置", "Document settings");
  const visibilityLabels = {
    public: l("公开", "Public"),
    hidden: l("隐藏", "Hidden"),
    locked: l("仅摘要", "Locked"),
  };
  return (
    <div
      className="writer"
      data-focus={focus}
      data-library={library}
      data-collapsed={collapsed}
      data-panel={panel || undefined}
    >
      <header className="writer-header">
        <button
          title={l("文档库", "Library")}
          aria-controls="studio-library"
          onClick={() => {
            if (matchMedia("(max-width:1100px)").matches) setPanel(null);
            if (matchMedia("(max-width:900px)").matches) setLibrary(!library);
            else setCollapsed(!collapsed);
          }}
        >
          <PanelLeft size={19} />
        </button>
        <Link
          href="/"
          className="studio-home"
          title={l("回到网站", "Back to site")}
        >
          <ArrowLeft size={15} /> Xulin Fu
        </Link>
        <strong>Studio</strong>
        <button
          className="new-action"
          disabled={busy}
          onClick={() => add.current?.showModal()}
        >
          <SquarePen size={16} />
          {newLabel}
        </button>
        <span className="flex-1" />
        <button
          className="tool focus-trigger"
          title={l("专注写作", "Focus mode")}
          aria-label={l("专注写作", "Focus mode")}
          onClick={() => {
            setFocus(true);
            setLibrary(false);
          }}
        >
          <Maximize2 size={17} />
        </button>
        <FluxDevices zh={zh}/>
        <Appearance admin />
        <button className="studio-language" onClick={toggleLanguage}>
          {zh ? "EN" : "中"}
        </button>
        <a title={l("退出", "Sign out")} href="/api/auth/logout">
          <LogOut size={17} />
        </a>
      </header>
      <div className="work-area">
        {library && (
          <button
            className="library-scrim"
            aria-label="Close"
            onClick={() => setLibrary(false)}
          />
        )}
        <aside className="library" id="studio-library">
          <div className="library-title">
            <strong>{l("文档库", "Library")}</strong>
            <span>{shown.length}</span>
          </div>
          <label className="find">
            <Search size={16} />
            <input
              type="search"
              value={query}
              placeholder={l(
                "搜索标题、标签、正文",
                "Search titles, tags, text",
              )}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="segments">
            {["all", "notes", "projects", "local"].map((f, i) => (
              <button
                key={f}
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
              >
                {
                  [
                    l("全部", "All"),
                    l("笔记", "Notes"),
                    l("研究", "Works"),
                    l("草稿", "Drafts"),
                  ][i]
                }
              </button>
            ))}
          </div>
          <div className="library-scroll">
            {shown.map((d) => (
              <button
                key={d.id}
                aria-current={d.id === draft.id}
                onClick={() => open(d)}
              >
                <span
                  className="library-symbol"
                  data-kind={d.meta.type || "Note"}
                >
                  {d.kind === "notes" ? (
                    <NotebookPen />
                  ) : d.meta.type === "Paper" ? (
                    <ScrollText />
                  ) : d.meta.type === "Experiment" ? (
                    <FlaskConical />
                  ) : d.meta.type === "Reproduction" ? (
                    <FileCode2 />
                  ) : (
                    <Layers />
                  )}
                </span>
                <strong>{d.meta.title || l("无标题", "Untitled")}</strong>
                <small>
                  {copies[d.id]
                    ? l("本机草稿", "Local draft")
                    : visibilityLabels[d.meta.visibility]}{" "}
                  ·{" "}
                  {d.kind === "notes"
                    ? labels[0]
                    : labels[
                        items.indexOf(
                          d.meta.type === "Note"
                            ? "Project"
                            : d.meta.type || "Project",
                        )
                      ]}{" "}
                  · {d.meta.updated || d.meta.date || d.meta.year}
                </small>
              </button>
            ))}
            {!shown.length && (
              <p>{l("没有匹配的文档", "No matching documents")}</p>
            )}
          </div>
          <button
            className="import-link"
            disabled={busy}
            onClick={() => imported.current?.click()}
          >
            <FileUp size={16} />
            {l("导入文档", "Import document")}
          </button>
        </aside>
        <section className="desk">
          <div className="desk-tools">
            <div className="segments">
              {(["rich", "source", "preview"] as const).map((k, i) => (
                <button
                  key={k}
                  disabled={busy}
                  onClick={() => {
                    if (k !== mode) {
                      setMode(k);
                      setView(null);
                    }
                  }}
                  aria-pressed={mode === k}
                >
                  {
                    [
                      l("写作", "Write"),
                      l("源码", "Source"),
                      l("预览", "Preview"),
                    ][i]
                  }
                </button>
              ))}
            </div>
            <span className="flex-1" />
            <div className="desk-panels">
              <button
                className="tool"
                title={l("文档大纲", "Document outline")}
                aria-label={l("文档大纲", "Document outline")}
                aria-pressed={panel === "outline"}
                onClick={() => setPanel(panel === "outline" ? null : "outline")}
              >
                <ListTree size={18} />
              </button>
              <button
                className="tool"
                title={l("版本历史", "Version history")}
                aria-label={l("版本历史", "Version history")}
                aria-pressed={panel === "history"}
                onClick={() => setPanel(panel === "history" ? null : "history")}
              >
                <History size={18} />
              </button>
            </div>
            <button
              title={settingLabel}
              aria-label={settingLabel}
              disabled={busy}
              className="config-trigger"
              onClick={() => settings.current?.showModal()}
            >
              <Settings2 size={17} />
              <span>{visibilityLabels[m.visibility]}</span>
            </button>
            <button
              disabled={busy}
              className="primary"
              onClick={checkForReview}
            >
              {busy ? "…" : saveLabel}
            </button>
          </div>
          {focus && (
            <div className="focus-bar">
              <span>{m.title || l("无标题", "Untitled")}</span>
              <button
                title={l("退出专注", "Exit focus")}
                className="tool"
                onClick={() => setFocus(false)}
              >
                <Minimize2 size={17} />
              </button>
            </div>
          )}
          {message && (
            <div role="status" className="notice">
              {message}
              <button
                title={l("关闭提示", "Dismiss")}
                onClick={() => notify("")}
              >
                <X size={15} />
              </button>
            </div>
          )}
          <div
            ref={scroll}
            className="writing-scroll"
            inert={busy}
            key={draft.id + mode + editorKey}
          >
            <div
              className="writing-sheet"
              data-sections={stats.sections.length || undefined}
            >
              {!focus && (
                <div className="writing-byline">
                  <span>
                    {
                      labels[
                        items.indexOf(
                          m.type ||
                            (draft.kind === "notes" ? "Note" : "Project"),
                        )
                      ]
                    }
                  </span>
                  {m.date || m.year}
                  <span className="byline-rule" />
                  {stats.minutes > 0 && (
                    <span>
                      {l(
                        "阅读约 " + stats.minutes + " 分钟",
                        stats.minutes + " min read",
                      )}
                    </span>
                  )}
                  {!draft.fixed && !draft.body && !m.title && (
                    <button
                      className="inline-action"
                      onClick={() => add.current?.showModal()}
                    >
                      <BookMarked size={15} />
                      {l("模板", "Templates")}
                    </button>
                  )}
                </div>
              )}
              {mode === "preview" ? (
                <>
                  <h1>{m.title}</h1>
                  {view || <div className="editor-load" />}
                </>
              ) : (
                <>
                  <textarea
                    rows={1}
                    className="document-title"
                    aria-label={l("标题", "Title")}
                    placeholder={l("无标题", "Untitled")}
                    value={m.title}
                    onChange={(e) =>
                      meta({ title: e.target.value.replace(/\n/g, " ") })
                    }
                  />
                  {mode === "rich" ? (
                    <RichEditor
                      editorRef={rich}
                      value={draft.body}
                      zh={zh}
                      uploadImage={send}
                      onError={() => {
                        setMode("source");
                        notify(
                          l(
                            "此格式需要在源码中编辑，原文已保留。",
                            "Unsupported formatting. Original source preserved.",
                          ),
                        );
                      }}
                      onChange={(body) => edit({ body })}
                    />
                  ) : (
                    <textarea
                      className="source-area"
                      aria-label="Markdown"
                      spellCheck={false}
                      value={draft.body}
                      onChange={(e) => edit({ body: e.target.value })}
                    />
                  )}
                </>
              )}
            </div>
          </div>
          <Perch seat="studio" />
          <footer className="status-bar">
            {mode !== "preview" && (
              <>
                <button
                  disabled={busy}
                  title={l("添加图片或视频", "Add image or video")}
                  onClick={() => media.current?.click()}
                >
                  <Paperclip size={17} />
                  <span>{l("图片或视频", "Media")}</span>
                </button>
                <button
                  disabled={busy}
                  title={l("嵌入视频", "Embed video")}
                  onClick={() => embed.current?.showModal()}
                >
                  <MonitorPlay size={17} />
                </button>
              </>
            )}
            <button
              title={l("导出 MDX", "Export MDX")}
              onClick={() => download(draft)}
            >
              <Download size={17} />
            </button>
            {local && (
              <button
                title={l("丢弃本机草稿", "Discard draft")}
                onClick={discard}
                disabled={busy}
              >
                <Trash2 size={16} />
              </button>
            )}
            <button
              aria-label={l("保存本机快照", "Save local snapshot")}
              title={l("保存本机快照", "Save local snapshot")}
              disabled={busy || (!draft.body && !m.title)}
              onClick={async () => {
                if (await take()) setSnapshotNotice(Date.now());
              }}
            >
              <Camera size={16} />
            </button>
            <span className="flex-1" />
            {stats.code > 0 && (
              <small className="code-count">
                {stats.code} {l("个代码块", "code blocks")}
              </small>
            )}
            <small>
              {stats.chars} {l("字", "chars")}
            </small>
            <small className="local-status">
              {storageError ? (
                <CloudOff size={14} />
              ) : local ? (
                <HardDrive size={14} />
              ) : null}
              {storageError
                ? l("浏览器无法存稿，请导出", "Storage unavailable. Export.")
                : local
                  ? stored === draft
                    ? l("已存本机", "Saved locally")
                    : l("保存中", "Saving")
                  : draft.fixed
                    ? l("已保存", "Saved")
                    : l("新文档", "New")}
            </small>
          </footer>
        </section>
        {panel && !focus && (
          <Inspector
            key={draft.id + panel}
            panel={panel}
            switchTo={setPanel}
            scroll={scroll}
            sections={stats.sections}
            mode={mode}
            ready={!!view}
            busy={busy}
            draft={draft}
            base={docs.find((d) => d.id === draft.id)}
            owner={key}
            take={take}
            restore={restore}
            refresh={historyRefresh}
          />
        )}
      </div>
      {snapshotNotice > 0 && (
        <div role="status" className="snapshot-notice">
          <Check size={15} />
          {l("本机快照已保存", "Local snapshot saved")}
        </div>
      )}
      <VideoEmbed key={draft.id} dialog={embed} insert={insert} />
      {agent && (
        <AgentDelivery
          close={() => setAgent(false)}
          copied={(chat) => {
            setAgent(false);
            if (chat) {
              notify(l("已复制学习笔记指令", "Study prompt copied"));
              return;
            }
            notify(
              l(
                "已复制交稿指令，尚未提交",
                "Instructions copied. Nothing submitted.",
              ),
            );
          }}
        />
      )}
      {review && (
        <Review
          draft={draft}
          previous={docs.find((d) => d.id === draft.id)}
          remote={remote}
          onCancel={() => setReview(false)}
          onSave={save}
          onSettings={() => {
            setReview(false);
            settings.current?.showModal();
          }}
        />
      )}
      <input
        hidden
        type="file"
        ref={media}
        accept="image/*,video/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void attach(f);
          e.target.value = "";
        }}
      />
      <input
        hidden
        type="file"
        ref={imported}
        accept=".md,.mdx,.txt"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void read(f);
          e.target.value = "";
        }}
      />
      <dialog
        ref={paste}
        className="sheet paste-markdown"
        aria-labelledby="paste-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) paste.current?.close();
        }}
      >
        <div>
          <header>
            <strong id="paste-title">
              {l("粘贴 Markdown", "Paste Markdown")}
            </strong>
            <button
              title={l("关闭", "Close")}
              onClick={() => paste.current?.close()}
            >
              <X size={18} />
            </button>
          </header>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              try {
                const doc = pastedDraft(
                  String(new FormData(form).get("markdown") || ""),
                );
                openImport(doc);
                form.reset();
                paste.current?.close();
                notify(
                  l("已导入为本机隐藏草稿", "Imported as a hidden local draft"),
                );
              } catch {
                setPasteError(true);
              }
            }}
          >
            <textarea
              name="markdown"
              aria-label={l("Markdown 原文", "Markdown source")}
              spellCheck={false}
              placeholder={l("粘贴笔记原文…", "Paste your note…")}
              required
              onChange={() => setPasteError(false)}
            />
            {pasteError && (
              <p role="alert">
                {l(
                  "请检查文件头和正文，原文已保留。",
                  "Check the header and body. Your text is preserved.",
                )}
              </p>
            )}
            <button className="primary" type="submit" disabled={busy}>
              <ClipboardPaste size={16} />
              {l("新建隐藏草稿", "Create hidden draft")}
            </button>
          </form>
        </div>
      </dialog>
      <dialog
        ref={add}
        className="sheet"
        onClick={(e) => {
          if (e.target === e.currentTarget) add.current?.close();
        }}
      >
        <div>
          <header>
            <strong>{l("新建文档", "New document")}</strong>
            <button title="Close" onClick={() => add.current?.close()}>
              <X size={18} />
            </button>
          </header>
          <div className="segments">
            <button
              aria-pressed={structured}
              onClick={() => setStructured(true)}
            >
              {l("研究模板", "Templates")}
            </button>
            <button
              aria-pressed={!structured}
              onClick={() => setStructured(false)}
            >
              {l("空白文档", "Blank")}
            </button>
          </div>
          <div className="create-options">
            {items.map((type, i) => {
              const Icon = [FilePlus2, BookOpen, FolderPlus, FileText, Link2][
                i
              ];
              return (
                <button
                  key={type}
                  onClick={() => {
                    const doc = startDocument(type, zh, structured);
                    open(doc);
                    if (structured) {
                      setCopies((prev) => ({ ...prev, [doc.id]: doc }));
                      if (matchMedia("(min-width:1101px)").matches)
                        setPanel("outline");
                    }
                  }}
                >
                  <Icon size={19} />
                  {labels[i]}
                </button>
              );
            })}
            <button onClick={() => imported.current?.click()}>
              <FileUp size={19} />
              {l("导入", "Import")} MDX / MD
            </button>
          </div>
          <div className="delivery-actions">
            <button
              className="import-link"
              onClick={() => {
                add.current?.close();
                setAgent(true);
              }}
            >
              <Clipboard size={16} />
              {l("Agent 交稿", "Agent delivery")}
            </button>
            <button
              className="import-link"
              onClick={() => {
                add.current?.close();
                paste.current?.showModal();
                paste.current?.querySelector("textarea")?.focus();
              }}
            >
              <ClipboardPaste size={16} />
              {l("粘贴 Markdown", "Paste Markdown")}
            </button>
          </div>
          {projectOptions
            .filter(
              (p) =>
                !all.some(
                  (d) => d.kind === "projects" && d.meta.slug === p.slug,
                ),
            )
            .map((p) => (
              <button
                className="import-link"
                key={p.slug}
                onClick={() => open(createDraft(p.type, p))}
              >
                <SquarePen size={15} />
                {p.title}
              </button>
            ))}
        </div>
      </dialog>
      <dialog
        ref={settings}
        className="sheet"
        onClick={(e) => {
          if (e.target === e.currentTarget) settings.current?.close();
        }}
      >
        <div key={draft.id + editorKey}>
          <header>
            <strong>{settingLabel}</strong>
            <button
              title={l("完成", "Done")}
              onClick={() => settings.current?.close()}
            >
              <Check size={18} />
            </button>
          </header>
          <div className="segments">
            {(["hidden", "locked", "public"] as const).map((v) => (
              <button
                key={v}
                aria-pressed={v === m.visibility}
                onClick={() => meta({ visibility: v })}
              >
                {visibilityLabels[v]}
              </button>
            ))}
          </div>
          <label className="toggle-line">
            {l("首页展架", "Feature on home")}
            <input
              type="checkbox"
              checked={!!m.featured}
              onChange={(e) => meta({ featured: e.target.checked })}
            />
          </label>
          <label>
            {l("摘要", "Summary")}
            <textarea
              rows={3}
              placeholder={
                stats.summary || l("默认取正文摘录", "Defaults to excerpt")
              }
              value={m.summary}
              onChange={(e) => meta({ summary: e.target.value })}
            />
          </label>
          <label>
            {l("标签", "Tags")}
            <input
              placeholder="Robot Learning, G1"
              defaultValue={m.tags.join(", ")}
              onChange={(e) => meta({ tags: list(e.target.value) })}
            />
          </label>
          <label>
            {l("网址标识", "Slug")}
            <input
              disabled={draft.fixed}
              value={m.slug}
              onChange={(e) => meta({ slug: e.target.value })}
            />
          </label>
          {draft.kind === "notes" ? (
            <label>
              {l("日期", "Date")}
              <input
                type="date"
                value={m.date || ""}
                onChange={(e) => meta({ date: e.target.value })}
              />
            </label>
          ) : (
            <div className="meta-line">
              <label>
                {l("年份", "Year")}
                <input
                  value={m.year || ""}
                  onChange={(e) => meta({ year: e.target.value })}
                />
              </label>
              <label>
                {l("类型", "Type")}
                <select
                  value={m.type}
                  onChange={(e) =>
                    meta({ type: e.target.value as Project["type"] })
                  }
                >
                  {items.slice(1).map((v, i) => (
                    <option value={v} key={v}>
                      {labels[i + 1]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {l("状态", "Status")}
                <select
                  value={m.status}
                  onChange={(e) => meta({ status: e.target.value })}
                >
                  {[
                    "In Progress",
                    "Published",
                    "Preprint",
                    "Reproduced",
                    "Archived",
                  ].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            </div>
          )}
          <label>
            {l("封面", "Cover")}
            <input
              type="url"
              placeholder="https://"
              value={m.cover || ""}
              onChange={(e) => meta({ cover: e.target.value })}
            />
          </label>
          {m.cover && (
            <label className="toggle-line">
              {l("完整显示封面图", "Fit entire cover")}
              <input
                type="checkbox"
                checked={m.coverFit === "contain"}
                onChange={(e) =>
                  meta({ coverFit: e.target.checked ? "contain" : "cover" })
                }
              />
            </label>
          )}
          <div className="cover-choices">
            {Object.entries(coverGradients).map(([name, bg]) => (
              <button
                title={name}
                key={name}
                aria-pressed={!m.cover && name === m.coverTone}
                style={{ background: bg }}
                onClick={() =>
                  meta({
                    coverTone: name as ContentMeta["coverTone"],
                    cover: "",
                  })
                }
              />
            ))}
            <label title={l("上传封面", "Upload cover")}>
              <FileUp size={19} />
              <input
                hidden
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void attach(f, true);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
          <details>
            <summary>
              {l("副标题、链接与关联项目", "Subtitle, links and references")}
            </summary>
            <label>
              {l("副标题", "Subtitle")}
              <input
                value={m.subtitle || ""}
                onChange={(e) => meta({ subtitle: e.target.value })}
              />
            </label>
            {(["paper", "demo", "code", "note"] as const).map((k) => (
              <label key={k}>
                {k}
                <input
                  value={m.links?.[k] || ""}
                  placeholder="https://"
                  onChange={(e) =>
                    meta({ links: { ...m.links, [k]: e.target.value } })
                  }
                />
              </label>
            ))}
            <label>
              {l("关联项目", "Related projects")}
              <input
                defaultValue={m.relatedProjects?.join(", ")}
                placeholder="project-a, project-b"
                onChange={(e) =>
                  meta({ relatedProjects: list(e.target.value) })
                }
              />
            </label>
          </details>
          <button className="primary" onClick={() => settings.current?.close()}>
            {l("完成", "Done")}
          </button>
        </div>
      </dialog>
    </div>
  );
}
