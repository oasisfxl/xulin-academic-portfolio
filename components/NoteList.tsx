"use client";

import { ComingSoonModal } from "@/components/ComingSoonModal";
import { useLanguage } from "@/components/LanguageProvider";
import type { ContentDocument } from "@/lib/content";
import { coverGradients, defaultCoverTone } from "@/lib/covers";
import { ArrowUpRight, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

export function NoteList({
  notes,
}: {
  notes: Pick<ContentDocument, "meta">[];
}) {
  const { language } = useLanguage();
  const [locked, setLocked] = useState<string | undefined>();
  const [query, setQuery] = useState("");
  const results = notes.filter(({ meta }) =>
    [meta.title, meta.summary, ...meta.tags]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <label className="find">
        <Search size={16} />
        <input
          type="search"
          placeholder={language === "zh" ? "搜索笔记" : "Search notes"}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {!results.length && (
        <p className="py-10">
          {language === "zh" ? "暂无匹配结果" : "No notes found."}
        </p>
      )}
      <div className="research-list notes-list">
        {results.map(({ meta }, index) => (
          <article className="research-row" key={meta.slug}>
            <div className="row-meta">
              <span className="row-number">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span>{meta.date || meta.year}</span>
              <span>{language === "zh" ? "笔记" : "Note"}</span>
            </div>
            <div
              className="row-artwork note-artwork"
              aria-hidden="true"
              style={
                meta.cover
                  ? {
                      backgroundImage: `url(${JSON.stringify(meta.cover)})`,
                      ...(meta.coverFit === "contain" && {
                        backgroundSize: "contain",
                        backgroundRepeat: "no-repeat",
                        backgroundColor: "#fff",
                      }),
                    }
                  : {
                      backgroundImage:
                        coverGradients[
                          meta.coverTone || defaultCoverTone(meta.slug)
                        ],
                    }
              }
            >
              {!meta.cover && <span className="editorial">N.</span>}
            </div>
            <div className="row-content">
              <span className="row-status">
                {meta.visibility !== "public"
                  ? "Coming soon"
                  : meta.updated
                    ? `${language === "zh" ? "更新于" : "Updated"} ${meta.updated}`
                    : "Field notes"}
              </span>
              <h2>
                {meta.visibility === "public" ? (
                  <Link className="row-primary" href={`/notes/${meta.slug}`}>
                    {meta.title}
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="row-primary text-left"
                    onClick={() => setLocked(meta.title)}
                  >
                    {meta.title}
                  </button>
                )}
              </h2>
              {meta.subtitle && <p className="row-subtitle">{meta.subtitle}</p>}
              <p className="row-description">{meta.summary}</p>
              <div className="row-tags">
                {meta.tags.map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
              </div>
            </div>
            <ArrowUpRight className="row-arrow" size={21} aria-hidden="true" />
          </article>
        ))}
      </div>
      <ComingSoonModal
        open={Boolean(locked)}
        projectTitle={locked}
        onClose={() => setLocked(undefined)}
      />
    </>
  );
}
