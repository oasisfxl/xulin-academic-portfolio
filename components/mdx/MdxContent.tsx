import { Callout } from "@/components/mdx/Callout";
import { CodeBlock } from "@/components/mdx/CodeBlock";
import { ExternalVideo } from "@/components/mdx/ExternalVideo";
import { Figure } from "@/components/mdx/Figure";
import { Video } from "@/components/mdx/Video";
import { checkMarkup } from "@/lib/publication.mjs";
import { compileMDX } from "next-mdx-remote/rsc";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";

type MdxContentProps = {
  source: string;
  preview?: boolean;
};

// Server actions cannot depend on next/image's client manifest.
function PreviewFigure({
  src,
  alt,
  caption,
}: {
  src: string;
  alt?: string;
  caption?: string;
}) {
  return (
    <figure>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt || ""} />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
const components = {
  Callout,
  ExternalVideo,
  Figure,
  pre: CodeBlock,
  Video,
};

export async function MdxContent({ source, preview }: MdxContentProps) {
  const { content } = await compileMDX({
    source,
    components: preview
      ? { Callout, ExternalVideo, Figure: PreviewFigure, Video }
      : components,
    options: {
      mdxOptions: {
        remarkPlugins: [remarkGfm, checkMarkup],
        rehypePlugins: [rehypeSlug, rehypeAutolinkHeadings],
      },
    },
  });
  return <div className="doc-prose">{content}</div>;
}
