import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { FilePreview, previewDocument } from "./file-preview";

describe("isolated file previews", () => {
  it("renders Markdown and prevents active content or external loads", () => {
    const document = previewDocument("README.md", "# Hello\n\n**world**");
    expect(document).toContain("<strong>world</strong>");
    expect(document).toContain("default-src 'none'");
  });

  it("places HTML in the same restricted preview", () => {
    const document = previewDocument(
      "index.html",
      "<h1>Hello</h1><script>alert(1)</script>",
    );
    expect(document).toContain("<h1>Hello</h1>");
    expect(document).toContain("default-src 'none'");
    const frame = renderToStaticMarkup(
      <FilePreview path="index.html" content="<script>alert(1)</script>" />,
    );
    expect(frame).toContain('sandbox=""');
    expect(frame).toContain('referrerPolicy="no-referrer"');
  });
});
