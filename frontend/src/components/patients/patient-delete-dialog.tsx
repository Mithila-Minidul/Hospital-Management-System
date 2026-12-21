"use client";

import { useState } from "react";
import { AppIcon } from "@/components/app-icon";
import { Modal } from "@/components/staff/staff-dialog";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ApiError, deletePatientRequest } from "@/lib/api";

const REMOVED_ITEMS = [
  "Patient demographics and profile photo",
  "Uploaded documents",
  "Appointments and admissions",
  "Medical records and prescriptions",
  "Laboratory tests",
  "Invoices and recorded payments",
];

export function DeletePatientDialog({
  open,
  onClose,
  patientId,
  patientName,
  onDeleted,
}: {
  open: boolean;
  onClose: () => void;
  patientId: string;
  patientName: string;
  onDeleted: (message: string) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState("");

  const matches =
    confirmation.trim().toLowerCase() === patientName.trim().toLowerCase();

  function handleClose() {
    if (pending) return;
    setConfirmation("");
    setError(null);
    onClose();
  }

  async function confirm() {
    if (!matches) return;
    setPending(true);
    setError(null);

    try {
      const result = await deletePatientRequest(patientId);
      onDeleted(result.message);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "The patient record could not be deleted. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Delete patient record"
      description="Permanently remove this patient and everything linked to them."
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={pending}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => void confirm()}
            disabled={pending || !matches}
          >
            <AppIcon name="trash" className="h-4 w-4" />
            {pending ? "Deleting…" : "Delete patient"}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-danger-soft text-danger">
          <AppIcon name="alert" className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0 text-[12.5px] leading-6 text-muted">
          Delete <span className="font-semibold text-ink">{patientName}</span>?
          This permanently removes the patient record and all linked clinical,
          billing and uploaded records. This cannot be undone.
        </div>
      </div>

      <div className="mt-4 rounded-lg border border-danger/20 bg-danger-soft px-3.5 py-3 text-[12px] leading-5 text-danger">
        <p className="font-semibold">Everything below will be removed:</p>
        <ul className="mt-2 grid gap-1 sm:grid-cols-2">
          {REMOVED_ITEMS.map((item) => (
            <li key={item} className="flex items-start gap-1.5">
              <AppIcon name="trash" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-4">
        <Field
          id="delete-patient-confirmation"
          label={`Type ${patientName} to confirm`}
          required
        >
          <Input
            id="delete-patient-confirmation"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            autoComplete="off"
            disabled={pending}
          />
        </Field>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-md border border-danger/20 bg-danger-soft px-3 py-2 text-[11.5px] leading-5 text-danger"
        >
          {error}
        </p>
      ) : null}
    </Modal>
  );
}
