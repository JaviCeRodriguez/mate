import { useEffect, useId, useRef, useState } from "react";
import type { ResolvedTheme } from "./theme";

let renderQueue = Promise.resolve();
const documentFor = (svg: string) =>
  `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'; base-uri 'none'"><style>html,body{margin:0;width:100%;height:100%;overflow:auto;background:transparent}svg{display:block;max-width:none;width:100%;height:100%;min-height:100%}</style></head><body>${svg}</body></html>`;

export default function MermaidDiagram({
  source,
  theme,
}: {
  source: string;
  theme: ResolvedTheme;
}) {
  const id = "mate-mermaid-" + useId().replace(/\W/g, "");
  const dialog = useRef<HTMLDialogElement>(null);
  const [svg, setSvg] = useState("");
  const [error, setError] = useState("");
  const [zoomed, setZoomed] = useState(false);
  useEffect(() => {
    let alive = true;
    if (source.length > 10000) {
      setError("Diagram is too large to render");
      return;
    }
    const work = async () => {
      try {
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: theme === "dark" ? "dark" : "default",
          flowchart: { htmlLabels: false },
          suppressErrorRendering: true,
        });
        const result = await mermaid.render(id, source);
        if (alive) {
          setSvg(result.svg);
          setError("");
        }
      } catch {
        if (alive) {
          setSvg("");
          setError("Could not render Mermaid diagram");
        }
      }
    };
    renderQueue = renderQueue.then(work, work).then(() => undefined);
    return () => {
      alive = false;
    };
  }, [id, source, theme]);
  useEffect(() => {
    if (zoomed) dialog.current?.showModal();
    else dialog.current?.close();
  }, [zoomed]);
  if (error)
    return (
      <div className="diagram-error">
        <span>{error}</span>
        <pre>{source}</pre>
      </div>
    );
  if (!svg) return <div className="diagram-loading">Rendering diagram…</div>;
  return (
    <div className="mermaid-diagram">
      <div className="mermaid-toolbar">
        <span>Mermaid diagram</span>
        <button
          type="button"
          className="secondary"
          onClick={() => setZoomed(true)}
        >
          Enlarge diagram
        </button>
      </div>
      <iframe
        title="Mermaid diagram"
        sandbox=""
        referrerPolicy="no-referrer"
        srcDoc={documentFor(svg)}
      />
      {zoomed && (
        <dialog
          ref={dialog}
          className="mermaid-zoom"
          aria-label="Enlarged Mermaid diagram"
          onCancel={() => setZoomed(false)}
        >
          <div className="mermaid-toolbar">
            <strong>Mermaid diagram</strong>
            <button
              type="button"
              className="secondary"
              onClick={() => setZoomed(false)}
            >
              Close diagram
            </button>
          </div>
          <iframe
            title="Enlarged Mermaid diagram"
            sandbox=""
            referrerPolicy="no-referrer"
            srcDoc={documentFor(svg)}
          />
        </dialog>
      )}
    </div>
  );
}
