"use client";

import { useState } from "react";
import { AppIcon } from "@/components/app-icon";
import { Modal } from "@/components/staff/staff-dialog";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import {
  ApiError,
  createAdminUserRequest,
  deleteAdminUserRequest,
  resetAdminUserPasswordRequest,
  updateAdminUserRequest,
  updateAdminUserStatusRequest,
  type AdminRole,
  type AdminUser,
  type UpdateAdminUserInput,
} from "@/lib/api";
import { getRoleLabel } from "@/lib/user";
import { AdminSelect } from "./admin-shared";
import { GENDER_OPTIONS } from "./administration-utils";

function ErrorBanner({ message }: { message: string | null }) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="rounded-lg border border-red-200 bg-danger-soft px-3.5 py-3 text-[12.5px] leading-5 text-danger"
    >
      {message}
    </div>
  );
}

export function CreateUserDialog({
  open,
  onClose,
  roles,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  roles: AdminRole[];
  onCreated: (user: AdminUser) => void;
}) {
  const assignableRoles = roles.filter((role) => role.assignable);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [gender, setGender] = useState("");
  const [roleName, setRoleName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedRole = roles.find((role) => role.name === roleName);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (!firstName.trim() || !lastName.trim()) {
      setError("Enter the user's first and last name.");
      return;
    }
    if (!email.trim()) {
      setError("Enter a hospital email address.");
      return;
    }
    if (!roleName) {
      setError("Select a role for this account.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSaving(true);
    try {
      const created = await createAdminUserRequest({
        email: email.trim(),
        password,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        gender: gender || undefined,
        roleName,
      });
      onCreated(created);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "The account could not be created. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add user"
      description="Create an active staff account and assign its role."
      className="max-w-[620px]"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="create-user-form" disabled={saving}>
            <AppIcon name="plus" className="h-4 w-4" />
            {saving ? "Creating…" : "Create user"}
          </Button>
        </>
      }
    >
      <form id="create-user-form" onSubmit={(event) => void submit(event)} className="space-y-4">
        <ErrorBanner message={error} />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="create-user-first-name" label="First name" required>
            <Input
              id="create-user-first-name"
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              autoComplete="off"
              maxLength={80}
              required
            />
          </Field>
          <Field id="create-user-last-name" label="Last name" required>
            <Input
              id="create-user-last-name"
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              autoComplete="off"
              maxLength={80}
              required
            />
          </Field>
        </div>

        <Field id="create-user-email" label="Email" required>
          <Input
            id="create-user-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="off"
            maxLength={160}
            placeholder="name@medicore.test"
            required
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="create-user-role"
            label="Role"
            required
            hint={
              selectedRole?.description ??
              "Controls which modules and actions this user can access."
            }
          >
            <AdminSelect
              id="create-user-role"
              value={roleName}
              onChange={setRoleName}
            >
              <option value="">Select a role</option>
              {assignableRoles.map((role) => (
                <option key={role.id} value={role.name}>
                  {getRoleLabel(role.name)}
                </option>
              ))}
            </AdminSelect>
          </Field>

          <Field id="create-user-gender" label="Gender">
            <AdminSelect
              id="create-user-gender"
              value={gender}
              onChange={setGender}
            >
              {GENDER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </AdminSelect>
          </Field>
        </div>

        <p className="text-[12px] leading-5 text-muted">
          Doctor accounts are created from Staff &gt; Doctors so their clinical
          profile and schedule are linked correctly.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="create-user-password"
            label="Temporary password"
            hint="At least 8 characters."
            required
          >
            <PasswordInput
              id="create-user-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              maxLength={72}
              fieldLabel="temporary password"
              required
            />
          </Field>
          <Field id="create-user-confirm" label="Confirm password" required>
            <PasswordInput
              id="create-user-confirm"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              maxLength={72}
              fieldLabel="password confirmation"
              required
            />
          </Field>
        </div>
      </form>
    </Modal>
  );
}

export function EditUserDialog({
  open,
  onClose,
  user,
  roles,
  onUpdated,
}: {
  open: boolean;
  onClose: () => void;
  user: AdminUser;
  roles: AdminRole[];
  onUpdated: (user: AdminUser) => void;
}) {
  const assignableRoles = roles.filter((role) => role.assignable);
  const [firstName, setFirstName] = useState(user.firstName ?? "");
  const [lastName, setLastName] = useState(user.lastName ?? "");
  const [gender, setGender] = useState(user.gender ?? "");
  const [roleName, setRoleName] = useState(() =>
    roles.some((role) => role.assignable && role.name === user.role.name)
      ? user.role.name
      : "",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedRole = roles.find((role) => role.name === roleName);
  const roleLocked = user.isDoctor && user.role.name === "DOCTOR";

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (!firstName.trim() || !lastName.trim()) {
      setError("Enter the user's first and last name.");
      return;
    }

    const patch: UpdateAdminUserInput = {};
    if (firstName.trim() !== (user.firstName ?? "")) patch.firstName = firstName.trim();
    if (lastName.trim() !== (user.lastName ?? "")) patch.lastName = lastName.trim();
    if ((gender || null) !== (user.gender ?? null)) patch.gender = gender || null;
    if (!roleLocked && roleName && roleName !== user.role.name) {
      patch.roleName = roleName;
    }

    if (Object.keys(patch).length === 0) {
      setError("No changes to save.");
      return;
    }

    setSaving(true);
    try {
      const updated = await updateAdminUserRequest(user.id, patch);
      onUpdated(updated);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "The account could not be updated. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit user"
      description={`${user.email} · ${getRoleLabel(user.role.name)}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="edit-user-form" disabled={saving}>
            <AppIcon name="check" className="h-4 w-4" />
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </>
      }
    >
      <form id="edit-user-form" onSubmit={(event) => void submit(event)} className="space-y-4">
        <ErrorBanner message={error} />

        {user.status === "PENDING" && user.role.name === "UNASSIGNED" ? (
          <div className="rounded-lg border border-amber-200 bg-warning-soft px-3.5 py-3 text-[12.5px] leading-5 text-warning">
            This account is awaiting approval. Assign a staff role first, then
            approve the account from the users list.
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="edit-user-first-name" label="First name" required>
            <Input
              id="edit-user-first-name"
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              autoComplete="off"
              maxLength={80}
              required
            />
          </Field>
          <Field id="edit-user-last-name" label="Last name" required>
            <Input
              id="edit-user-last-name"
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              autoComplete="off"
              maxLength={80}
              required
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="edit-user-role"
            label="Role"
            hint={
              roleLocked
                ? "Doctor accounts keep the DOCTOR role. Manage clinical details under Staff > Doctors."
                : selectedRole?.description ??
                  "Controls which modules and actions this user can access."
            }
          >
            <AdminSelect
              id="edit-user-role"
              value={roleName}
              disabled={roleLocked}
              onChange={setRoleName}
            >
              {roleLocked ? (
                <option value={user.role.name}>
                  {getRoleLabel(user.role.name)}
                </option>
              ) : (
                <>
                  <option value="">Select a role</option>
                  {assignableRoles.map((role) => (
                    <option key={role.id} value={role.name}>
                      {getRoleLabel(role.name)}
                    </option>
                  ))}
                </>
              )}
            </AdminSelect>
          </Field>

          <Field id="edit-user-gender" label="Gender">
            <AdminSelect
              id="edit-user-gender"
              value={gender}
              onChange={setGender}
            >
              {GENDER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </AdminSelect>
          </Field>
        </div>
      </form>
    </Modal>
  );
}

export function ResetPasswordDialog({
  open,
  onClose,
  user,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  user: AdminUser;
  onSuccess: (message: string) => void;
}) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSaving(true);
    try {
      const result = await resetAdminUserPasswordRequest(user.id, newPassword);
      onSuccess(result.message);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "The password could not be reset. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Reset password"
      description={`Set a new password for ${user.fullName} (${user.email}). Existing sessions will be signed out.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="reset-password-form" disabled={saving}>
            <AppIcon name="lock" className="h-4 w-4" />
            {saving ? "Resetting…" : "Reset password"}
          </Button>
        </>
      }
    >
      <form
        id="reset-password-form"
        onSubmit={(event) => void submit(event)}
        className="space-y-4"
      >
        <ErrorBanner message={error} />

        <Field
          id="reset-user-password"
          label="New password"
          hint="At least 8 characters. Share it securely with the user."
          required
        >
          <PasswordInput
            id="reset-user-password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            autoComplete="new-password"
            maxLength={72}
            fieldLabel="new password"
            required
          />
        </Field>

        <Field id="reset-user-confirm" label="Confirm new password" required>
          <PasswordInput
            id="reset-user-confirm"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            autoComplete="new-password"
            maxLength={72}
            fieldLabel="password confirmation"
            required
          />
        </Field>
      </form>
    </Modal>
  );
}

export function ChangeUserStatusDialog({
  open,
  onClose,
  user,
  nextStatus,
  onUpdated,
}: {
  open: boolean;
  onClose: () => void;
  user: AdminUser;
  nextStatus: "ACTIVE" | "SUSPENDED";
  onUpdated: (user: AdminUser) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const suspending = nextStatus === "SUSPENDED";
  const approving = nextStatus === "ACTIVE" && user.status === "PENDING";
  const title = suspending
    ? "Suspend user"
    : approving
      ? "Approve access"
      : "Reactivate user";
  const confirmLabel = suspending
    ? "Suspend user"
    : approving
      ? "Approve user"
      : "Reactivate user";

  async function confirm() {
    setPending(true);
    setError(null);
    try {
      const updated = await updateAdminUserStatusRequest(user.id, nextStatus);
      onUpdated(updated);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "The account status could not be changed. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button
            variant={suspending ? "danger" : "primary"}
            onClick={() => void confirm()}
            disabled={pending}
          >
            <AppIcon
              name={suspending ? "alert" : approving ? "check" : "refresh"}
              className="h-4 w-4"
            />
            {pending ? "Working…" : confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <span
          className={
            suspending
              ? "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-danger-soft text-danger"
              : "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700"
          }
        >
          <AppIcon
            name={suspending ? "alert" : "shield"}
            className="h-[18px] w-[18px]"
          />
        </span>
        <div className="min-w-0 text-[12.5px] leading-6 text-muted">
          {suspending ? (
            <>
              Suspend <span className="font-semibold text-ink">{user.fullName}</span>?{" "}
              They will be signed out immediately and cannot sign in again until
              the account is reactivated.
            </>
          ) : approving ? (
            <>
              Activate{" "}
              <span className="font-semibold text-ink">{user.fullName}</span> as{" "}
              <span className="font-semibold text-ink">
                {getRoleLabel(user.role.name)}
              </span>
              ? They will be able to sign in with their existing password.
            </>
          ) : (
            <>
              Restore sign-in access for{" "}
              <span className="font-semibold text-ink">{user.fullName}</span>?
              Their role and permissions stay the same.
            </>
          )}
        </div>
      </div>

      <ErrorBanner message={error} />
    </Modal>
  );
}

export function DeleteUserDialog({
  open,
  onClose,
  user,
  onDeleted,
}: {
  open: boolean;
  onClose: () => void;
  user: AdminUser;
  onDeleted: (user: AdminUser, message: string) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState("");

  const matches =
    confirmation.trim().toLowerCase() === user.email.toLowerCase();

  async function confirm() {
    if (!matches) return;
    setPending(true);
    setError(null);

    try {
      const result = await deleteAdminUserRequest(user.id);
      onDeleted(user, result.message);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "The account could not be deleted. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Delete user account"
      description="Permanently remove this account and everything linked to it."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => void confirm()}
            disabled={pending || !matches}
          >
            <AppIcon name="trash" className="h-4 w-4" />
            {pending ? "Deleting…" : "Delete account"}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-danger-soft text-danger">
          <AppIcon name="alert" className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0 text-[12.5px] leading-6 text-muted">
          Delete{" "}
          <span className="font-semibold text-ink">{user.fullName}</span>? The
          account, staff or doctor profile, linked appointments, medical
          records, laboratory tests, attendance and leave records, audit
          entries, and the Cloudinary profile photo will be permanently
          removed. This cannot be undone.
        </div>
      </div>

      <div className="mt-4 rounded-lg border border-danger/20 bg-danger-soft px-3.5 py-3 text-[12px] leading-5 text-danger">
        {user.status === "PENDING"
          ? "Pending accounts can be deleted directly. Assigning a role is not required."
          : "Only pending or suspended accounts can be deleted. This account is suspended."}
      </div>

      <div className="mt-4">
        <Field
          id="delete-user-confirmation"
          label={`Type ${user.email} to confirm`}
          required
        >
          <Input
            id="delete-user-confirmation"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            autoComplete="off"
            spellCheck={false}
            placeholder={user.email}
            disabled={pending}
          />
        </Field>
      </div>

      <ErrorBanner message={error} />
    </Modal>
  );
}
