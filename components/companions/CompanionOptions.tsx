"use client";

import { Check, ChevronDown, RotateCcw } from "lucide-react";
import { useState } from "react";
import { useLanguage } from "../LanguageProvider";
import { useCompanions, Sprite } from "./Companions";
import { defaults, names } from "./positions";

export function CompanionOptions() {
  const zh = useLanguage().language === "zh";
  const { prefs, change, toggle } = useCompanions();
  const [open, setOpen] = useState(false);
  const title = zh ? "桌宠" : "Companions";
  return (
    <section className="companion-settings">
      <div className="toggle-line">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {title}
          <ChevronDown size={15} />
        </button>
        <input
          type="checkbox"
          aria-label={zh ? "显示桌宠" : "Show companions"}
          checked={prefs.visible}
          onChange={(e) => change({ visible: e.target.checked })}
        />
      </div>
      {open && (
        <>
          <div className="companion-picker">
            {names.map((name) => {
              const enabled = prefs.enabled.includes(name);
              return (
                <button
                  type="button"
                  key={name}
                  aria-pressed={enabled && prefs.visible}
                  onClick={() => toggle(name)}
                >
                  <Sprite name={name} />
                  {name}
                  {enabled && prefs.visible && <Check size={12} />}
                </button>
              );
            })}
          </div>
          <label className="toggle-line">
            {zh ? "目录陪读" : "Reading companion"}
            <select
              className="reader-picker"
              value={
                prefs.reader !== "auto" && prefs.enabled.includes(prefs.reader)
                  ? prefs.reader
                  : "auto"
              }
              onChange={(e) =>
                change({ reader: e.target.value as typeof prefs.reader })
              }
            >
              <option value="auto">
                {zh ? "按文章自动选择" : "Auto by article"}
              </option>
              {prefs.enabled.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          {(["size", "activity"] as const).map((key) => {
            const label =
              key === "size"
                ? zh
                  ? "大小"
                  : "Size"
                : zh
                  ? "活跃度"
                  : "Activity";
            const options =
              key === "size"
                ? zh
                  ? ["小", "中", "大"]
                  : ["Small", "Medium", "Large"]
                : zh
                  ? ["静止", "悠闲", "活泼"]
                  : ["Still", "Calm", "Lively"];
            return (
              <div key={key}>
                <h3>{label}</h3>
                <div className="segments" role="group" aria-label={label}>
                  {options.map((opt, i) => (
                    <button
                      key={i}
                      type="button"
                      aria-pressed={prefs[key] === i}
                      onClick={() => change({ [key]: i })}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
          <div className="companion-credits">
            <button
              type="button"
              onClick={() =>
                change({
                  home: {},
                  library: {},
                  free: {},
                  studio: {},
                  reading: defaults.reading,
                })
              }
            >
              <RotateCcw size={13} />
              {zh ? "重置位置" : "Reset positions"}
            </button>
            <a target="_blank" rel="noreferrer" href="/companions.txt">
              {zh ? "角色署名" : "Credits"}
            </a>
          </div>
        </>
      )}
    </section>
  );
}
