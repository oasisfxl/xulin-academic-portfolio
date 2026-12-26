// Studio, imported documents and the CLI all use the same MDX subset.
const allowed = {
  Video: ["src", "poster", "caption"],
  ExternalVideo: ["src", "title", "caption"],
  Figure: ["src", "alt", "width", "height", "caption"],
  Callout: ["type", "title"],
  br: [],
  u: [],
  sub: [],
  sup: [],
  kbd: [],
  mark: [],
  details: ["open"],
  summary: [],
  img: ["src", "alt", "width", "height", "title"],
};
export function safeUrl(value) {
  if (!value) return true;
  return (
    typeof value === "string" &&
    /^(https?:\/\/|\/(?!\/)|#|mailto:|\.\.?\/)/i.test(value) &&
    !/[\x00-\x1f\\]/.test(value)
  );
}
export function checkMarkup() {
  return function visit(node) {
    const fail = (info) => {
      throw Error("Line " + (node.position?.start.line || 1) + ": " + info);
    };
    if (node.url && !safeUrl(node.url)) fail("Invalid link or media URL");
    if (node.type.startsWith("mdx")) {
      if (
        !["mdxJsxFlowElement", "mdxJsxTextElement"].includes(node.type) ||
        !Object.hasOwn(allowed, node.name)
      )
        fail("Unsupported MDX: " + (node.name || node.type));
      for (const attr of node.attributes) {
        if (!allowed[node.name].includes(attr.name))
          fail("Unsupported attribute: " + attr.name);
        if (
          attr.value &&
          typeof attr.value !== "string" &&
          !(
            ["width", "height"].includes(attr.name) &&
            /^\d+$/.test(attr.value.value)
          )
        )
          fail("Unsupported expression");
        if (["src", "poster"].includes(attr.name) && !safeUrl(attr.value))
          fail("Invalid source URL");
      }
      if (["Video", "ExternalVideo", "Figure", "img"].includes(node.name)) {
        const url = node.attributes.find((a) => a.name === "src")?.value;
        if (!url || !/^(https:\/\/|\/(?!\/))/.test(url))
          fail("Missing or invalid media URL");
        if (node.name === "ExternalVideo" && !/^https:\/\//.test(url))
          fail("HTTPS embed URL required");
      }
    }
    node.children?.forEach(visit);
  };
}
