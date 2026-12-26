"use client";

import { ProjectCover } from "@/components/ProjectCover";
import type { Project } from "@/data/projects";
import { projectHref } from "@/lib/project-routing";
import { ArrowUpRight, LockKeyhole } from "lucide-react";
import Link from "next/link";

export function ProjectCard({
  project,
  index = 0,
  onLockedProject,
}: {
  project: Project;
  index?: number;
  onLockedProject: (project: Project) => void;
}) {
  const isPublic = project.visibility === "public";
  const links = isPublic
    ? Object.entries(project.links ?? {}).filter(
        (entry): entry is [string, string] => Boolean(entry[1]),
      )
    : [];
  return (
    <article className="research-row" aria-label={project.title}>
      <div className="row-meta">
        <span className="row-number">{String(index + 1).padStart(2, "0")}</span>
        <span>{project.year}</span>
        <span>{project.type}</span>
      </div>
      <div className="row-artwork" aria-hidden="true">
        <ProjectCover project={project} index={index} compact />
      </div>
      <div className="row-content">
        <span className="row-status">
          {!isPublic && <LockKeyhole size={11} />}
          {isPublic ? project.status : "Coming soon"}
        </span>
        <h3>
          {isPublic ? (
            <Link className="row-primary" href={projectHref(project)}>
              {project.title}
            </Link>
          ) : (
            <button
              className="row-primary text-left"
              type="button"
              onClick={() => onLockedProject(project)}
            >
              {project.title}
            </button>
          )}
        </h3>
        {project.subtitle && <p className="row-subtitle">{project.subtitle}</p>}
        <p className="row-description">{project.description}</p>
        <div className="row-bottom">
          <div className="row-tags">
            {project.tags.map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </div>
          {links.length > 0 && (
            <div className="row-links">
              {links.map(([label, href]) => (
                <a
                  key={label}
                  href={href}
                  target={href.startsWith("http") ? "_blank" : undefined}
                  rel={href.startsWith("http") ? "noreferrer" : undefined}
                >
                  {label}
                  <ArrowUpRight size={12} />
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
      <ArrowUpRight className="row-arrow" size={21} aria-hidden="true" />
    </article>
  );
}
