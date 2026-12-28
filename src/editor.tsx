import { useEffect, useRef } from "react";
import { Compartment, EditorState } from "@codemirror/state";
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
import {
  color as vendorColors,
  oneDarkHighlightStyle,
} from "@codemirror/theme-one-dark";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import type { ResolvedTheme } from "./theme";

// Reuse CodeMirror's documented tag specifications, not its vendor palette.
// Every syntax role reads the shared theme, in either appearance.
const syntaxColors: Record<string, string> = {
  [vendorColors.violet]: "accent",
  [vendorColors.coral]: "text",
  [vendorColors.malibu]: "link",
  [vendorColors.whiskey]: "warning",
  [vendorColors.ivory]: "text",
  [vendorColors.chalky]: "warning",
  [vendorColors.cyan]: "link",
  [vendorColors.stone]: "muted",
  [vendorColors.sage]: "accent",
  [vendorColors.invalid]: "danger",
};
const semanticHighlight = HighlightStyle.define(
  oneDarkHighlightStyle.specs.map((spec) => {
    if (typeof spec.color !== "string") return spec;
    const role = syntaxColors[spec.color] || "text";
    return {
      ...spec,
      color: "var(--mate-" + role + ")",
      ...(spec.color === vendorColors.violet ? { fontWeight: "600" } : {}),
    };
  }),
);

function editorTheme(theme: ResolvedTheme) {
  return [
    syntaxHighlighting(semanticHighlight),
    EditorView.theme(
      {
        "&": {
          height: "100%",
          fontSize: "13px",
          color: "var(--mate-text)",
          backgroundColor: "var(--mate-surface)",
        },
        ".cm-scroller": {
          fontFamily: "var(--mate-mono)",
          lineHeight: "1.8",
        },
        ".cm-gutters": {
          backgroundColor: "var(--mate-surface)",
          color: "var(--mate-muted)",
          border: "none",
        },
        ".cm-activeLine, .cm-activeLineGutter": {
          backgroundColor: "var(--mate-raised)",
        },
        ".cm-content": {
          padding: "20px 0",
          caretColor: "var(--mate-accent)",
        },
        ".cm-line": { padding: "0 12px" },
        ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--mate-accent)" },
        "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection":
          {
            backgroundColor: "var(--mate-selection)",
          },
        ".cm-matchingBracket, .cm-nonmatchingBracket": {
          backgroundColor: "var(--mate-info-soft)",
          outline: "1px solid var(--mate-link)",
        },
      },
      { dark: theme === "dark" },
    ),
  ];
}
export function Editor({
  path,
  content,
  theme,
  onChange,
  onSave,
}: {
  path: string;
  content: string;
  theme: ResolvedTheme;
  onChange: (v: string) => void;
  onSave: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const themeCompartment = useRef(new Compartment());
  const currentTheme = useRef(theme);
  currentTheme.current = theme;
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
    const state = EditorState.create({
      doc: content,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        drawSelection(),
        history(),
        themeCompartment.current.of(editorTheme(currentTheme.current)),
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
    viewRef.current = view;
    return () => {
      viewRef.current = null;
      view.destroy();
    };
    // Each path change remounts the editor; subsequent keystrokes remain inside CodeMirror.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
  useEffect(() => {
    viewRef.current?.dispatch({
      effects: themeCompartment.current.reconfigure(editorTheme(theme)),
    });
  }, [theme]);
  return <div className="editor-host" ref={host} />;
}
