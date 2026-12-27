const owner = "oasisfxl";
const repository = "xulin-academic-portfolio";
const branch = "main";

export class Conflict extends Error {}

function headers() {
  const token = process.env.GITHUB_CONTENT_TOKEN;
  if (!token) throw new Error("GITHUB_CONTENT_TOKEN is not configured.");
  return {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

function endpoint(filePath: string) {
  return `https://api.github.com/repos/${owner}/${repository}/contents/${filePath
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}

export async function writeRepositoryFile(
  filePath: string,
  source: string,
  message: string,
  sha: string | null,
) {
  const requestHeaders = headers();
  const response = await fetch(endpoint(filePath), {
    method: "PUT",
    headers: requestHeaders,
    body: JSON.stringify({
      branch,
      message,
      content: Buffer.from(source, "utf8").toString("base64"),
      ...(sha ? { sha } : {}),
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    if ([409, 422].includes(response.status)) throw new Conflict();
    throw new Error("GitHub publish failed: " + response.status);
  }
  return (await response.json()).content.sha as string;
}

export async function readRepositoryFile(filePath: string) {
  const response = await fetch(endpoint(filePath) + "?ref=" + branch, {
    headers: headers(),
    cache: "no-store",
  });
  if (response.status === 404) return null;
  if (!response.ok) throw Error("Could not read repository");
  const item = await response.json();
  if (item.type !== "file" || item.encoding !== "base64" || !item.content)
    throw Error("Unsupported source");
  return {
    source: Buffer.from(item.content, "base64").toString("utf8"),
    revision: item.sha as string,
  };
}
