import { useState } from "react";
import {
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crown,
  FileText,
  HardDrive,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  Activity as ActivityIcon,
} from "lucide-react";
import {
  useAdminStats,
  useAdminUser,
  useAdminUsers,
  useDeleteUser,
  useUpdateUser,
  type AdminUser,
  type UserStatus,
} from "../features/admin/admin.api";
import { useCurrentUser } from "../features/auth/auth.api";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { Modal, fieldInputClass } from "../components/ui/Modal";
import { LoadError } from "../components/ui/feedback";
import { formatBytes, formatDate, timeAgo } from "../lib/format";
import { actionLabels } from "../features/dashboard/dashboard.api";

const nf = new Intl.NumberFormat("en-US");
const STATUS_TABS: { key: UserStatus; label: string }[] = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "disabled", label: "Disabled" },
  { key: "admin", label: "Admins" },
];

function Admin() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<UserStatus>("all");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const q = useDebouncedValue(search.trim(), 300);

  const stats = useAdminStats();
  const users = useAdminUsers({ q, status, page });

  return (
    <div className="space-y-6">
      <section>
        <h1 className="flex items-center gap-3 text-2xl font-bold text-white sm:text-3xl">
          <ShieldCheck className="text-violet-400" /> Admin Panel
        </h1>
        <p className="mt-2 text-slate-400">See who uses MindVault and manage their accounts.</p>
      </section>

      {stats.isError && <LoadError message={stats.error.message} onRetry={() => void stats.refetch()} />}
      <StatsGrid stats={stats.data} />

      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-white">Users</h2>
            <p className="mt-1 text-sm text-slate-400">
              {users.data ? `${nf.format(users.data.pagination.total)} ${users.data.pagination.total === 1 ? "account" : "accounts"}` : "Loading…"}
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex rounded-xl border border-slate-700 p-1" role="tablist" aria-label="Filter users">
              {STATUS_TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={status === t.key}
                  onClick={() => { setStatus(t.key); setPage(1); }}
                  className={`flex-1 rounded-lg px-3 py-1.5 text-sm transition ${status === t.key ? "bg-violet-600 text-white" : "text-slate-400 hover:text-white"}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <label className="relative block sm:w-64">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search name or email"
                aria-label="Search users"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-violet-500"
              />
            </label>
          </div>
        </div>

        {users.isError && <div className="mt-4"><LoadError message={users.error.message} onRetry={() => void users.refetch()} /></div>}

        <div className="mt-5">
          {users.isPending ? (
            <div className="space-y-2">{Array.from({ length: 5 }, (_, i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-800/60" />)}</div>
          ) : users.data && users.data.users.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">No users match.</p>
          ) : (
            users.data && (
              <>
                <UsersTable users={users.data.users} onOpen={setSelected} />
                <UsersCards users={users.data.users} onOpen={setSelected} />
              </>
            )
          )}
        </div>

        {users.data && (users.data.pagination.page > 1 || users.data.pagination.hasMore) && (
          <div className="mt-5 flex items-center justify-end gap-2 text-sm text-slate-400">
            <span>Page {users.data.pagination.page}</span>
            <button type="button" disabled={page === 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page" className="rounded-lg border border-slate-700 p-1.5 hover:bg-slate-800 disabled:opacity-40">
              <ChevronLeft size={16} />
            </button>
            <button type="button" disabled={!users.data.pagination.hasMore} onClick={() => setPage((p) => p + 1)} aria-label="Next page" className="rounded-lg border border-slate-700 p-1.5 hover:bg-slate-800 disabled:opacity-40">
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </section>

      {selected && <UserModal id={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function StatsGrid({ stats }: { stats: ReturnType<typeof useAdminStats>["data"] }) {
  const tiles = [
    { label: "Total users", value: stats?.users.total, icon: <Users size={18} />, note: stats && `${stats.users.admins} admin${stats.users.admins === 1 ? "" : "s"}` },
    { label: "Active this week", value: stats?.users.activeThisWeek, icon: <ActivityIcon size={18} />, note: "Signed in during the last 7 days" },
    { label: "New this week", value: stats?.users.newThisWeek, icon: <UserPlus size={18} />, note: stats && `${stats.signups.reduce((s, d) => s + d.count, 0)} in the last 30 days` },
    { label: "Disabled", value: stats?.users.disabled, icon: <Ban size={18} />, note: "Cannot log in" },
    { label: "Items saved", value: stats && stats.content.notes + stats.content.documents + stats.content.bookmarks, icon: <FileText size={18} />, note: stats && `${nf.format(stats.content.notes)} notes · ${nf.format(stats.content.documents)} docs · ${nf.format(stats.content.bookmarks)} links` },
    { label: "Storage used", value: stats ? formatBytes(stats.storageBytes) : undefined, icon: <HardDrive size={18} />, note: "Uploaded documents" },
    { label: "AI requests today", value: stats?.aiRequestsToday, icon: <Sparkles size={18} />, note: "All users" },
  ];
  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {tiles.map((t) => (
        <div key={t.label} className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <span className="text-violet-400">{t.icon}</span> {t.label}
          </div>
          <p className="mt-3 text-3xl font-bold text-white">
            {t.value === undefined ? <span className="inline-block h-8 w-14 animate-pulse rounded bg-slate-800" /> : typeof t.value === "number" ? nf.format(t.value) : t.value}
          </p>
          <p className="mt-1 text-xs text-slate-500">{t.note}</p>
        </div>
      ))}
    </section>
  );
}

function Initials({ user }: { user: AdminUser }) {
  const text = (user.name || user.email).split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-600/80 text-xs font-semibold text-white">{text}</span>;
}

function Badges({ user }: { user: AdminUser }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {user.disabledAt ? (
        <span className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[11px] text-rose-300"><Ban size={11} /> Disabled</span>
      ) : (
        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-300"><CheckCircle2 size={11} /> Active</span>
      )}
      {user.role === "ADMIN" && <span className="inline-flex items-center gap-1 rounded-md border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-[11px] text-violet-300"><ShieldCheck size={11} /> Admin</span>}
      {user.plan === "PRO" && <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-300"><Crown size={11} /> Pro</span>}
    </span>
  );
}

function UsersTable({ users, onOpen }: { users: AdminUser[]; onOpen: (id: string) => void }) {
  return (
    <div className="hidden overflow-x-auto md:block">
      <table className="w-full text-left text-sm">
        <thead className="text-xs uppercase tracking-wide text-slate-500">
          <tr className="border-b border-slate-800">
            <th className="py-3 pr-4 font-medium">User</th>
            <th className="py-3 pr-4 font-medium">Status</th>
            <th className="py-3 pr-4 text-right font-medium">Items</th>
            <th className="py-3 pr-4 text-right font-medium">Storage</th>
            <th className="py-3 pr-4 font-medium">Last active</th>
            <th className="py-3 pr-4 font-medium">Joined</th>
            <th className="py-3" />
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id} className="border-b border-slate-800/70 last:border-0 hover:bg-slate-800/30">
              <td className="py-3 pr-4">
                <div className="flex items-center gap-3">
                  <Initials user={u} />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-white">{u.name || "—"}</p>
                    <p className="truncate text-xs text-slate-400">{u.email}</p>
                  </div>
                </div>
              </td>
              <td className="py-3 pr-4"><Badges user={u} /></td>
              <td className="py-3 pr-4 text-right tabular-nums text-slate-300">{nf.format(u.items)}</td>
              <td className="py-3 pr-4 text-right tabular-nums text-slate-300">{formatBytes(u.storageBytes)}</td>
              <td className="py-3 pr-4 text-slate-400">{u.lastActiveAt ? timeAgo(u.lastActiveAt) : "Never"}</td>
              <td className="py-3 pr-4 text-slate-400">{formatDate(u.createdAt)}</td>
              <td className="py-3 text-right">
                <button type="button" onClick={() => onOpen(u.id)} className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800">
                  Manage
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function UsersCards({ users, onOpen }: { users: AdminUser[]; onOpen: (id: string) => void }) {
  return (
    <ul className="space-y-3 md:hidden">
      {users.map((u) => (
        <li key={u.id}>
          <button type="button" onClick={() => onOpen(u.id)} className="w-full rounded-xl border border-slate-800 p-4 text-left hover:bg-slate-800/40">
            <div className="flex items-center gap-3">
              <Initials user={u} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-white">{u.name || "—"}</p>
                <p className="truncate text-xs text-slate-400">{u.email}</p>
              </div>
            </div>
            <div className="mt-3"><Badges user={u} /></div>
            <p className="mt-2 text-xs text-slate-500">
              {nf.format(u.items)} items · {formatBytes(u.storageBytes)} · active {u.lastActiveAt ? timeAgo(u.lastActiveAt) : "never"}
            </p>
          </button>
        </li>
      ))}
    </ul>
  );
}

function UserModal({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: me } = useCurrentUser();
  const { data: user, isPending, isError, error } = useAdminUser(id);
  const update = useUpdateUser();
  const remove = useDeleteUser();
  const [confirmDelete, setConfirmDelete] = useState("");
  const [confirmDisable, setConfirmDisable] = useState(false);
  const isSelf = me?.id === id;
  const busy = update.isPending || remove.isPending;
  const err = update.error?.message ?? remove.error?.message;

  return (
    <Modal title={user?.name || user?.email || "User"} description={user?.email} onClose={onClose}>
      {isPending && <div className="h-40 animate-pulse rounded-xl bg-slate-800/60" />}
      {isError && <p className="text-sm text-rose-300">{error.message}</p>}
      {user && (
        <div className="space-y-5">
          <Badges user={user} />

          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
            {[
              ["Joined", formatDate(user.createdAt)],
              ["Last active", user.lastActiveAt ? timeAgo(user.lastActiveAt) : "Never"],
              ["Signed-in devices", String(user.activeSessions)],
              ["Notes", nf.format(user.counts.notes)],
              ["Documents", nf.format(user.counts.documents)],
              ["Bookmarks", nf.format(user.counts.bookmarks)],
              ["Collections", nf.format(user.counts.collections)],
              ["AI chats", nf.format(user.counts.conversations)],
              ["Storage", formatBytes(user.storageBytes)],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-slate-950/60 p-3">
                <dt className="text-xs text-slate-500">{k}</dt>
                <dd className="mt-0.5 font-medium text-white">{v}</dd>
              </div>
            ))}
          </dl>

          {user.recentActivity.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Recent activity</p>
              <ul className="max-h-36 space-y-1 overflow-y-auto text-sm">
                {user.recentActivity.map((a) => (
                  <li key={a.id} className="flex justify-between gap-3 text-slate-300">
                    <span>
                      {actionLabels[a.action as keyof typeof actionLabels] ?? a.action}
                      {a.resourceType && <span className="text-slate-500"> · {a.resourceType.toLowerCase()}</span>}
                    </span>
                    <span className="shrink-0 text-xs text-slate-500">{timeAgo(a.createdAt)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-[11px] text-slate-500">Admins see what kind of action happened, never the content.</p>
            </div>
          )}

          <div className="space-y-3 border-t border-slate-800 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm text-slate-300">Plan</span>
              <div className="flex rounded-xl border border-slate-700 p-1">
                {(["FREE", "PRO"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    disabled={busy || user.plan === p}
                    onClick={() => update.mutate({ id, plan: p })}
                    className={`rounded-lg px-3 py-1 text-sm ${user.plan === p ? "bg-violet-600 text-white" : "text-slate-400 hover:text-white"}`}
                  >
                    {p === "FREE" ? "Free" : "Pro"}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm text-slate-300">Admin access</span>
              <button
                type="button"
                disabled={busy || isSelf}
                onClick={() => update.mutate({ id, role: user.role === "ADMIN" ? "USER" : "ADMIN" })}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-800 disabled:opacity-40"
              >
                {user.role === "ADMIN" ? "Remove admin" : "Make admin"}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm text-slate-300">
                {user.disabledAt ? `Disabled ${timeAgo(user.disabledAt)}` : "Account access"}
              </span>
              {user.disabledAt ? (
                <button type="button" disabled={busy} onClick={() => update.mutate({ id, disabled: false })} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-40">
                  Enable account
                </button>
              ) : confirmDisable ? (
                <span className="flex gap-2">
                  <button type="button" onClick={() => setConfirmDisable(false)} className="rounded-lg px-3 py-1.5 text-sm text-slate-400 hover:text-white">Cancel</button>
                  <button type="button" disabled={busy} onClick={() => { update.mutate({ id, disabled: true }); setConfirmDisable(false); }} className="rounded-lg bg-rose-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-rose-500">
                    Yes, disable
                  </button>
                </span>
              ) : (
                <button type="button" disabled={busy || isSelf} onClick={() => setConfirmDisable(true)} className="flex items-center gap-1.5 rounded-lg border border-rose-500/40 px-3 py-1.5 text-sm text-rose-300 hover:bg-rose-500/10 disabled:opacity-40">
                  <Ban size={14} /> Disable account
                </button>
              )}
            </div>
            {!user.disabledAt && !isSelf && <p className="text-[11px] text-slate-500">Disabling signs the user out everywhere and blocks login. Their data is kept.</p>}
            {isSelf && <p className="text-[11px] text-slate-500">This is your own account: you cannot disable it or remove your admin access.</p>}
          </div>

          {!isSelf && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4">
              <p className="flex items-center gap-2 text-sm font-medium text-rose-300"><Trash2 size={15} /> Delete account permanently</p>
              <p className="mt-1 text-xs text-slate-400">Removes the user and everything they saved. This cannot be undone. Type their email to confirm.</p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input value={confirmDelete} onChange={(e) => setConfirmDelete(e.target.value)} placeholder={user.email} aria-label="Type the email to confirm" className={`${fieldInputClass} py-2`} />
                <button
                  type="button"
                  disabled={busy || confirmDelete.trim().toLowerCase() !== user.email}
                  onClick={() => remove.mutate(id, { onSuccess: onClose })}
                  className="shrink-0 rounded-xl bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-40"
                >
                  Delete
                </button>
              </div>
            </div>
          )}

          {err && <p role="alert" className="text-sm text-rose-300">{err}</p>}
        </div>
      )}
    </Modal>
  );
}

export default Admin;
