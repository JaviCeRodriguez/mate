import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AgentMessage } from "./agent-message";

describe("agent Markdown", () => {
  it("formats text and tables without interpreting raw HTML", () => {
    const html = renderToStaticMarkup(
      <AgentMessage
        theme="light"
        text={
          "**Bold** and `code`\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n<img src=x onerror=alert(1)>"
        }
      />,
    );
    expect(html).toContain("<strong>Bold</strong>");
    expect(html).toContain("<table>");
    expect(html).not.toContain("<img");
  });
});
