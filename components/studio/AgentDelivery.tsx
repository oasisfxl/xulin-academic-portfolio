"use client";

import {
  ClipboardCheck,
  Copy,
  EyeOff,
  Globe,
  LockKeyhole,
  MessageSquareText,
  Send,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLanguage } from "../LanguageProvider";
import { agentBrief, chatBrief, type Assignment } from "./agentBrief";

export function AgentDelivery({
  close,
  copied,
}: {
  close: () => void;
  copied: (chat: boolean) => void;
}) {
  const zh = useLanguage().language === "zh";
  const l = (cn: string, en: string) => (zh ? cn : en);
  const [task, setTask] = useState<Assignment>({
    type: "Auto",
    final: false,
    scope: "",
    cover: "",
    allowPublicCover: false,
    visibility: "hidden",
    featured: false,
  });
  const [chat, setChat] = useState(false);
  const [studyScope, setStudyScope] = useState("");
  const [manual, setManual] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const text = useRef<HTMLTextAreaElement>(null);
  const brief = chat ? chatBrief(studyScope, zh) : agentBrief(task, zh);
  const update = (fields: Partial<Assignment>) =>
    setTask((p) => ({ ...p, ...fields }));
  const hidden = task.visibility === "hidden";
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="sheet agent-delivery"
      aria-labelledby="agent-heading"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div>
        <header>
          <strong id="agent-heading">
            <ClipboardCheck size={20} />
            {l("Agent 交稿", "Agent delivery")}
          </strong>
          <button title={l("关闭", "Close")} onClick={close}>
            <X size={18} />
          </button>
        </header>
        <div className="segments delivery-type">
          <button aria-pressed={!chat} onClick={() => setChat(false)}>
            <Send size={15} />
            {l("直接交稿", "Direct delivery")}
          </button>
          <button aria-pressed={chat} onClick={() => setChat(true)}>
            <MessageSquareText size={15} />
            {l("纯聊天", "Chat only")}
          </button>
        </div>
        {chat ? (
          <label>
            {l("学习笔记范围", "Study note scope")}
            <textarea
              rows={3}
              value={studyScope}
              onChange={(e) => setStudyScope(e.target.value)}
              placeholder={l(
                "例如：重点整理这次讨论的扩散策略原理、推导和我的疑问",
                "E.g. diffusion policies, derivations and my questions",
              )}
            />
          </label>
        ) : (
          <>
            <div className="segments">
              <button
                aria-pressed={!task.final}
                onClick={() => update({ final: false })}
              >
                {l("阶段记录", "Progress")}
              </button>
              <button
                aria-pressed={task.final}
                onClick={() => update({ final: true })}
              >
                {l("正式总结", "Final report")}
              </button>
            </div>
            <label>
              {l("文档类型", "Document type")}
              <select
                value={task.type}
                onChange={(e) =>
                  update({ type: e.target.value as Assignment["type"] })
                }
              >
                {[
                  "Auto",
                  "Note",
                  "Paper",
                  "Project",
                  "Reproduction",
                  "Experiment",
                ].map((type, i) => (
                  <option key={type} value={type}>
                    {zh
                      ? ["自动判断", "笔记", "论文", "项目", "复现", "实验"][i]
                      : type}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {l("总结范围", "Scope")}
              <textarea
                rows={2}
                placeholder={l(
                  "本次对话中的工作与相关材料",
                  "Current work and sources",
                )}
                value={task.scope}
                onChange={(e) => update({ scope: e.target.value })}
              />
            </label>
            <label>
              {l("封面要求", "Cover request")}
              <textarea
                rows={2}
                placeholder={l(
                  "例如：论文第 4 页 Fig. 2 的方法图，保留图例",
                  "E.g. Fig. 2 on page 4, including the legend",
                )}
                value={task.cover}
                onChange={(e) =>
                  update({ cover: e.target.value, allowPublicCover: false })
                }
              />
            </label>
            <div className="agent-visibility">
              <div className="segments">
                {(["hidden", "locked", "public"] as const).map((v, i) => {
                  const Icon = [EyeOff, LockKeyhole, Globe][i];
                  return (
                    <button
                      key={v}
                      aria-pressed={task.visibility === v}
                      onClick={() =>
                        update({ visibility: v, allowPublicCover: false })
                      }
                    >
                      <Icon size={14} />
                      {
                        [
                          l("线上隐藏", "Hidden"),
                          l("仅摘要", "Summary"),
                          l("全文公开", "Public"),
                        ][i]
                      }
                    </button>
                  );
                })}
              </div>
              {!hidden && (
                <label className="toggle-line">
                  {l("首页展架", "Home gallery")}
                  <input
                    type="checkbox"
                    checked={task.featured}
                    onChange={(e) => update({ featured: e.target.checked })}
                  />
                </label>
              )}
              {task.cover.trim() && task.visibility !== "public" && (
                <>
                  <label className="toggle-line">
                    {l(
                      "允许通过链接公开访问这张封面",
                      "Allow public access to this cover",
                    )}
                    <input
                      type="checkbox"
                      checked={task.allowPublicCover}
                      onChange={(e) =>
                        update({ allowPublicCover: e.target.checked })
                      }
                    />
                  </label>
                  {!task.allowPublicCover && (
                    <p role="status">
                      {l(
                        "未授权图片公开，Agent 将在提交前询问。",
                        "The agent will ask before submitting.",
                      )}
                    </p>
                  )}
                </>
              )}
            </div>
          </>
        )}
        <details open={manual || undefined}>
          <summary>{l("查看交稿指令", "Review instructions")}</summary>
          <textarea
            ref={text}
            readOnly
            aria-label={l("交稿指令", "Instructions")}
            value={brief}
            rows={7}
            onFocus={(e) => e.target.select()}
          />
        </details>
        <button
          className="primary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(brief);
              copied(chat);
            } catch {
              setManual(true);
              requestAnimationFrame(() => text.current?.focus());
            }
          }}
        >
          <Copy size={16} />
          {manual
            ? l("重新复制", "Retry copy")
            : chat
              ? l("复制学习笔记指令", "Copy study prompt")
              : l("复制给 Agent", "Copy for Agent")}
        </button>
      </div>
    </dialog>
  );
}
