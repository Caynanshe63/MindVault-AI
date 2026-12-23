import { Link } from "react-router-dom";
import { FileText, Files, Bookmark, Sparkles } from "lucide-react";

/** Placeholder until the RAG assistant is connected to an AI provider. */
function AiAssistant() {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="rounded-2xl border border-violet-500/30 bg-gradient-to-b from-violet-500/10 to-slate-900 p-10 text-center">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-600 text-white">
          <Sparkles size={28} />
        </div>
        <h1 className="text-2xl font-bold text-white">AI Knowledge Assistant</h1>
        <p className="mx-auto mt-3 max-w-lg text-slate-400">
          Soon you will be able to ask questions about everything you have saved, like
          <span className="text-slate-200"> “What do I know about React?”</span>, and get answers with links to the exact notes,
          documents and pages they came from.
        </p>
        <p className="mt-6 inline-block rounded-full border border-slate-700 px-4 py-1.5 text-xs text-slate-400">Coming soon</p>

        <div className="mt-10 grid gap-3 text-left sm:grid-cols-3">
          {[
            { to: "/notes", icon: FileText, label: "Write notes" },
            { to: "/documents", icon: Files, label: "Upload documents" },
            { to: "/bookmarks", icon: Bookmark, label: "Save links" },
          ].map(({ to, icon: Icon, label }) => (
            <Link key={to} to={to} className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4 text-sm text-slate-300 transition hover:border-violet-500/50">
              <Icon size={18} className="text-violet-400" /> {label}
            </Link>
          ))}
        </div>
        <p className="mt-4 text-xs text-slate-500">The more you save now, the more the assistant will know.</p>
      </div>
    </div>
  );
}

export default AiAssistant;
