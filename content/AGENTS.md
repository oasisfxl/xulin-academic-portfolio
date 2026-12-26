# 网站交稿规范

- 在仓库根目录执行 `npm run new:paper -- my-slug`、`npm run new:note -- my-slug` 或 `npm run new:project-doc -- my-slug`。已有文档先读原文，不覆盖同名文件。笔记位于 content/notes，论文和项目位于 content/projects。新文件使用全站唯一的小写英文数字连字符 slug。
- 初稿 visibility: hidden、featured: false。用户明确要求后才公开、上展架或推送。不要将密钥、未获许可的论文或敏感媒体写进仓库。hidden 仅控制前台展示，附件链接可能公开。
- 保留 YAML 元数据，摘要仅引用可公开信息。论文写清问题、方法、实验条件、基线、数据口径、局限及原文出处。分清仿真、实机和未验证结果，不编造数据或链接。笔记用带引号的 date 和 updated，项目使用带引号的 year 和 status。
- 二级标题分节，代码围栏标注语言。组件见 CONTENT_GUIDE.md。禁止脚本、JS 表达式和 import。文末运行 `npm run content:check`，告知用户文件路径及检查结果。也可以交付单个 .mdx 文件，由作者在 Studio 导入并审阅。
