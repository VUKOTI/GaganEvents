import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { ApiError } from "@/lib/api";
import { adminApi } from "../adminApi";
import { useAdminAuth } from "../AdminAuth";
import { formatDate, inputClass, toastError } from "../helpers";
import { Badge, Button, Field, PageHeader, Panel } from "../ui";

const EMPTY = { currentPassword: "", newPassword: "", confirm: "" };

export default function AccountPage() {
  const { user } = useAdminAuth();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const change = useMutation({
    mutationFn: () => adminApi.changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword }),
    onSuccess: () => {
      setForm(EMPTY);
      setErrors({});
      toast.success("Password changed", { description: "Your other sessions were signed out." });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.details.length) setErrors(Object.fromEntries(err.details.map((d) => [d.field, d.message])));
      else if (err instanceof ApiError && err.status === 400) setErrors({ currentPassword: err.message });
      else toastError(err, "Couldn't change your password");
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!form.currentPassword) next.currentPassword = "Enter your current password";
    if (form.newPassword.length < 12) next.newPassword = "Use at least 12 characters";
    else if (form.newPassword === form.currentPassword) next.newPassword = "Choose a password different from the current one";
    if (form.confirm !== form.newPassword) next.confirm = "Passwords don't match";
    setErrors(next);
    if (!Object.keys(next).length) change.mutate();
  };

  if (!user) return null;
  const set = (key: keyof typeof EMPTY) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <>
      <PageHeader title="My account" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Profile">
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-muted-foreground">Name</dt>
              <dd className="font-medium">{user.name}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">E-mail</dt>
              <dd className="font-medium">{user.email}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Role</dt>
              <dd>
                <Badge tone={user.role === "admin" ? "gold" : "gray"}>{user.role === "admin" ? "Admin" : "Editor"}</Badge>
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Last sign-in</dt>
              <dd className="font-medium">{formatDate(user.lastLoginAt, true)}</dd>
            </div>
          </dl>
          <p className="mt-4 text-xs text-muted-foreground">Ask an admin to change your name or role.</p>
        </Panel>

        <Panel title="Change password" description="Other signed-in devices will be signed out.">
          <form onSubmit={submit} noValidate className="space-y-4">
            <input type="email" autoComplete="username" value={user.email} readOnly hidden />
            <Field label="Current password" htmlFor="pw-current" error={errors.currentPassword}>
              <input id="pw-current" type="password" autoComplete="current-password" value={form.currentPassword} onChange={set("currentPassword")} className={inputClass} aria-invalid={Boolean(errors.currentPassword)} />
            </Field>
            <Field label="New password" htmlFor="pw-new" error={errors.newPassword} hint="At least 12 characters. A passphrase of a few words works well.">
              <input id="pw-new" type="password" autoComplete="new-password" value={form.newPassword} onChange={set("newPassword")} className={inputClass} aria-invalid={Boolean(errors.newPassword)} />
            </Field>
            <Field label="Confirm new password" htmlFor="pw-confirm" error={errors.confirm}>
              <input id="pw-confirm" type="password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} className={inputClass} aria-invalid={Boolean(errors.confirm)} />
            </Field>
            <Button type="submit" variant="primary" loading={change.isPending}>
              Update password
            </Button>
          </form>
        </Panel>
      </div>
    </>
  );
}
