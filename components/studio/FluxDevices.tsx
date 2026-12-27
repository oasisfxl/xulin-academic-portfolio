"use client";
import { useRef, useState } from "react";
import {
  Smartphone,
  Monitor,
  Copy,
  Check,
  X,
  Unplug,
  TabletSmartphone,
} from "lucide-react";
type Device = { id: string; label: string; state: string; expires: number };
export function FluxDevices({ zh }: { zh: boolean }) {
  const t = (cn: string, en: string) => (zh ? cn : en);
  const ref = useRef<HTMLDialogElement>(null);
  const [devices, show] = useState<Device[]>([]),
    [code, set] = useState(""),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [copied, mark] = useState(false);
  async function run(action: string, label?: string, id?: string) {
    wait(true);
    warn("");
    mark(false);
    set("");
    try {
      const res = await fetch("/api/studio/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, label, id }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      if (data.code) set(data.code);
      else show(data.devices);
    } catch (e) {
      warn(e instanceof Error ? e.message : "连接失败");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <button
        className="primary"
        aria-label={t("连接 Flux", "Connect Flux")}
        title={t("连接 Flux", "Connect Flux")}
        onClick={() => {
          ref.current?.showModal();
          void run("list");
        }}
      >
        <TabletSmartphone size={17} /> {t("连接 Flux", "Connect Flux")}
      </button>
      <dialog
        ref={ref}
        onClose={() => {
          set("");
          show([]);
        }}
        className="flux-devices"
      >
        <section>
          <div>
            <strong>Flux</strong>
            <button
              aria-label={t("关闭", "Close")}
              onClick={() => ref.current?.close()}
            >
              <X size={18} />
            </button>
          </div>
          <p>
            {t(
              "每台设备单独配对。配对码仅可使用一次，10 分钟内有效。",
              "One code per device. Single use, valid for 10 minutes.",
            )}
          </p>
          <div>
            {["Mac", "iPhone"].map((label, i) => (
              <button
                key={label}
                disabled={busy}
                onClick={() => run("issue", label)}
              >
                {i ? <Smartphone size={16} /> : <Monitor size={16} />}{" "}
                {t("添加", "Add")} {label}
              </button>
            ))}
          </div>
          {code && (
            <>
              <div>
                <input
                  readOnly
                  type="password"
                  autoComplete="off"
                  value={code}
                  aria-label="Flux pairing code"
                  onFocus={(e) => e.target.select()}
                />
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(code);
                      mark(true);
                    } catch {
                      warn(t("请手动复制", "Copy manually"));
                    }
                  }}
                >
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                  {t("复制", "Copy")}
                </button>
              </div>
              <p>
                {t(
                  "仅在你自己的 Flux 中输入。授权包含私稿读写和网站发布权限。",
                  "Only enter in your Flux. Grants private sync and publishing.",
                )}
              </p>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <div>
            <strong>{t("设备授权", "Devices")}</strong>
            <button disabled={busy} onClick={() => run("list")}>
              {t("刷新", "Refresh")}
            </button>
          </div>
          {devices.map((d) => (
            <div key={d.id}>
              <span>
                {d.label} · {d.id.slice(-6)}
                <br />
                <small>
                  {d.state === "active"
                    ? t("授权至", "Until")
                    : t("待配对", "Pending")}{" "}
                  {new Date(d.expires).toLocaleString()}
                </small>
              </span>
              <button
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(t("撤销此设备的访问权限？", "Revoke this device?"))
                  )
                    void run("revoke", "", d.id);
                }}
              >
                <Unplug size={15} />
                {t("撤销", "Revoke")}
              </button>
            </div>
          ))}
        </section>
      </dialog>
    </>
  );
}
