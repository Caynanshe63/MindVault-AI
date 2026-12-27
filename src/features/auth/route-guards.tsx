import { Navigate, Outlet, useLocation } from "react-router-dom";
import { BrainCircuit } from "lucide-react";
import { useCurrentUser } from "./auth.api";

function FullScreenLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950">
      <div className="animate-pulse rounded-xl bg-violet-600 p-3 text-white">
        <BrainCircuit size={28} />
      </div>
    </div>
  );
}

function ServerError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-950 text-center text-white">
      <p className="text-lg font-semibold">Cannot reach MindVault right now.</p>
      <p className="text-sm text-slate-400">Check your connection, then try again.</p>
      <button
        onClick={onRetry}
        className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium hover:bg-violet-500"
      >
        Retry
      </button>
    </div>
  );
}

/** Only signed-in users; others are sent to /login and returned afterwards. */
export function ProtectedRoute() {
  const { data: user, isPending, isError, refetch } = useCurrentUser();
  const location = useLocation();

  if (isPending) return <FullScreenLoader />;
  if (isError) return <ServerError onRetry={() => void refetch()} />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;

  return <Outlet />;
}

/** Login/register: signed-in users go straight to the app. */
export function PublicOnlyRoute() {
  const { data: user, isPending } = useCurrentUser();

  if (isPending) return <FullScreenLoader />;
  if (user) return <Navigate to="/" replace />;

  return <Outlet />;
}

/** Admin pages: everyone else is sent back to the dashboard. Mount inside ProtectedRoute. */
export function AdminRoute() {
  const { data: user } = useCurrentUser();
  if (user?.role !== "ADMIN") return <Navigate to="/" replace />;
  return <Outlet />;
}
