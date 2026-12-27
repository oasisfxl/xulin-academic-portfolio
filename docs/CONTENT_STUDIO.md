# Flux 设备管理

管理员入口：https://xulinfu.work/studio 。公开导航不提供登录入口。此页只用于设备授权、全站外观以及导出当前浏览器的旧草稿，不再提供网页编辑和上传。

GitHub OAuth 首页为 https://xulinfu.work，回调为 https://xulinfu.work/api/auth/github/callback 。只有指定管理员可登录。生产设备只能在正式环境配对。每台设备使用独立的一次性配对码；遗失设备时在此撤销。

请在 Flux 写作、发布或撤回，或按 [Agent 交稿规范](../content/AGENTS.md) 使用 CLI。网页编辑器旧草稿按浏览器与域名隔离，升级前应在原浏览器、原域名备份，不会自动迁移。仓库内的文章、媒体与 Flux 私稿分离。

## Visibility

- `public`: visible in indexes and the detail page is available.
- `locked`: visible in indexes, but opens the Coming Soon prompt.
- `hidden`: excluded from public indexes and the rotating archive.

## 访客互动

- 首页和列表共用网站点赞；公开项目和笔记的详情页各自计数。无需账号，点赞请求不带登录 Cookie。连点或长按触发连击，数字即时滚动，后台分批提交。
- 正式环境用现有 Private Blob 的独立 `flux/v1/applause/` 路径存放总数与近期防重复记录，不读写任何私稿。用每天、每页独立的网络地址摘要软限制重复计数（按 UTC 日，近 128 个网络各最多 100 万次，共用网络可能共享额度），不存储原始 IP。连击特效不受计数上限影响。
- 本地开发只在内存计数，重启会清空；预发布环境不向正式存储写入。减少动态效果时保留点赞、拖动与吸附，关闭粒子与抛掷。

## Required Vercel Variables

```text
GITHUB_OAUTH_CLIENT_ID
GITHUB_OAUTH_CLIENT_SECRET
GITHUB_CONTENT_TOKEN
GITHUB_ADMIN_LOGIN
ADMIN_SESSION_SECRET
BLOB_STORE_ID (Flux: Private Blob connection only)
```

Never commit these values or paste them into documents. Rotate the fine-grained GitHub token before it expires.
