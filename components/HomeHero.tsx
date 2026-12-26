"use client";
import { useLanguage } from "./LanguageProvider";
import { SplitText } from "./react-bits/SplitText";
import { ArrowUpRight, MoveRight, BookOpen } from "lucide-react";
import Link from "next/link";
import type { Project } from "@/data/projects";
import { projectHref } from "@/lib/project-routing";

export function HomeHero({ paper }: { paper?: Project }) {
  const { language, t } = useLanguage();
  const zh = language === "zh";
  return (
    <section className="home-hero page-shell">
      <div className="profile">
        <SplitText
          text="Xulin Fu."
          tag="h1"
          className="hero-name"
          splitType="words"
          delay={70}
        />
        <p className="hero-field reveal-in">{t("hero.field")}</p>
        <p className="hero-description reveal-in">{t("hero.tagline")}</p>
        <div className="hero-links reveal-in">
          <Link className="primary" href="/projects">
            {t("hero.explore")}
            <MoveRight size={17} />
          </Link>
          <Link className="quiet-link" href="/notes">
            <BookOpen size={17} />
            {zh ? "技术笔记" : "Notes"}
          </Link>
        </div>
      </div>
      {paper && (
        <Link
          href={projectHref(paper)}
          className="paper-stack"
          aria-label={paper.title}
        >
          <div className="paper-leaf" aria-hidden="true" />
          <div className="paper-leaf" aria-hidden="true" />
          <div className="paper-main">
            <div className="paper-line">
              <span>
                {paper.slug === "robust-humanoid-action-delay"
                  ? "ICGNC"
                  : "Paper"}{" "}
                {paper.year}
              </span>
              <span>{paper.status}</span>
            </div>
            <strong>
              {paper.slug === "robust-humanoid-action-delay"
                ? "Robust Humanoid Locomotion under Action Delay"
                : paper.title}
            </strong>
            <small>
              Xulin Fu
              {paper.slug === "robust-humanoid-action-delay" ? " et al." : ""}
            </small>
            {paper.cover ? (
              <div
                className="paper-figure"
                style={{
                  backgroundImage: "url(" + JSON.stringify(paper.cover) + ")",
                  ...(paper.coverFit === "contain" && {
                    backgroundSize: "contain",
                    backgroundPosition: "center",
                    backgroundRepeat: "no-repeat",
                  }),
                }}
              />
            ) : (
              <p>{paper.description}</p>
            )}
          </div>
          <span className="paper-tab">
            <ArrowUpRight size={19} />
          </span>
        </Link>
      )}
    </section>
  );
}
