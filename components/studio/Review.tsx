"use client";
import { useEffect, useRef } from "react";
import { EyeOff, LockKeyhole, Globe, Settings2, X } from "lucide-react";
import { useLanguage } from "../LanguageProvider";
import { excerpt, type Draft } from "./draft";

type Props = {
  draft: Draft;
  previous?: Draft;
  remote: boolean;
  onCancel: () => void;
  onSettings: () => void;
  onSave: () => void;
};

export function Review({
  draft,
  previous,
  remote,
  onCancel,
  onSettings,
  onSave,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const zh = useLanguage().language === "zh";
  const l = (a: string, b: string) => (zh ? a : b);
  const { meta: m } = draft;
  const summary = m.summary.trim() || excerpt(draft.body);
  const hidden = m.visibility === "hidden";
  const locked = m.visibility === "locked";
  const Icon = hidden ? EyeOff : locked ? LockKeyhole : Globe;
  const before = previous?.meta.visibility;
  const unlist = before && before !== "hidden" && hidden;
  const hasMedia =
    /<(?:Video|Figure|ExternalVideo|img)\s|!\[/.test(draft.body) || !!m.cover;
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="review-title"
      className="sheet review"
      onCancel={onCancel}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div>
        <header>
          <strong id="review-title">{l("提交前检查", "Review changes")}</strong>
          <button title={l("关闭", "Close")} onClick={onCancel}>
            <X size={18} />
          </button>
        </header>
        <div className="review-text">
          <div>
            <Icon size={16} />
            {hidden
              ? l("隐藏 · 不在网站展示", "Hidden from the website")
              : locked
                ? l("仅公开摘要 · 正文不公开", "Public summary only")
                : l("全文公开", "Public document")}
          </div>
          <h2>{m.title}</h2>
          {summary && summary !== m.title && <p>{summary}</p>}
        </div>
        <dl>
          <div>
            <dt>{l("保存到", "Destination")}</dt>
            <dd>
              {remote ? "GitHub · main" : l("本地仓库", "Local repository")}
            </dd>
          </div>
          <div>
            <dt>{l("文档路径", "Document")}</dt>
            <dd>
              {draft.kind}/{m.slug}
            </dd>
          </div>
          <div>
            <dt>{l("首页展架", "Home gallery")}</dt>
            <dd>
              {m.featured && !hidden
                ? l("展示", "Included")
                : l("不展示", "Not included")}
            </dd>
          </div>
        </dl>
        {unlist && (
          <p role="alert">
            {l(
              "当前文档已上线，此次保存会将它下架。",
              "This change removes the document from the site.",
            )}
          </p>
        )}
        {hasMedia && m.visibility !== "public" && (
          <p role="alert">
            {l(
              "隐藏正文不会限制媒体文件链接的访问。",
              "Media URLs remain accessible independently of the document.",
            )}
          </p>
        )}
        <footer>
          <button className="inline-action" onClick={onSettings}>
            <Settings2 size={16} />
            {l("发布设置", "Settings")}
          </button>
          <button className="primary" onClick={onSave}>
            {!remote
              ? l("写入本地仓库", "Save to repository")
              : hidden
                ? l("保存到 GitHub", "Save to GitHub")
                : locked
                  ? l("发布摘要", "Publish summary")
                  : l("确认发布", "Publish")}
          </button>
        </footer>
      </div>
    </dialog>
  );
}
