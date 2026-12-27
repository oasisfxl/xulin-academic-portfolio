# Content Studio

Content Studio is the private, Git-backed editor for notes, projects, covers, images, and research videos.

## Production Login

Open:

```text
https://xulinfu.work/studio
```

The GitHub OAuth app uses `https://xulinfu.work` as its homepage and
`https://xulinfu.work/api/auth/github/callback` as the authorization callback.
Only login entry points on the original Vercel domain redirect to this host.
Existing device clients may still use the old API without a redirect.

Choose **Continue with GitHub**. The server validates the GitHub identity and only accepts the login configured by `GITHUB_ADMIN_LOGIN`.

Production saves use the GitHub Contents API to commit the generated MDX file to `main`. The connected Vercel project then rebuilds the public website. Content updates are not immediate; allow the deployment to finish.

## Flux 配对与私稿

只在 Production 连接 Private Blob（前缀 BLOB），由 Vercel 提供 BLOB_STORE_ID 和短期 OIDC 身份。不要手填 OIDC 令牌；不要把公开上传密钥用于 Flux。建议在存储的 Projects 面板取消 Preview 对这个私有库的访问。访问策略或连接变更后重新部署，并检查旧部署的保护设置。

登录正式站 Studio，工具栏「连接 Flux」分别添加设备。配对码 10 分钟内一次有效，设备授权 90 天，可在这里撤销。不要分享配对码。连接后需在应用中另行确认开启私稿同步。同步的正文和附件不写 Git，未启用端到端加密；授权设备和存储管理员可以读取。只有单独确认公开发布才会提交到网站。撤回不清除 Git 历史、旧部署或缓存。

## 写作与审阅

1. 打开 Studio，直接写标题和正文，或从「新建」选择笔记、论文、项目、复现或实验。默认写作模式无需 Markdown。选中文本用工具栏排版，底部可插入媒体。
2. 左侧搜索文档。改动保存在当前浏览器的本机草稿中，不跨设备，不建议在公共电脑保存。可下载 MDX 备份。新稿默认隐藏。要换设备续写，在线上点保存并等待部署完成，再在另一台设备登录打开。已公开文章改成隐藏再保存将会下架。
3. 点「发布设置」调整公开范围、摘要、标签、封面和首页展架。摘要为空会从正文截取，选择「仅摘要」前请确保摘要本身可公开。预览检查后再发布。遇到版本冲突先导出本机稿，刷新后手动合并。
4. 「新建 → Agent 交稿」可生成直达网站的交稿指令，不需要手动导入。已有 .mdx 或 .md 仍可导入，导入一律生成隐藏草稿。仅源码模式支持部分复杂 MDX，切换模式后请核对。命令行交稿见 [Agent 规范](../content/AGENTS.md)。
5. 外观选择保存在浏览器中。管理员可在 Studio 外观面板单独确认更改全站默认值。开发环境仅写 data/theme.json，生产环境会提交到 GitHub。

### 长文与备份

- 「新建」可以选研究模板或空白文档。复现模板包含命令区和基线对照表。文档库支持搜索正文，右上角大纲可在写作、源码或预览中定位章节。「专注写作」会收起两侧面板和桌宠，写作时突出光标所在的段落，按 Esc 退出。
- 草稿保存在本机浏览器。停笔约 12 秒或切换文档时会尝试记录有变化的标题和正文。点击相机或按 `⌘S` / `Ctrl+S` 主动记录快照，**不会提交或发布**。每篇最多保留 12 个自动快照、12 个主动或保护性快照。历史面板可以预览、恢复，恢复前先备份当前文字，不改变现有的发布设置。清除浏览器数据会丢失草稿和历史，重要文档请导出备份。
- 点「保存」或「发布」后先核对摘要、可见性、文档路径、首页展架和写入位置。确认后才写入仓库。不要在多个标签页同时编辑同一文档。

### 从普通聊天整理学习笔记

「新建 → Agent 交稿 → 纯聊天」中选填学习范围，复制指令发给原对话。复制模型回复的 Markdown 代码块，回到「新建 → 粘贴 Markdown → 新建隐藏草稿」。可自动识别 YAML 中的标题、摘要、标签；无文件头时也可使用一级标题。代码块里的命令保留原格式。粘贴不会提交或发布，检查后再通过发布设置保存。无需生成文件或向聊天模型提供网站权限。

### 让当前 Agent 直接交稿

在「新建 → Agent 交稿」选阶段记录或正式总结、文档类型、范围和公开程度。可写「使用论文第 4 页 Fig. 2 的方法图，保留图例」，不填则用渐变封面。若隐藏稿或仅摘要稿需要图片，可单独勾选授权该封面公开；否则交稿指令要求 Agent 先停下确认。复制后，粘贴到**已有工作上下文、可操作工具的对话**。复制本身不提交、不传输当前草稿，也不授予权限。Agent 需要能访问原始论文或所选图片；没有工具和权限的纯聊天模型不能替你提交。

- 已登录正式 Studio 的浏览器 Agent 可以通过界面提交。终端 Agent 需要 Node、Git 身份以及对本仓库的 SSH 写权限，不需要 Vercel 或 GitHub API 令牌。使用 `npm ci` 安装依赖、`npm run agent:publish -- --help` 查看格式。只新增，不更新已有文章。
- 正文通过标准输入传递，工具先校验 MDX 和元数据。带 `--submit hidden`、`--submit locked` 或 `--submit public` 才提交，必须与输入一致。指定封面时用 `--cover /绝对路径/图.png`。非公开全文的附件仍可经链接访问，获得单独授权后才加 `--allow-public-cover`。图像文件不超过 25 MB，转为 WebP 并保留比例。
- 命令行工具只在临时裸仓库中从远端 main 创建一次普通提交，结束清理，不改当前工作区。网站内容仍需保存在 GitHub 仓库中，日后拉取网站源码时会同步到该副本。不要把不允许入库的内容写进隐藏稿。
- 提交成功不代表已上线。等待 Vercel 部署后，在已登录的 Studio 用返回的链接查看隐藏稿；仅摘要稿核对索引，全文公开稿核对详情页。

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
GITHUB_OAUTH_CLIENT_ID
GITHUB_OAUTH_CLIENT_SECRET
GITHUB_CONTENT_TOKEN
GITHUB_ADMIN_LOGIN
ADMIN_SESSION_SECRET
BLOB_STORE_ID (Flux: Private Blob connection only)
BLOB_READ_WRITE_TOKEN (legacy public uploads only, if configured)
```

Never commit these values or paste them into documents. Rotate the fine-grained GitHub token before it expires.
