import Link from "next/link";
import { ArrowLeft, Ticket } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-16">
      <div className="max-w-md w-full rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center space-y-5">
        <div className="mx-auto h-12 w-12 rounded-xl bg-violet-500/10 border border-violet-500/30 flex items-center justify-center text-violet-400">
          <Ticket className="h-6 w-6" />
        </div>
        <div className="space-y-2">
          <p className="text-xs font-mono uppercase tracking-widest text-violet-400">404 — Not Found</p>
          <h1 className="text-2xl font-extrabold text-white">Event Page Not Found</h1>
          <p className="text-sm text-slate-400">
            The requested conference or pass view could not be located.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            href="/events"
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-500 px-4 py-2 text-xs font-semibold text-white transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Browse Events</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
