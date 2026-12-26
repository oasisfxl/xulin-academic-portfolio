"use client";

import { useState, useRef, useEffect, type ReactNode } from "react";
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
  SquarePen,
  Link2,
  ArrowLeft,
  Check,
  MonitorPlay,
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
  today,
  excerpt,
  type Draft,
  type StudioDocument,
} from "./draft";
import "./studio.css";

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
const promptText = `请根据我提供的论文或实验记录生成一个 UTF-8 .mdx 文件，使用小写英文和连字符命名。不要提交、推送或发布。仅依据给定材料，写明问题、方法、实验条件、结果和局限，保留原始数值与出处，缺失信息标明待核实。不要编造链接，禁止写入密钥。代码使用带语言的围栏，章节用二级标题。文件开头提供 YAML：
---
title: 标题
type: Paper
summary: 一句话概括
year: "2026"
status: Published
tags: []
visibility: hidden
featured: false
---
请按内容修改年份、状态和类型（Paper / Reproduction / Project / Experiment / Note）。笔记用 date: "YYYY-MM-DD" 代替 year 和 status。如果在网站仓库内工作，请先读 content/AGENTS.md，运行 npm run content:check。`;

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
  const [mode, setMode] = useState<"rich" | "source" | "preview">("rich");
  const [view, setView] = useState<ReactNode>();
  const [message, notify] = useState("");
  const [busy, setBusy] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [library, setLibrary] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const lastChange = useRef<(() => void) | null>(null);
  const settings = useRef<HTMLDialogElement>(null);
  const add = useRef<HTMLDialogElement>(null);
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
        const last = localStorage.getItem(key + ".active") || "";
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
      try {
        localStorage.setItem(key, JSON.stringify(copies));
        localStorage.setItem(key + ".active", current.id);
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
  if (!current) return <div role="status" className="editor-load" />;
  const draft = current;
  const m = draft.meta;
  const local = !!copies[draft.id];
  const all = [...Object.values(copies), ...docs.filter((d) => !copies[d.id])];
  const shown = all.filter(
    (d) =>
      (filter === "all" ||
        (filter === "local" ? copies[d.id] : d.kind === filter)) &&
      [d.meta.title, d.meta.summary, d.meta.slug, ...d.meta.tags]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  function open(d: Draft) {
    if (busy) return;
    if (!d.fixed) {
      setFilter("all");
      setQuery("");
    }
    setCurrent(d);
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
  function discard() {
    if (
      !confirm(
        l(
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
    open(docs.find((d) => d.id === draft.id) || createDraft());
  }
  async function read(file: File) {
    try {
      const d = importDraft(await file.text(), file.name);
      if (
        projectOptions.some((p) => p.slug === d.meta.slug) ||
        all.some((other) => other.meta.slug === d.meta.slug)
      )
        d.meta.slug = d.id.split("/")[1];
      open(d);
      setCopies((prev) => ({ ...prev, [d.id]: d }));
    } catch {
      add.current?.close();
      notify(
        l("无法导入，请检查文件头格式。", "Check the file's YAML header."),
      );
    }
  }
  async function save() {
    if (busy) return;
    const updated = {
      ...m,
      title: m.title.trim(),
      summary: m.summary.trim() || excerpt(draft.body) || m.title.trim(),
      updated: draft.kind === "notes" ? today() : undefined,
    };
    if (m.visibility === "locked" && !m.summary.trim()) {
      notify(
        l("请在设置中填写可公开的摘要", "Enter a public summary in settings."),
      );
      return;
    }
    if (!updated.title || !draft.body.trim()) {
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
    if (
      (m.visibility !== "hidden" ||
        docs.some(
          (d) => d.id === draft.id && d.meta.visibility !== "hidden",
        )) &&
      !confirm(
        l(
          (remote ? "提交到 GitHub，部署后" : "保存到本地仓库，预览中") +
            (m.visibility === "public"
              ? "全文公开"
              : m.visibility === "locked"
                ? "仅显示摘要"
                : "隐藏此文档") +
            "，确认？",
          (remote ? "Commit to GitHub" : "Save locally") +
            " with visibility " +
            m.visibility +
            "?",
        ),
      )
    )
      return;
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
    <div className="writer" data-library={library} data-collapsed={collapsed}>
      <header className="writer-header">
        <button
          title={l("文档库", "Library")}
          aria-controls="studio-library"
          onClick={() =>
            matchMedia("(max-width:900px)").matches
              ? setLibrary(!library)
              : setCollapsed(!collapsed)
          }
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
          <label className="find">
            <Search size={16} />
            <input
              type="search"
              value={query}
              placeholder={l("搜索文档", "Search library")}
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
            <button disabled={busy} className="primary" onClick={save}>
              {busy ? "…" : saveLabel}
            </button>
          </div>
          {message && (
            <div role="status" className="notice">
              {message}
              <button onClick={() => notify("")}>
                <X size={15} />
              </button>
            </div>
          )}
          <div className="writing-scroll" inert={busy} key={draft.id + mode}>
            <div className="writing-sheet">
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
                  title={l("嵌入视频", "Embed video")}
                  onClick={() => {
                    const url = prompt(
                      l("视频嵌入地址 (HTTPS)", "Video embed URL (HTTPS)"),
                    );
                    if (url && /^https:\/\/[^"<>\s]+$/.test(url))
                      insert(
                        '<ExternalVideo src="' + url + '" title="Video" />',
                      );
                  }}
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
            <span className="flex-1" />
            <small>
              {draft.body.replace(/\s/g, "").length} {l("字", "chars")}
            </small>
            <small>
              {storageError
                ? l("浏览器无法存稿，请导出", "Storage unavailable. Export.")
                : local
                  ? l("本机草稿", "Local draft")
                  : draft.fixed
                    ? l("已保存", "Saved")
                    : l("新文档", "New")}
            </small>
          </footer>
        </section>
      </div>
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
          <div className="create-options">
            {items.map((type, i) => {
              const Icon = [FilePlus2, BookOpen, FolderPlus, FileText, Link2][
                i
              ];
              return (
                <button key={type} onClick={() => open(createDraft(type))}>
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
          <button
            className="import-link"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(promptText);
                notify(l("已复制 Agent 写作要求", "Agent brief copied"));
                add.current?.close();
              } catch {
                prompt("Agent", promptText);
              }
            }}
          >
            <Clipboard size={16} />
            {l("复制给 Agent 的写作要求", "Copy writing brief for Agent")}
          </button>
        </div>
      </dialog>
      <dialog
        ref={settings}
        className="sheet"
        onClick={(e) => {
          if (e.target === e.currentTarget) settings.current?.close();
        }}
      >
        <div key={draft.id}>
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
                excerpt(draft.body) ||
                l("默认取正文摘录", "Defaults to excerpt")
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
