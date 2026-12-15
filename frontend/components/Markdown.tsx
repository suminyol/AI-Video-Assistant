import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function Markdown({ children, chat }: { children: string; chat?: boolean }) {
  return (
    <div className={`prose-notes ${chat ? "prose-chat" : ""}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{children}</ReactMarkdown>
    </div>
  );
}
