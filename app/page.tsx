import { AlbumShowcase } from "@/components/AlbumShowcase";
import { getPublicContent } from "@/lib/content";
import { HomeHero } from "@/components/HomeHero";
import { ProjectList } from "@/components/ProjectList";
import { getFeaturedProjects, getVisibleProjects } from "@/lib/projects";

export default function Home() {
  const featuredProjects = getFeaturedProjects().sort(
    (a, b) => Number(!!a.cover) - Number(!!b.cover),
  );
  const visibleProjects = getVisibleProjects();

  return (
    <>
      <HomeHero
        paper={visibleProjects.find(
          (p) => p.type === "Paper" && p.visibility === "public",
        )}
      />
      <div className="gallery-section">
        <AlbumShowcase projects={featuredProjects} />
      </div>
      <section className="page-shell research-section">
        <ProjectList
          home
          projects={visibleProjects}
          recent={getPublicContent("notes")
            .slice(0, 3)
            .map(({ meta }) => ({
              slug: meta.slug,
              title: meta.title,
              date: meta.updated || meta.date,
            }))}
        />
      </section>
    </>
  );
}
