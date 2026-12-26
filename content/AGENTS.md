# 网站交稿规范

## 用户要求直接交稿时

仅当本轮用户明确授权直接交稿且指定可见性，优先走此流程，不要在研究目录生成 Markdown 文件。无权提交、素材缺失或无法确认是否已提交时停下说明，不要重复推送。

1. 按工作上下文整理稿件，遵循下方事实和隐私要求。使用用户指定的图，先核对图号和文字说明，必要时只将图提取到临时目录。隐藏和锁定均不能保护附件。
2. 在网站仓库运行 `npm run agent:publish -- --help`。将正文和元数据以单个 JSON 对象通过 stdin 传给 `npm run agent:publish --`，需要时带 `--cover` 和图片绝对路径。检查校验结果。不要使用命令行参数传正文或凭据。
3. 校验成功后仅对同一内容和相同封面选项加 `--submit hidden|locked|public`（三选一，严格匹配授权）。不要上传其他文件，不用 git add 或另行推送。非公开稿上传封面需用户单独明确允许图片公开，再加 `--allow-public-cover`。
4. 等待部署后检查返回的网址、标题、封面和可见性。没有后台登录时不能谎称已核实隐藏稿；返回提交号、Studio 链接及实际验证状态。清理本次临时材料。

## 手工编辑或没有直接交稿授权时

- 在仓库根目录执行 `npm run new:paper -- my-slug`、`npm run new:note -- my-slug` 或 `npm run new:project-doc -- my-slug`。已有文档先读原文，不覆盖同名文件。笔记位于 content/notes，论文和项目位于 content/projects。新文件使用全站唯一的小写英文数字连字符 slug。
- 初稿 visibility: hidden、featured: false。用户明确要求后才公开、上展架或推送。不要将密钥、未获许可的论文或敏感媒体写进仓库。hidden 仅控制前台展示，附件链接可能公开。
- 保留 YAML 元数据，摘要仅引用可公开信息。论文写清问题、方法、实验条件、基线、数据口径、局限及原文出处。分清仿真、实机和未验证结果，不编造数据或链接。笔记用带引号的 date 和 updated，项目使用带引号的 year 和 status。
- 二级标题分节，代码围栏标注语言。组件见 CONTENT_GUIDE.md。禁止脚本、JS 表达式和 import。文末运行 `npm run content:check`，告知用户文件路径及检查结果。也可以交付单个 .mdx 文件，由作者在 Studio 导入并审阅。
