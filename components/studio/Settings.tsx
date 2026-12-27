"use client";

import Link from "next/link";
import { ArrowLeft, Download, LogOut } from "lucide-react";
import { useEffect, useState } from "react";
import { entries } from "idb-keyval";
import { Appearance } from "../Appearance";
import { useLanguage } from "../LanguageProvider";
import { FluxDevices } from "./FluxDevices";
import "./devices.css";

export function Settings({ owner }: { owner: string }) {
  const zh = useLanguage().language === "zh";
  const [archive, setArchive] = useState("");
  const [error, setError] = useState(false);
  useEffect(() => {
    // This export stays on this browser, including unsaved drafts and local versions.
    const key = "xf.drafts.2." + owner;
    let url = "";
    let active = true;
    async function read() {
      const drafts = JSON.parse(localStorage.getItem(key) || "{}");
      const versions = (await entries()).filter(([id]) =>
        String(id).startsWith("xf.history.1." + key + "."),
      );
      if (!active || (!Object.keys(drafts).length && !versions.length)) return;
      url = URL.createObjectURL(
        new Blob([JSON.stringify({ drafts, versions }, null, 2)], {
          type: "application/json",
        }),
      );
      setArchive(url);
    }
    void read().catch(() => setError(true));
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [owner]);

  return (
    <main className="device-settings">
      <header>
        <Link href="/">
          <ArrowLeft size={16} /> Xulin Fu
        </Link>
        <Appearance admin />
        <a href="/api/auth/logout">
          <LogOut size={16} />
          {zh ? "退出" : "Sign out"}
        </a>
      </header>
      <h1 className="editorial">Flux</h1>
      <section>
        <div>
          <h2>{zh ? "设备授权" : "Device access"}</h2>
          <p>@{owner}</p>
        </div>
        <FluxDevices zh={zh} />
      </section>
      {archive && (
        <a download="studio-local-backup.json" href={archive}>
          <Download size={16} />
          {zh
            ? "导出此浏览器的历史草稿"
            : "Export legacy drafts on this browser"}
        </a>
      )}
      {error && (
        <p role="alert">
          {zh ? "无法读取此浏览器的旧草稿" : "Local draft storage unavailable"}
        </p>
      )}
    </main>
  );
}
