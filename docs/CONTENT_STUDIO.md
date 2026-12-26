# Content Studio

Content Studio is the private, Git-backed editor for notes, projects, covers, images, and research videos.

## Production Login

Open:

```text
https://xulin-academic-portfolio.vercel.app/studio
```

Choose **Continue with GitHub**. The server validates the GitHub identity and only accepts the login configured by `GITHUB_ADMIN_LOGIN`.

Production saves use the GitHub Contents API to commit the generated MDX file to `main`. The connected Vercel project then rebuilds the public website. Content updates are not immediate; allow the deployment to finish.

## 写作与审阅

1. 打开 Studio，直接写标题和正文，或从「新建」选择笔记、论文、项目、复现或实验。默认写作模式无需 Markdown。选中文本用工具栏排版，底部可插入媒体。
2. 左侧搜索文档。改动保存在当前浏览器的本机草稿中，不跨设备，不建议在公共电脑保存。可下载 MDX 备份。新稿默认隐藏。要换设备续写，在线上点保存并等待部署完成，再在另一台设备登录打开。已公开文章改成隐藏再保存将会下架。
3. 点「发布设置」调整公开范围、摘要、标签、封面和首页展架。摘要为空会从正文截取，选择「仅摘要」前请确保摘要本身可公开。预览检查后再发布。遇到版本冲突先导出本机稿，刷新后手动合并。
4. 「新建」里可复制给 Agent 的要求，再导入 .mdx 或 .md。导入一律生成隐藏草稿。仅源码模式支持部分复杂 MDX，切换模式后请核对。命令行交稿见 [Agent 规范](../content/AGENTS.md)。
5. 外观选择保存在浏览器中。管理员可在 Studio 外观面板单独确认更改全站默认值。开发环境仅写 data/theme.json，生产环境会提交到 GitHub。

## Visibility

- `public`: visible in indexes and the detail page is available.
- `locked`: visible in indexes, but opens the Coming Soon prompt.
- `hidden`: excluded from public indexes and the rotating archive.

## Media

- Cover uploads set the project or note cover.
- Document image/video uploads insert an MDX component into the body.
- Files remain publicly accessible by URL even for hidden or locked posts. Production media uploads directly from the browser to Vercel Blob.
- External video embeds remain available for YouTube, Bilibili, or other hosted demos.

## Local Development

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:3000/studio`. Development mode trusts the local workspace and writes directly to `content/` and `public/media/`.

For a remote development server, bind to localhost and use an SSH tunnel:

```bash
npm run dev -- --hostname 127.0.0.1 --port 3000
ssh -L 3000:127.0.0.1:3000 USER@SERVER
```

## Required Vercel Variables

```text
NEXT_PUBLIC_SITE_URL
GITHUB_OAUTH_CLIENT_ID
GITHUB_OAUTH_CLIENT_SECRET
GITHUB_CONTENT_TOKEN
GITHUB_ADMIN_LOGIN
ADMIN_SESSION_SECRET
BLOB_READ_WRITE_TOKEN
```

Never commit these values or paste them into documents. Rotate the fine-grained GitHub token before it expires.
