import type { Project } from "@/data/projects";
import type { CSSProperties } from "react";

export const coverGradients = {
  mist: "linear-gradient(145deg,#7497c7,#33578a 46%,#101929)",
  antique: "linear-gradient(145deg,#cf9273,#914d38 50%,#311c1b)",
  iris: "linear-gradient(145deg,#9787ca,#584b8c 47%,#241e3a)",
  sage: "linear-gradient(145deg,#7ea9a5,#306665 46%,#112c30)",
  pearl: "linear-gradient(145deg,#959b9f,#4a505c 46%,#16181e)",
} as const;

export function defaultCoverTone(slug: string): keyof typeof coverGradients {
  const tones = Object.keys(coverGradients) as (keyof typeof coverGradients)[];
  const hash = Array.from(slug).reduce(
    (value, char) => (value * 31 + char.charCodeAt(0)) >>> 0,
    0,
  );
  return tones[hash % tones.length];
}

export function projectCoverStyle(project: Project): CSSProperties {
  if (project.cover && project.coverFit !== "contain") {
    const overlay =
      project.slug === "robust-humanoid-action-delay"
        ? "linear-gradient(180deg, rgba(4,6,10,0.45), rgba(4,6,10,0.04) 34%, rgba(4,6,10,0.93))"
        : "linear-gradient(180deg, rgba(0,0,0,0.4), transparent 40%,rgba(0,0,0,0.85))";

    return {
      backgroundImage: `${overlay}, url(${JSON.stringify(project.cover)})`,
      backgroundPosition: "center",
      backgroundSize: "cover",
    };
  }

  return {
    backgroundImage:
      coverGradients[project.coverTone || defaultCoverTone(project.slug)],
  };
}
