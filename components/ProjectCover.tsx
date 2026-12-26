import type { Project } from "@/data/projects";
import { projectCoverStyle } from "@/lib/covers";

export function ProjectCover({
  project,
  index = 0,
  compact = false,
}: {
  project: Project;
  index?: number;
  compact?: boolean;
}) {
  return (
    <div
      className={`project-cover ${compact ? "project-cover--compact" : ""} ${project.cover ? "project-cover--image" : ""}`}
      style={projectCoverStyle(project)}
    >
      <div className="cover-meta">
        <span>{String(index + 1).padStart(2, "0")}</span>
        <span>
          {project.type} / {project.year}
        </span>
      </div>
      {project.cover && project.coverFit === "contain" && (
        <div
          className="cover-figure"
          style={{
            backgroundImage: "url(" + JSON.stringify(project.cover) + ")",
          }}
          aria-hidden="true"
        />
      )}
      {!project.cover && (
        <span className="cover-monogram editorial" aria-hidden="true">
          {project.title.startsWith("SIEVE")
            ? "S"
            : project.type === "Note"
              ? "N"
              : project.title.charAt(0)}
        </span>
      )}
      <div className="cover-bottom">
        {project.visibility === "locked" && (
          <span className="cover-availability">Coming soon</span>
        )}
        <span className="cover-title">
          {project.slug === "robust-humanoid-action-delay"
            ? "Robust Humanoid Locomotion"
            : project.title}
        </span>
      </div>
    </div>
  );
}
