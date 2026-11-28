import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * Renders authored lesson Markdown. No "use client": usable from the server page
 * and from the client player alike. `inline` drops the wrapping paragraph so a
 * one-line bullet or answer can sit inside other markup.
 */
export default function Md({ children, inline = false }: { children: string; inline?: boolean }) {
  return (
    <div className={inline ? "md md-inline" : "md"}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children: c }) => (
            <a href={href} target={href?.startsWith("http") ? "_blank" : undefined} rel="noreferrer">{c}</a>
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
