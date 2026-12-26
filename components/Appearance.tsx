"use client";
import {
  Check,
  Moon,
  Sun,
  Monitor,
  Palette,
  Pipette,
  RotateCcw,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CompanionOptions } from "./companions/CompanionOptions";
import { useLanguage } from "./LanguageProvider";
import {
  paintTheme,
  siteTheme,
  themeStorage,
  validTheme,
  type Theme,
} from "@/lib/theme";

const colors = [
  "#1769ed",
  "#794de5",
  "#d43676",
  "#ec483c",
  "#f28020",
  "#e6b018",
  "#289c63",
  "#088a9e",
  "#707580",
];
function readTheme() {
  try {
    const value = JSON.parse(localStorage.getItem(themeStorage) || "null");
    if (validTheme(value)) return value as Theme;
  } catch {}
  return siteTheme;
}
export function Appearance({ admin = false }: { admin?: boolean }) {
  const zh = useLanguage().language === "zh";
  const [theme, setTheme] = useState(siteTheme);
  const [base, setBase] = useState(siteTheme);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const panel = useRef<HTMLDialogElement>(null);
  const title = zh ? "外观" : "Appearance";
  useEffect(() => {
    const sync = () => {
      const t = readTheme();
      setTheme(t);
      paintTheme(t);
    };
    const system = matchMedia("(prefers-color-scheme: dark)");
    sync();
    system.addEventListener("change", sync);
    window.addEventListener("storage", sync);
    return () => {
      system.removeEventListener("change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  function apply(change: Partial<Theme> | null) {
    const t = change ? { ...theme, ...change } : base;
    setTheme(t);
    paintTheme(t);
    setMessage("");
    try {
      if (change) localStorage.setItem(themeStorage, JSON.stringify(t));
      else localStorage.removeItem(themeStorage);
    } catch {
      setMessage(zh ? "当前浏览器无法保存偏好" : "Storage unavailable");
    }
  }
  async function publish() {
    if (
      !confirm(
        zh
          ? "将当前外观保存为网站默认值？已自定义外观的访客会保留自己的选择。"
          : "Set this as the site default? Visitors with preferences keep their own appearance.",
      )
    )
      return;
    setBusy(true);
    try {
      const res = await fetch("/api/studio/theme", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme, base }),
      });
      if (!res.ok) throw Error();
      setBase(theme);
      setMessage(
        zh ? "已保存，重新构建后生效" : "Saved. Applies after rebuild.",
      );
    } catch {
      setMessage(
        zh
          ? "保存失败，请刷新并检查登录"
          : "Unable to save. Reload and check sign-in.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        className="appearance-trigger"
        title={title}
        aria-label={title}
        onClick={() => panel.current?.showModal()}
      >
        <Palette size={19} />
      </button>
      <dialog
        ref={panel}
        aria-label={title}
        className="appearance"
        onClick={(e) => {
          if (e.target === e.currentTarget) panel.current?.close();
        }}
      >
        <div>
          <header>
            <strong>{title}</strong>
            <button
              title={zh ? "关闭" : "Close"}
              onClick={() => panel.current?.close()}
            >
              <X size={18} />
            </button>
          </header>
          <div className="segments">
            {[
              [Monitor, zh ? "自动" : "Auto"],
              [Sun, zh ? "浅色" : "Light"],
              [Moon, zh ? "深色" : "Dark"],
            ].map(([Icon, label], i) => {
              const mode = ["auto", "light", "dark"][i];
              return (
                <button
                  key={mode}
                  aria-pressed={theme.mode === mode}
                  onClick={() => apply({ mode })}
                >
                  <Icon size={15} />
                  {String(label)}
                </button>
              );
            })}
          </div>
          <h3>{zh ? "主题色" : "Accent color"}</h3>
          <div className="swatches">
            {colors.map((c) => (
              <button
                key={c}
                title={c}
                aria-pressed={c === theme.color}
                style={{ backgroundColor: c }}
                onClick={() => apply({ color: c })}
              >
                {theme.color === c && <Check size={15} />}
              </button>
            ))}
            <label
              style={{
                backgroundColor: colors.includes(theme.color)
                  ? "var(--subtle)"
                  : theme.color,
              }}
            >
              <Pipette size={14} />
              <input
                aria-label={zh ? "自定义颜色" : "Custom color"}
                type="color"
                value={theme.color}
                onChange={(e) => apply({ color: e.target.value })}
              />
            </label>
          </div>
          <label className="toggle-line">
            {zh ? "背景随主题色" : "Tint surfaces"}
            <input
              type="checkbox"
              checked={theme.tinted}
              onChange={(e) => apply({ tinted: e.target.checked })}
            />
          </label>
          <label className="toggle-line">
            {zh ? "深色时使用纯黑" : "Pure black in dark mode"}
            <input
              type="checkbox"
              checked={theme.black}
              onChange={(e) => apply({ black: e.target.checked })}
            />
          </label>
          <CompanionOptions />
          <footer>
            <button onClick={() => apply(null)}>
              <RotateCcw size={14} />
              {zh ? "恢复默认" : "Reset"}
            </button>
            {admin && (
              <button disabled={busy} onClick={publish}>
                {zh ? "设为全站默认" : "Set site default"}
              </button>
            )}
          </footer>
          {message && <p role="status">{message}</p>}
        </div>
      </dialog>
    </>
  );
}
