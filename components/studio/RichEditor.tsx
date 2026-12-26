"use client";
import {
  MDXEditor,
  realmPlugin,
  translation$,
  type Translation,
  headingsPlugin,
  listsPlugin,
  quotePlugin,
  thematicBreakPlugin,
  tablePlugin,
  linkPlugin,
  linkDialogPlugin,
  imagePlugin,
  codeBlockPlugin,
  useCodeBlockEditorContext,
  useLexicalNodeRemove,
  useMdastNodeUpdater,
  type MdastJsx,
  type JsxEditorProps,
  type CodeBlockEditorProps,
  markdownShortcutPlugin,
  jsxPlugin,
  GenericJsxEditor,
  toolbarPlugin,
  UndoRedo,
  BlockTypeSelect,
  BoldItalicUnderlineToggles,
  ListsToggle,
  CreateLink,
  InsertTable,
  InsertCodeBlock,
  CodeToggle,
  Separator,
  type MDXEditorMethods,
  type JsxComponentDescriptor,
} from "@mdxeditor/editor";
import { useRef, useEffect, type RefObject } from "react";
import { Trash2 } from "lucide-react";
import { useLanguage } from "../LanguageProvider";
import "@mdxeditor/editor/style.css";

// Plain text cells avoid booting a full IDE for every command in a long lab log.
function CodeCell({ code, language, focusEmitter }: CodeBlockEditorProps) {
  const { setCode, setLanguage, parentEditor, lexicalNode } =
    useCodeBlockEditorContext();
  const field = useRef<HTMLTextAreaElement>(null);
  const zh = useLanguage().language === "zh";
  useEffect(() => {
    focusEmitter.subscribe(() => field.current?.focus());
  }, [focusEmitter]);
  const languages = [
    "text",
    "bash",
    "sh",
    "python",
    "cpp",
    "json",
    "yaml",
    "ts",
    "js",
    "html",
    "css",
  ];
  return (
    <div
      contentEditable={false}
      className="code-cell"
      onKeyDown={(e) => e.stopPropagation()}
    >
      <header>
        <select
          aria-label={zh ? "代码语言" : "Language"}
          value={language || ""}
          onChange={(e) => setLanguage(e.target.value)}
        >
          {!languages.includes(language) && (
            <option value={language || ""}>{language || "Code"}</option>
          )}
          {languages.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <button
          type="button"
          title={zh ? "删除代码块" : "Remove code"}
          onClick={() => parentEditor.update(() => lexicalNode.remove())}
        >
          <Trash2 size={15} />
        </button>
      </header>
      <textarea
        spellCheck={false}
        aria-label={zh ? "代码" : "Code"}
        rows={Math.min(22, code.split("\n").length + 1)}
        ref={field}
        value={code}
        onChange={(e) => setCode(e.target.value)}
      />
    </div>
  );
}
function MediaBlock({ mdastNode }: JsxEditorProps) {
  const zh = useLanguage().language === "zh";
  const update = useMdastNodeUpdater<MdastJsx>();
  const remove = useLexicalNodeRemove();
  const read = (key: string) => {
    const attr = mdastNode.attributes.find(
      (a) => a.type === "mdxJsxAttribute" && a.name === key,
    );
    return attr?.type === "mdxJsxAttribute" && typeof attr.value === "string"
      ? attr.value
      : "";
  };
  const src = read("src");
  return (
    <div
      className="media-cell"
      contentEditable={false}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {mdastNode.name === "Figure" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={read("alt")} />
      ) : mdastNode.name === "Video" ? (
        <video
          controls
          preload="metadata"
          src={src}
          poster={read("poster") || undefined}
        />
      ) : (
        <span>
          {read("title")} · {src}
        </span>
      )}
      <div>
        <input
          aria-label={zh ? "说明" : "Caption"}
          placeholder={zh ? "添加说明" : "Add a caption"}
          value={read("caption")}
          onChange={(e) =>
            update({
              attributes: [
                ...mdastNode.attributes.filter(
                  (a) => a.type !== "mdxJsxAttribute" || a.name !== "caption",
                ),
                {
                  type: "mdxJsxAttribute",
                  name: "caption",
                  value: e.target.value,
                },
              ],
            })
          }
        />
        <button title={zh ? "移除媒体" : "Remove media"} onClick={remove}>
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
}
const components: JsxComponentDescriptor[] = Object.entries({
  Figure: ["src", "alt", "caption", "width", "height"],
  Video: ["src", "poster", "caption"],
  ExternalVideo: ["src", "title", "caption"],
  Callout: ["type", "title"],
}).map(([name, props]) => ({
  name,
  kind: "flow",
  hasChildren: name === "Callout",
  Editor: name === "Callout" ? GenericJsxEditor : MediaBlock,
  props: props.map((name) => ({
    name,
    type: ["width", "height"].includes(name) ? "number" : "string",
  })),
}));
const labels: Record<string, string> = {
  "Insert Table": "插入表格",
  "Insert Code Block": "插入代码块",
  "Inline code format": "行内代码",
  "Table cell": "表格单元格",
  "Column menu": "列菜单",
  "Row menu": "行菜单",
  "Add a row": "添加行",
  "Add a column": "添加列",
  Undo: "撤销",
  Redo: "重做",
  Bold: "加粗",
  Italic: "斜体",
  Underline: "下划线",
  Paragraph: "正文",
  Quote: "引用",
  Blockquote: "引用",
  "Block type": "段落样式",
  "Insert table": "插入表格",
  "Insert code block": "插入代码块",
  "Create link": "插入链接",
  "Bulleted list": "无序列表",
  "Numbered list": "有序列表",
  "Check list": "任务列表",
  "Inline code": "行内代码",
  Save: "保存",
  Cancel: "取消",
  Title: "标题",
  Link: "链接",
  Edit: "编辑",
  Remove: "移除",
};
function translate(zh: boolean): Translation {
  return (_, label, values) => {
    const text = zh
      ? labels[label] || label.replace(/^Heading /, "标题 ")
      : label;
    return text.replace(/\{\{(\w+)\}\}/g, (match, key) =>
      String(values?.[key] ?? match),
    );
  };
}
const chinese = translate(true);
const english = translate(false);
// MDXEditor only reads its translation prop at mount. Keep the undo stack on locale changes.
const languagePlugin = realmPlugin<Translation>({
  update(realm, language) {
    if (language && realm.getValue(translation$) !== language)
      realm.pub(translation$, language);
  },
});

type Props = {
  editorRef: RefObject<MDXEditorMethods | null>;
  value: string;
  zh: boolean;
  onChange: (s: string) => void;
  onError: () => void;
  uploadImage: (file: File) => Promise<string>;
};
export default function RichEditor({
  editorRef,
  value,
  zh,
  onChange,
  onError,
  uploadImage,
}: Props) {
  return (
    <MDXEditor
      ref={editorRef}
      markdown={value}
      onChange={(v, initial) => {
        if (!initial) onChange(v);
      }}
      onError={onError}
      placeholder={zh ? "开始写作…" : "Start writing…"}
      contentEditableClassName="doc-prose rich-body"
      translation={zh ? chinese : english}
      plugins={[
        languagePlugin(zh ? chinese : english),
        headingsPlugin(),
        listsPlugin(),
        quotePlugin(),
        thematicBreakPlugin(),
        tablePlugin(),
        linkPlugin(),
        linkDialogPlugin(),
        imagePlugin({
          imageUploadHandler: uploadImage,
          disableImageResize: true,
        }),
        codeBlockPlugin({
          defaultCodeBlockLanguage: "text",
          codeBlockEditorDescriptors: [
            { priority: 1, match: () => true, Editor: CodeCell },
          ],
        }),
        jsxPlugin({ jsxComponentDescriptors: components }),
        markdownShortcutPlugin(),
        toolbarPlugin({
          toolbarContents: () => (
            <>
              <UndoRedo />
              <Separator />
              <BlockTypeSelect />
              <Separator />
              <BoldItalicUnderlineToggles />
              <CodeToggle />
              <Separator />
              <ListsToggle />
              <CreateLink />
              <InsertTable />
              <InsertCodeBlock />
            </>
          ),
        }),
      ]}
    />
  );
}
