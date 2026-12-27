import { useEffect, useRef } from "react";
import { EditorState } from "@codemirror/state";
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  drawSelection,
} from "@codemirror/view";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import { javascript } from "@codemirror/lang-javascript";
import { markdown } from "@codemirror/lang-markdown";
import { json } from "@codemirror/lang-json";
import { oneDark } from "@codemirror/theme-one-dark";
export function Editor({
  path,
  content,
  onChange,
  onSave,
}: {
  path: string;
  content: string;
  onChange: (v: string) => void;
  onSave: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const current = useRef({ onChange, onSave });
  current.current = { onChange, onSave };
  useEffect(() => {
    if (!host.current) return;
    const lang = path.endsWith(".json")
      ? json()
      : path.endsWith(".md")
        ? markdown()
        : /\.[jt]sx?$/.test(path)
          ? javascript({
              typescript: /\.tsx?$/.test(path),
              jsx: path.endsWith("x"),
            })
          : [];
    const theme = EditorView.theme(
      {
        "&": { height: "100%", fontSize: "13px", backgroundColor: "#151d20" },
        ".cm-scroller": {
          fontFamily: '"Cascadia Code", "SFMono-Regular", Consolas, monospace',
          lineHeight: "1.8",
        },
        ".cm-gutters": {
          backgroundColor: "#151d20",
          color: "#74818a",
          border: "none",
        },
        ".cm-activeLine": { backgroundColor: "#202b2f" },
        ".cm-content": { padding: "20px 0" },
        ".cm-line": { padding: "0 12px" },
        ".cm-activeLineGutter": { backgroundColor: "#202b2f" },
      },
      { dark: true },
    );
    const state = EditorState.create({
      doc: content,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        drawSelection(),
        history(),
        oneDark,
        theme,
        lang,
        keymap.of([
          {
            key: "Mod-s",
            run: () => {
              current.current.onSave();
              return true;
            },
          },
          indentWithTab,
          ...defaultKeymap,
          ...historyKeymap,
        ]),
        EditorView.updateListener.of((u) => {
          if (u.docChanged) current.current.onChange(u.state.doc.toString());
        }),
        EditorView.contentAttributes.of({ "aria-label": "Code editor" }),
      ],
    });
    const view = new EditorView({ state, parent: host.current });
    return () => view.destroy();
    // Each path change remounts the editor; subsequent keystrokes remain inside CodeMirror.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
  return <div className="editor-host" ref={host} />;
}
