"use client";

import { useState, type RefObject } from "react";
import { MonitorPlay, X } from "lucide-react";
import { useLanguage } from "../LanguageProvider";

function attribute(s: string) {
  return s
    .trim()
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export function VideoEmbed({
  dialog,
  insert,
}: {
  dialog: RefObject<HTMLDialogElement | null>;
  insert: (snippet: string) => void;
}) {
  const zh = useLanguage().language === "zh";
  const [invalid, setInvalid] = useState(false);
  const title = zh ? "嵌入视频" : "Embed video";
  return (
    <dialog
      className="sheet embed-sheet"
      ref={dialog}
      aria-labelledby="embed-title"
      onClose={() => setInvalid(false)}
      onClick={(e) => {
        if (e.target === e.currentTarget) dialog.current?.close();
      }}
    >
      <div>
        <header>
          <strong id="embed-title">{title}</strong>
          <button
            title={zh ? "取消" : "Cancel"}
            onClick={() => dialog.current?.close()}
          >
            <X size={18} />
          </button>
        </header>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const fields = new FormData(form);
            const src = String(fields.get("src")).trim();
            const caption = attribute(String(fields.get("caption")));
            if (
              !URL.canParse(src) ||
              !/^https:\/\/[^"<>\\\s]+$/.test(src) ||
              new URL(src).username ||
              new URL(src).password
            ) {
              setInvalid(true);
              return;
            }
            dialog.current?.close();
            form.reset();
            insert(
              '<ExternalVideo src="' +
                attribute(src) +
                '" title="' +
                (caption || "Video") +
                '" caption="' +
                caption +
                '" />',
            );
          }}
        >
          <label>
            {zh ? "播放器嵌入地址" : "Player embed URL"}
            <input
              name="src"
              required
              type="url"
              autoComplete="off"
              placeholder="https://…"
              aria-invalid={invalid}
              onChange={() => setInvalid(false)}
            />
          </label>
          {invalid && (
            <p role="alert">
              {zh
                ? "请输入有效的 HTTPS 嵌入地址"
                : "Enter a valid HTTPS embed URL"}
            </p>
          )}
          <label>
            {zh ? "视频说明" : "Caption"}
            <input name="caption" placeholder={zh ? "选填" : "Optional"} />
          </label>
          <button className="primary" type="submit">
            <MonitorPlay size={17} />
            {zh ? "插入视频" : "Insert video"}
          </button>
        </form>
      </div>
    </dialog>
  );
}
