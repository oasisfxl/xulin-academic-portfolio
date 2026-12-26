"use client";

import { Perch } from "./companions/Perch";
import { ComingSoonModal } from "@/components/ComingSoonModal";
import { ProjectCard } from "@/components/ProjectCard";
import { Project } from "@/data/projects";
import { useLanguage } from "./LanguageProvider";
import Link from "next/link";
import { ArrowUpRight, Search } from "lucide-react";
import { useState } from "react";

type ProjectListProps = {
  projects: Project[];
  home?: boolean;
  recent?: { slug: string; title: string; date?: string }[];
};

export function ProjectList({ projects, home, recent }: ProjectListProps) {
  const [lockedProject, setLockedProject] = useState<Project | undefined>();

  const zh = useLanguage().language === "zh";
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const filters = [
    ["all", zh ? "全部" : "All"],
    ["Paper", zh ? "论文" : "Papers"],
    ["project", zh ? "项目" : "Projects"],
    ["Note", zh ? "笔记" : "Notes"],
  ];
  const tabs = filters.filter(
    ([f]) =>
      f === "all" ||
      projects.some(
        (p) =>
          f === p.type ||
          (f === "project" && !["Paper", "Note"].includes(p.type)),
      ),
  );
  const results = projects.filter(
    (p) =>
      (type === "all" ||
        p.type === type ||
        (type === "project" && !["Note", "Paper"].includes(p.type))) &&
      [p.title, p.subtitle, p.year, p.type, p.description, ...p.tags]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <>
      {home && !!recent?.length && (
        <section className="recent">
          <Perch seat="recent" />
          <h2>{zh ? "近期笔记" : "Recent notes"}</h2>
          <div>
            {recent.map((n) => (
              <Link key={n.slug} href={"/notes/" + n.slug}>
                <time>{n.date}</time>
                <span>{n.title}</span>
                <ArrowUpRight size={18} />
              </Link>
            ))}
          </div>
        </section>
      )}
      {home && <h2>{zh ? "研究索引" : "Research index"}</h2>}
      {projects.length > 1 && (
        <div className="filter-bar">
          {tabs.length > 2 && (
            <div className="segments">
              {tabs.map(([value, label]) => (
                <button
                  key={value}
                  aria-pressed={type === value}
                  onClick={() => setType(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          <label className="find">
            <Search size={16} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={zh ? "搜索标题、标签或摘要" : "Search research"}
              type="search"
            />
          </label>
        </div>
      )}
      {!results.length && (
        <p className="py-10">{zh ? "暂无匹配结果" : "No results found."}</p>
      )}
      <div className="research-list">
        {results.map((project, index) => (
          <ProjectCard
            key={project.slug}
            project={project}
            index={index}
            onLockedProject={setLockedProject}
          />
        ))}
      </div>
      <ComingSoonModal
        open={Boolean(lockedProject)}
        projectTitle={lockedProject?.title}
        onClose={() => setLockedProject(undefined)}
      />
    </>
  );
}
