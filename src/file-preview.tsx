import { marked } from "marked";

export function previewDocument(path: string, content: string): string {
  const body = /\.md(?:own)?$/i.test(path)
    ? marked.parse(content, { async: false })
    : content;
  // The iframe has no sandbox permissions. CSP also prevents resource loads and
  // script execution if a WebView handles srcdoc differently across platforms.
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'; base-uri 'none'"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{font:14px/1.6 system-ui,sans-serif;max-width:850px;margin:28px auto;padding:0 22px;color:#222;background:#fff;overflow-wrap:anywhere}pre{overflow:auto;background:#f3f4f5;padding:14px;border-radius:6px}code{font-family:ui-monospace,monospace}blockquote{border-left:3px solid #aaa;padding-left:16px;color:#555}img{max-width:100%}</style></head><body>${body}</body></html>`;
}

export function FilePreview({
  path,
  content,
}: {
  path: string;
  content: string;
}) {
  return (
    <iframe
      className="file-preview"
      title={`Preview ${path}`}
      sandbox=""
      referrerPolicy="no-referrer"
      srcDoc={previewDocument(path, content)}
    />
  );
}
