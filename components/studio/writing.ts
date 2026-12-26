import { fromMarkdown } from "mdast-util-from-markdown";
import { toString } from "mdast-util-to-string";
import type { Project } from "@/data/projects";
import { createDraft, excerpt } from "./draft";

export type Section = { title: string; depth: number; offset: number };
export type EditorMode = "rich" | "source" | "preview";

export function inspectDraft(text: string) {
  const sections: Section[] = [];
  let code = 0;
  const tree = fromMarkdown(text);
  for (const block of tree.children) {
    if (block.type === "heading") {
      sections.push({
        title: toString(block),
        depth: block.depth,
        offset: block.position?.start.offset ?? 0,
      });
    }
    if (block.type === "code") code++;
  }
  const prose = tree.children
    .filter((block) => block.type !== "code" && block.type !== "html")
    .map((node) => toString(node))
    .join(" ");
  const units =
    prose.match(
      /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{Script=Latin}\d]+/gu,
    )?.length ?? 0;
  return {
    sections,
    summary: excerpt(text, tree),
    code,
    minutes: Math.ceil(units / 260 + code / 3),
    chars: text.replace(/\s/g, "").length,
  };
}

const plans: Record<Project["type"], [string, string][]> = {
  Note: [
    ["核心问题", "Question"],
    ["要点", "Key ideas"],
    ["例子与推导", "Examples and derivation"],
    ["开放问题", "Open questions"],
    ["参考资料", "References"],
  ],
  Paper: [
    ["论文信息", "Citation"],
    ["研究问题", "Research question"],
    ["方法", "Method"],
    ["实验设置", "Experimental setup"],
    ["结果与消融", "Results and ablations"],
    ["局限与启发", "Limitations and takeaways"],
  ],
  Reproduction: [
    ["复现目标", "Objective"],
    ["代码版本与环境", "Revision and environment"],
    ["数据准备", "Data preparation"],
    ["运行命令", "Commands"],
    ["指标与原文对照", "Results vs. reference"],
    ["问题与修复", "Issues and fixes"],
  ],
  Project: [
    ["背景与目标", "Motivation"],
    ["系统设计", "System design"],
    ["实现", "Implementation"],
    ["演示", "Demo"],
    ["评估与局限", "Evaluation and limitations"],
  ],
  Experiment: [
    ["假设", "Hypothesis"],
    ["对照组与变量", "Controls and variables"],
    ["实验步骤", "Procedure"],
    ["观察与数据", "Observations"],
    ["结论与下一步", "Conclusion and next steps"],
  ],
};

export function startDocument(
  type: Project["type"],
  zh: boolean,
  structured: boolean,
) {
  const draft = createDraft(type);
  if (structured)
    draft.body = plans[type]
      .map(([cn, en]) => {
        const heading = "## " + (zh ? cn : en);
        if (cn === "运行命令")
          return heading + "\n\n\x60\x60\x60bash\n\n\x60\x60\x60";
        if (cn === "指标与原文对照" || cn === "观察与数据")
          return (
            heading +
            "\n\n" +
            (zh
              ? "| 指标 | 基线 | 实测 |"
              : "| Metric | Baseline | Observed |") +
            "\n| --- | --- | --- |\n| | | |"
          );
        return heading;
      })
      .join("\n\n");
  return draft;
}
