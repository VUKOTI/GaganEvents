import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { KeyRound, UserPlus } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErrorState } from "@/components/QueryStates";
import { ApiError } from "@/lib/api";
import { adminApi, type AdminRole, type AdminUser } from "../adminApi";
import { useAdminAuth } from "../AdminAuth";
import { formatDate, inputClass, selectClass, toastError } from "../helpers";
import { Badge, Button, Field, PageHeader, TableEmpty, TableSkeleton, Toggle } from "../ui";

const ROLE_INFO: Record<AdminRole, string> = {
  admin: "Full access, including managing team members",
  editor: "Manage events, categories, testimonials, ratings and homepage",
};

function passwordIssue(password: string) {
  if (password.length < 12) return "Use at least 12 characters";
  if (password.length > 200) return "Use at most 200 characters";
  if (new Set(password).size < 5) return "Password is too repetitive";
  return "";
}

function detailsToErrors(err: unknown) {
  return err instanceof ApiError && err.details.length ? Object.fromEntries(err.details.map((d) => [d.field, d.message])) : null;
}

function AddMemberDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ name: "", email: "", role: "editor" as AdminRole, password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) {
      setForm({ name: "", email: "", role: "editor", password: "" });
      setErrors({});
    }
  }, [open]);

  const create = useMutation({
    mutationFn: () => adminApi.createUser(form),
    onSuccess: (u) => {
      toast.success(`${u.name} added`, { description: "Share the temporary password privately and ask them to change it after signing in." });
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      onOpenChange(false);
    },
    onError: (err) => {
      const fields = detailsToErrors(err);
      if (fields) setErrors(fields);
      else toastError(err, "Couldn't add the team member");
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "Name is required";
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = "Enter a valid e-mail address";
    const pw = passwordIssue(form.password);
    if (pw) next.password = pw;
    setErrors(next);
    if (!Object.keys(next).length) create.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !create.isPending && onOpenChange(o)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add team member</DialogTitle>
          <DialogDescription>They can sign in at /admin with this e-mail and temporary password.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-4">
          <Field label="Name" htmlFor="u-name" error={errors.name}>
            <input id="u-name" autoFocus value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className={inputClass} aria-invalid={Boolean(errors.name)} />
          </Field>
          <Field label="E-mail" htmlFor="u-email" error={errors.email}>
            <input id="u-email" type="email" autoComplete="off" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className={inputClass} aria-invalid={Boolean(errors.email)} />
          </Field>
          <Field label="Role" htmlFor="u-role" hint={ROLE_INFO[form.role]}>
            <select id="u-role" value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as AdminRole }))} className={`${selectClass} w-full`}>
              <option value="editor">Editor</option>
              <option value="admin">Admin</option>
            </select>
          </Field>
          <Field label="Temporary password" htmlFor="u-password" error={errors.password} hint="At least 12 characters.">
            <input id="u-password" type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} className={inputClass} aria-invalid={Boolean(errors.password)} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button onClick={() => onOpenChange(false)} disabled={create.isPending}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={create.isPending}>
              Add member
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ResetPasswordDialog({ user, onClose }: { user: AdminUser | null; onClose: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    setPassword("");
    setError("");
  }, [user]);

  const reset = useMutation({
    mutationFn: () => adminApi.resetUserPassword(user!.id, password),
    onSuccess: () => {
      toast.success(`Password reset for ${user!.name}`, { description: "They've been signed out everywhere and must use the new password." });
      onClose();
    },
    onError: (err) => {
      const fields = detailsToErrors(err);
      if (fields?.password) setError(fields.password);
      else toastError(err, "Couldn't reset the password");
    },
  });

  return (
    <Dialog open={Boolean(user)} onOpenChange={(o) => !o && !reset.isPending && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Reset password</DialogTitle>
          <DialogDescription>Set a new temporary password for {user?.name}. Their existing sessions end immediately.</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const issue = passwordIssue(password);
            setError(issue);
            if (!issue) reset.mutate();
          }}
        >
          <Field label="New password" htmlFor="reset-pw" error={error} hint="At least 12 characters.">
            <input id="reset-pw" type="password" autoFocus autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} aria-invalid={Boolean(error)} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button onClick={onClose} disabled={reset.isPending}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={reset.isPending}>
              Reset password
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function TeamPage() {
  const { user: me } = useAdminAuth();
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [resetting, setResetting] = useState<AdminUser | null>(null);
  const users = useQuery({ queryKey: ["admin", "users"], queryFn: ({ signal }) => adminApi.listUsers(signal) });

  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<Pick<AdminUser, "role" | "active">> }) => adminApi.updateUser(id, body),
    onSuccess: (u, { body }) => {
      if ("active" in body) toast.success(u.active ? `${u.name} can sign in again` : `${u.name} deactivated and signed out`);
      if ("role" in body) toast.success(`${u.name} is now ${u.role === "admin" ? "an admin" : "an editor"}`);
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
    },
    onError: (e) => toastError(e, "Couldn't update the team member"),
  });

  return (
    <>
      <PageHeader
        title="Team"
        description="People who can sign in to this admin panel. There is no public sign-up; only admins can add members."
        actions={
          <Button variant="primary" onClick={() => setAdding(true)}>
            <UserPlus size={15} aria-hidden="true" /> Add member
          </Button>
        }
      />
      <div className="rounded-2xl border border-border bg-card p-4">
        {users.isPending ? (
          <TableSkeleton rows={3} cols={4} />
        ) : users.isError ? (
          <ErrorState title="Couldn't load the team" error={users.error} onRetry={() => users.refetch()} />
        ) : users.data.length === 0 ? (
          <TableEmpty title="No team members" />
        ) : (
          <ul className="divide-y divide-border">
            {users.data.map((u) => {
              const isMe = u.id === me?.id;
              return (
                <li key={u.id} className="flex flex-col gap-3 py-4 lg:flex-row lg:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-foreground">{u.name}</p>
                      {isMe && <Badge tone="gold">You</Badge>}
                      {!u.active && <Badge tone="red">Deactivated</Badge>}
                    </div>
                    <p className="truncate text-sm text-muted-foreground">{u.email}</p>
                    <p className="text-xs text-muted-foreground">
                      Last sign-in {u.lastLoginAt ? formatDate(u.lastLoginAt, true) : "never"} · added {formatDate(u.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <select
                      aria-label={`Role for ${u.name}`}
                      value={u.role}
                      disabled={isMe || update.isPending}
                      title={isMe ? "You can't change your own role" : ROLE_INFO[u.role]}
                      onChange={(e) => update.mutate({ id: u.id, body: { role: e.target.value as AdminRole } })}
                      className={selectClass}
                    >
                      <option value="editor">Editor</option>
                      <option value="admin">Admin</option>
                    </select>
                    <div className="w-28">
                      <Toggle label={u.active ? "Active" : "Inactive"} checked={u.active} disabled={isMe || update.isPending} onChange={(v) => update.mutate({ id: u.id, body: { active: v } })} />
                    </div>
                    {!isMe && (
                      <Button size="sm" onClick={() => setResetting(u)}>
                        <KeyRound size={13} aria-hidden="true" /> Reset password
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        At least one active admin must always remain. To change your own password, use <strong>My account</strong>.
      </p>
      <AddMemberDialog open={adding} onOpenChange={setAdding} />
      <ResetPasswordDialog user={resetting} onClose={() => setResetting(null)} />
    </>
  );
}
