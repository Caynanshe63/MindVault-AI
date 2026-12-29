import { useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, KeyRound, LogOut, Monitor, ShieldAlert, User as UserIcon } from "lucide-react";
import { useCurrentUser } from "../features/auth/auth.api";
import {
  describeDevice,
  useChangePassword,
  useDeleteAccount,
  useRevokeOtherSessions,
  useRevokeSession,
  useSessions,
  useUpdateProfile,
} from "../features/account/account.api";
import { FieldError, FormAlert, fieldInputClass } from "../components/ui/Modal";
import { PageHeader } from "../components/ui/list";
import { ApiError } from "../lib/api";
import { formatDate, timeAgo } from "../lib/format";
import { PasswordInput } from "../components/ui/PasswordInput";

function Section({ icon, title, description, children, danger = false }: { icon: ReactNode; title: string; description: string; children: ReactNode; danger?: boolean }) {
  return (
    <section className={`rounded-2xl border bg-slate-900 p-4 sm:p-6 ${danger ? "border-red-500/30" : "border-slate-800"}`}>
      <div className="mb-5 flex items-start gap-3">
        <div className={`rounded-lg p-2 ${danger ? "bg-red-500/10 text-red-400" : "bg-violet-500/10 text-violet-400"}`}>{icon}</div>
        <div>
          <h2 className="font-semibold text-white">{title}</h2>
          <p className="mt-0.5 text-sm text-slate-400">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function SaveButton({ pending, children, danger = false }: { pending: boolean; children: ReactNode; danger?: boolean }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className={`rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition disabled:opacity-60 ${danger ? "bg-red-600 hover:bg-red-500" : "bg-violet-600 hover:bg-violet-500"}`}
    >
      {pending ? "Please wait..." : children}
    </button>
  );
}

function Saved({ show, text }: { show: boolean; text: string }) {
  return show ? (
    <span className="flex items-center gap-1.5 text-sm text-emerald-400">
      <CheckCircle2 size={16} /> {text}
    </span>
  ) : null;
}

function ProfileSection() {
  const { data: user } = useCurrentUser();
  const update = useUpdateProfile();
  const schema = z.object({ name: z.string().trim().min(1, "Name is required").max(80, "Name is too long") });
  const { register, handleSubmit, formState: { errors, isDirty } } = useForm<{ name: string }>({
    resolver: zodResolver(schema),
    values: { name: user?.name ?? "" },
  });

  return (
    <Section icon={<UserIcon size={18} />} title="Profile" description="Your name as it appears in MindVault.">
      <form onSubmit={handleSubmit((v) => update.mutate(v))} noValidate className="space-y-4">
        <FormAlert message={update.error?.message} />
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="profile-name" className="mb-2 block text-sm font-medium text-slate-300">Full name</label>
            <input id="profile-name" aria-invalid={!!errors.name} className={fieldInputClass} {...register("name")} />
            <FieldError message={errors.name?.message} />
          </div>
          <div>
            <label htmlFor="profile-email" className="mb-2 block text-sm font-medium text-slate-300">Email</label>
            <input id="profile-email" value={user?.email ?? ""} disabled className={`${fieldInputClass} cursor-not-allowed opacity-60`} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm text-slate-400">
          <SaveButton pending={update.isPending}>Save profile</SaveButton>
          <Saved show={update.isSuccess && !isDirty} text="Saved" />
          {user && <span className="ml-auto">{user.plan === "PRO" ? "Pro" : "Free"} plan · member since {formatDate(user.createdAt)}</span>}
        </div>
      </form>
    </Section>
  );
}

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: z.string().min(8, "Password must be at least 8 characters").max(128),
    confirm: z.string().min(1, "Confirm your new password"),
  })
  .refine((v) => v.newPassword === v.confirm, { path: ["confirm"], message: "Passwords do not match" });
type PasswordValues = z.infer<typeof passwordSchema>;

function PasswordSection() {
  const change = useChangePassword();
  const { register, handleSubmit, reset, setError, formState: { errors } } = useForm<PasswordValues>({ resolver: zodResolver(passwordSchema) });

  const onSubmit = handleSubmit(({ currentPassword, newPassword }) =>
    change.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => reset(),
        onError: (err) => {
          const msg = err instanceof ApiError ? err.fieldErrors.currentPassword?.[0] : undefined;
          if (msg) setError("currentPassword", { message: msg });
        },
      },
    ),
  );
  const generalError = change.error instanceof ApiError && change.error.fieldErrors.currentPassword ? null : change.error?.message;

  return (
    <Section icon={<KeyRound size={18} />} title="Password" description="Changing your password signs you out on every other device.">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormAlert message={generalError} />
        <div className="grid gap-4 sm:grid-cols-3">
          {([
            ["currentPassword", "Current password", "current-password"],
            ["newPassword", "New password", "new-password"],
            ["confirm", "Confirm new password", "new-password"],
          ] as const).map(([name, label, autoComplete]) => (
            <div key={name}>
              <label htmlFor={`pw-${name}`} className="mb-2 block text-sm font-medium text-slate-300">{label}</label>
              <PasswordInput id={`pw-${name}`} autoComplete={autoComplete} aria-invalid={!!errors[name]} className={fieldInputClass} {...register(name)} />
              <FieldError message={errors[name]?.message} />
            </div>
          ))}
        </div>
        <div className="flex items-center gap-4">
          <SaveButton pending={change.isPending}>Change password</SaveButton>
          <Saved show={change.isSuccess} text="Password changed" />
        </div>
      </form>
    </Section>
  );
}

function SessionsSection() {
  const sessions = useSessions();
  const revoke = useRevokeSession();
  const revokeOthers = useRevokeOtherSessions();
  const others = sessions.data?.filter((s) => !s.current).length ?? 0;

  return (
    <Section icon={<Monitor size={18} />} title="Active sessions" description="Devices currently signed in to your account.">
      <FormAlert message={revoke.error?.message ?? revokeOthers.error?.message} />
      <div className="divide-y divide-slate-800">
        {sessions.data?.map((s) => (
          <div key={s.id} className="flex items-center gap-4 py-3">
            <Monitor size={18} className="shrink-0 text-slate-500" />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-white">
                {describeDevice(s.userAgent)}
                {s.current && <span className="ml-2 rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs text-emerald-400">This device</span>}
              </p>
              <p className="text-xs text-slate-500">
                {s.ipAddress ?? "Unknown IP"} · active {timeAgo(s.lastUsedAt)} · signed in {formatDate(s.createdAt)}
              </p>
            </div>
            {!s.current && (
              <button type="button" onClick={() => revoke.mutate(s.id)} className="rounded-lg px-3 py-1.5 text-sm text-red-400 hover:bg-red-500/10">
                Sign out
              </button>
            )}
          </div>
        ))}
      </div>
      {others > 0 && (
        <button
          type="button"
          onClick={() => revokeOthers.mutate()}
          disabled={revokeOthers.isPending}
          className="mt-4 flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2.5 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-60"
        >
          <LogOut size={15} /> Sign out all other devices
        </button>
      )}
    </Section>
  );
}

function DangerSection() {
  const remove = useDeleteAccount();
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState("");

  return (
    <Section danger icon={<ShieldAlert size={18} />} title="Delete account" description="Permanently delete your account, notes, documents, bookmarks and files. This cannot be undone.">
      {!confirming ? (
        <button type="button" onClick={() => setConfirming(true)} className="rounded-xl border border-red-500/40 px-5 py-2.5 text-sm font-semibold text-red-400 hover:bg-red-500/10">
          Delete my account
        </button>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (password) remove.mutate(password);
          }}
          className="space-y-4"
        >
          <FormAlert message={remove.error?.message} />
          <div className="max-w-sm">
            <label htmlFor="delete-password" className="mb-2 block text-sm font-medium text-slate-300">Enter your password to confirm</label>
            <PasswordInput id="delete-password" autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} className={fieldInputClass} />
          </div>
          <div className="flex gap-3">
            <SaveButton pending={remove.isPending} danger>Permanently delete</SaveButton>
            <button type="button" onClick={() => setConfirming(false)} className="rounded-xl border border-slate-700 px-5 py-2.5 text-sm text-slate-300 hover:bg-slate-800">
              Cancel
            </button>
          </div>
        </form>
      )}
    </Section>
  );
}

function Settings() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader title="Settings" subtitle="Manage your account and security." />
      <ProfileSection />
      <PasswordSection />
      <SessionsSection />
      <DangerSection />
    </div>
  );
}

export default Settings;
