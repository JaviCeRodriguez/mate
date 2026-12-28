import { lazy, Suspense } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { ResolvedTheme } from "./theme";

const MermaidDiagram = lazy(() => import("./mermaid-diagram"));

export function AgentMessage({
  text,
  theme,
}: {
  text: string;
  theme: ResolvedTheme;
}) {
  return (
    <div className="agent-markdown">
      <Markdown
        remarkPlugins={[remarkGfm]}
        components={{
          pre({ children }) {
            return <div className="agent-code-block">{children}</div>;
          },
          code({ node: _node, className, children, ...props }) {
            const language = /language-([\w-]+)/.exec(className ?? "")?.[1];
            if (language === "mermaid")
              return (
                <Suspense fallback={<pre>Loading diagram…</pre>}>
                  <MermaidDiagram
                    source={String(children).trim()}
                    theme={theme}
                  />
                </Suspense>
              );
            return (
              <code className={className} {...props}>
                {children}
              </code>
            );
          },
          a({ href, children }) {
            return href ? (
              <a href={href} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            ) : (
              <span>{children}</span>
            );
          },
        }}
      >
        {text}
      </Markdown>
    </div>
  );
}
