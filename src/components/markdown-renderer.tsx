import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSlug from "rehype-slug";

interface MarkdownRendererProps {
  content: string;
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      rehypePlugins={[rehypeSlug]}
      components={{
        h1: ({ children, id }) => (
          <h1
            id={id}
            className="mt-10 scroll-m-20 border-b border-border pb-4 text-3xl font-semibold tracking-tight text-foreground first:mt-0"
          >
            {children}
          </h1>
        ),
        h2: ({ children, id }) => (
          <h2
            id={id}
            className="mt-8 scroll-m-20 border-b border-border pb-2 text-2xl font-semibold tracking-tight text-foreground"
          >
            {children}
          </h2>
        ),
        h3: ({ children, id }) => (
          <h3
            id={id}
            className="mt-6 scroll-m-20 text-xl font-semibold tracking-tight text-foreground"
          >
            {children}
          </h3>
        ),
        h4: ({ children, id }) => (
          <h4
            id={id}
            className="mt-6 scroll-m-20 text-lg font-semibold tracking-tight text-foreground"
          >
            {children}
          </h4>
        ),
        p: ({ children }) => (
          <p className="mt-4 leading-7 text-foreground">{children}</p>
        ),
        a: ({ href, children }) => (
          <a
            href={href}
            className="font-medium text-primary underline underline-offset-4 transition-colors hover:text-primary/80"
          >
            {children}
          </a>
        ),
        ul: ({ children }) => (
          <ul className="mt-4 list-disc space-y-2 pl-6 text-foreground">
            {children}
          </ul>
        ),
        ol: ({ children }) => (
          <ol className="mt-4 list-decimal space-y-2 pl-6 text-foreground">
            {children}
          </ol>
        ),
        li: ({ children }) => <li className="leading-7">{children}</li>,
        blockquote: ({ children }) => (
          <blockquote className="mt-4 border-l-4 border-primary bg-muted/50 pl-4 py-2 pr-4 italic text-foreground">
            {children}
          </blockquote>
        ),
        hr: () => <hr className="my-8 border-border" />,
        strong: ({ children }) => (
          <strong className="font-semibold text-foreground">{children}</strong>
        ),
        em: ({ children }) => (
          <em className="italic text-foreground">{children}</em>
        ),
        code: ({ className, children }) => {
          const isInline = !className;
          if (isInline) {
            return (
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-sm text-foreground">
                {children}
              </code>
            );
          }
          return (
            <pre className="mt-4 overflow-x-auto rounded-lg border border-border bg-muted p-4">
              <code className={`${className} font-mono text-sm text-foreground`}>
                {children}
              </code>
            </pre>
          );
        },
        table: ({ children }) => (
          <div className="mt-4 w-full overflow-x-auto rounded-lg border border-border">
            <table className="w-full border-collapse text-sm text-foreground">
              {children}
            </table>
          </div>
        ),
        thead: ({ children }) => (
          <thead className="bg-muted/80 text-foreground">{children}</thead>
        ),
        tbody: ({ children }) => (
          <tbody className="divide-y divide-border bg-card">{children}</tbody>
        ),
        tr: ({ children }) => <tr className="transition-colors hover:bg-muted/30">{children}</tr>,
        th: ({ children }) => (
          <th className="px-4 py-3 text-left font-semibold text-foreground">
            {children}
          </th>
        ),
        td: ({ children }) => (
          <td className="px-4 py-3 align-top text-foreground">{children}</td>
        ),
      }}
    >
      {content}
    </ReactMarkdown>
  );
}
