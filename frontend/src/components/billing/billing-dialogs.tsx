"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { AppIcon } from "@/components/app-icon";
import { DoctorAvatar } from "@/components/staff/doctor-avatar";
import { PatientAvatar } from "@/components/patients/patient-avatar";
import { Modal } from "@/components/staff/staff-dialog";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, inputClassName } from "@/components/ui/input";
import {
  ApiError,
  admissionsRequest,
  appointmentsRequest,
  createInvoiceRequest,
  labTestsRequest,
  patientsRequest,
  prescriptionsRequest,
  recordPaymentRequest,
  type Admission,
  type Appointment,
  type CreateInvoiceInput,
  type InvoiceCategory,
  type LabTest,
  type PatientSummary,
  type PaymentMethod,
  type Prescription,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatCurrency, formatDate } from "@/lib/format";
import {
  INVOICE_CATEGORY_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
} from "./billing-utils";

function Select({
  id,
  value,
  onChange,
  children,
  disabled,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <div className="relative">
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={cn(inputClassName, "appearance-none pr-8 text-[13px]")}
      >
        {children}
      </select>
      <AppIcon
        name="chevronDown"
        className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle"
      />
    </div>
  );
}

type LineRow = {
  description: string;
  category: InvoiceCategory;
  quantity: string;
  unitPrice: string;
};

const emptyLine = (): LineRow => ({
  description: "",
  category: "OTHER",
  quantity: "1",
  unitPrice: "",
});

export function CreateInvoiceDialog({
  open,
  onClose,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess: (invoiceId: string) => void;
}) {
  const [patientSearch, setPatientSearch] = useState("");
  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [patientId, setPatientId] = useState("");
  const [selectedPatient, setSelectedPatient] = useState<PatientSummary | null>(null);
  const [patientFocused, setPatientFocused] = useState(false);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [labTests, setLabTests] = useState<LabTest[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [admissions, setAdmissions] = useState<Admission[]>([]);
  const [appointmentId, setAppointmentId] = useState("");
  const [labOrderId, setLabOrderId] = useState("");
  const [prescriptionId, setPrescriptionId] = useState("");
  const [admissionId, setAdmissionId] = useState("");
  const [lines, setLines] = useState<LineRow[]>([emptyLine()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || patientId) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void patientsRequest({ search: patientSearch.trim() || undefined, pageSize: 20 })
        .then((r) => {
          if (active) setPatients(r.items);
        })
        .catch(() => {
          if (active) setPatients([]);
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, patientSearch, patientId]);

  useEffect(() => {
    if (!open || !patientId) return;
    let active = true;
    void Promise.allSettled([
      appointmentsRequest({ patientId, status: "COMPLETED", pageSize: 50 }),
      labTestsRequest({ patientId, status: "VERIFIED", pageSize: 50 }),
      prescriptionsRequest({ patientId, status: "DISPENSED", pageSize: 50 }),
      admissionsRequest({ patientId, pageSize: 50 }),
    ]).then(([a, l, p, ad]) => {
      if (!active) return;
      if (a.status === "fulfilled") setAppointments(a.value.items);
      if (l.status === "fulfilled") setLabTests(l.value.items);
      if (p.status === "fulfilled") setPrescriptions(p.value.items);
      if (ad.status === "fulfilled") setAdmissions(ad.value.items);
    });
    return () => {
      active = false;
    };
  }, [open, patientId]);

  function resetSources() {
    setAppointmentId("");
    setLabOrderId("");
    setPrescriptionId("");
    setAdmissionId("");
    setAppointments([]);
    setLabTests([]);
    setPrescriptions([]);
    setAdmissions([]);
  }

  function updateLine(index: number, patch: Partial<LineRow>) {
    setLines((prev) => prev.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  }

  const manualTotal = lines.reduce((sum, l) => {
    const q = Number(l.quantity) || 0;
    const p = Number(l.unitPrice) || 0;
    return sum + q * p;
  }, 0);

  async function submit() {
    setError(null);
    setFieldError(null);

    if (!patientId) {
      setFieldError("Select the patient for this invoice.");
      return;
    }

    const items = lines
      .filter((l) => l.description.trim() || l.unitPrice.trim())
      .map((l) => ({
        description: l.description.trim(),
        category: l.category,
        quantity: Number(l.quantity) || 1,
        unitPrice: Number(l.unitPrice),
      }));

    for (const item of items) {
      if (item.description.length < 2) {
        setFieldError("Each charge line needs a description of at least 2 characters.");
        return;
      }
      if (!(item.unitPrice > 0)) {
        setFieldError("Each charge line needs a unit price greater than zero.");
        return;
      }
      if (!(item.quantity >= 1)) {
        setFieldError("Each charge line needs a quantity of at least 1.");
        return;
      }
    }

    const sources: CreateInvoiceInput["sources"] = {};
    if (appointmentId) sources.appointmentId = appointmentId;
    if (labOrderId) sources.labOrderId = labOrderId;
    if (prescriptionId) sources.prescriptionId = prescriptionId;
    if (admissionId) sources.admissionId = admissionId;

    if (items.length === 0 && Object.keys(sources).length === 0) {
      setFieldError("Add at least one charge line or select a source document.");
      return;
    }

    setSaving(true);
    try {
      const invoice = await createInvoiceRequest({
        patientId,
        items: items.length ? items : undefined,
        sources: Object.keys(sources).length ? sources : undefined,
      });
      onSuccess(invoice.id);
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : "The invoice could not be created. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  const selectedAppointment =
    appointments.find((appointment) => appointment.id === appointmentId) ??
    null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create invoice"
      description="Bill a patient from completed care or add manual charge lines."
      className="max-w-[720px]"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={saving}>
            <AppIcon name="billing" className="h-4 w-4" />
            {saving ? "Creating…" : "Create invoice"}
          </Button>
        </>
      }
    >
      <div className="max-h-[65dvh] space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
        {error ? (
          <div role="alert" className="rounded-lg border border-red-200 bg-danger-soft px-3.5 py-3 text-[12.5px] leading-5 text-danger">
            {error}
          </div>
        ) : null}
        {fieldError ? (
          <div role="alert" className="rounded-lg border border-amber-200 bg-warning-soft px-3.5 py-3 text-[12.5px] leading-5 text-warning">
            {fieldError}
          </div>
        ) : null}

        <Field id="invoice-patient" label="Patient" required>
          <div className="relative">
            <Input
              id="invoice-patient"
              value={
                selectedPatient
                  ? `${selectedPatient.firstName} ${selectedPatient.lastName}`
                  : patientSearch
              }
              onFocus={() => setPatientFocused(true)}
              onBlur={() => setPatientFocused(false)}
              onKeyDown={(e) => {
                if (e.key === "Escape") e.currentTarget.blur();
              }}
              onChange={(e) => {
                if (selectedPatient) {
                  setSelectedPatient(null);
                  setPatientId("");
                  resetSources();
                }
                setPatientSearch(e.target.value);
              }}
              placeholder="Start typing a patient name…"
              autoComplete="off"
            />
            {!selectedPatient &&
            patientFocused &&
            patientSearch.trim() &&
            patients.length > 0 ? (
              <ul className="absolute inset-x-0 top-full z-10 mt-1 max-h-44 overflow-y-auto rounded-lg border border-line bg-surface shadow-card">
                {patients.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      className="w-full px-3 py-2 text-left text-[13px] text-ink transition-colors hover:bg-slate-50"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setSelectedPatient(p);
                        setPatientId(p.id);
                        setPatientSearch("");
                        setPatientFocused(false);
                        resetSources();
                      }}
                    >
                      <span className="flex items-center gap-2">
                        <PatientAvatar
                          name={`${p.firstName} ${p.lastName}`}
                          src={p.photoUrl}
                          size="xs"
                        />
                        {p.firstName} {p.lastName}
                      </span>
                      <span className="ml-2 text-[11px] text-subtle">
                        Age {p.age}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          {selectedPatient ? (
            <div className="mt-2 flex items-center gap-2 rounded-md border border-line bg-slate-50/60 px-2.5 py-2">
              <PatientAvatar
                name={`${selectedPatient.firstName} ${selectedPatient.lastName}`}
                src={selectedPatient.photoUrl}
                size="xs"
              />
              <span className="truncate text-[12px] text-muted">
                {selectedPatient.firstName} {selectedPatient.lastName}
              </span>
            </div>
          ) : null}
        </Field>

        <fieldset disabled={!patientId} className="space-y-4 disabled:opacity-50">
          <legend className="text-[12.5px] font-semibold text-ink">
            Charges from patient activity
          </legend>
          <p className="text-[12px] leading-5 text-muted">
            Select a document to bill it at its recorded charge. A document can
            only be billed once.
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="invoice-appointment" label="Completed appointment">
              <Select id="invoice-appointment" value={appointmentId} onChange={setAppointmentId}>
                <option value="">None</option>
                {appointments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {formatDate(a.dateTime)} — Dr {a.doctor.fullName}
                  </option>
                ))}
              </Select>
              {selectedAppointment ? (
                <div className="mt-2 flex items-center gap-2 rounded-md border border-line bg-slate-50/60 px-2.5 py-2">
                  <DoctorAvatar
                    name={selectedAppointment.doctor.fullName}
                    src={selectedAppointment.doctor.avatarUrl}
                    size="xs"
                  />
                  <span className="truncate text-[12px] text-muted">
                    Dr {selectedAppointment.doctor.fullName}
                  </span>
                </div>
              ) : null}
            </Field>
            <Field id="invoice-lab" label="Verified lab test">
              <Select id="invoice-lab" value={labOrderId} onChange={setLabOrderId}>
                <option value="">None</option>
                {labTests.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.testName} · {formatCurrency(t.price)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field id="invoice-prescription" label="Dispensed prescription">
              <Select id="invoice-prescription" value={prescriptionId} onChange={setPrescriptionId}>
                <option value="">None</option>
                {prescriptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {formatDate(p.createdAt)} · {p.itemCount} item(s) · {formatCurrency(p.total)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field id="invoice-admission" label="Admission">
              <Select id="invoice-admission" value={admissionId} onChange={setAdmissionId}>
                <option value="">None</option>
                {admissions.map((a) => (
                  <option key={a.id} value={a.id}>
                    {formatDate(a.admissionDate)}
                    {a.ward ? ` — ${a.ward.name}` : ""} · {a.statusLabel}
                    {a.billingAmount != null ? ` · ${formatCurrency(a.billingAmount)}` : ""}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </fieldset>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-[12.5px] font-semibold text-ink">Manual charge lines</p>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setLines((prev) => [...prev, emptyLine()])}
            >
              <AppIcon name="plus" className="h-3.5 w-3.5" />
              Add line
            </Button>
          </div>

          {lines.map((line, index) => (
            <div key={index} className="grid gap-3 rounded-lg border border-line p-3 sm:grid-cols-[1fr_130px_80px_110px_auto]">
              <Input
                aria-label="Description"
                value={line.description}
                onChange={(e) => updateLine(index, { description: e.target.value })}
                placeholder="Description"
              />
              <Select
                id={`invoice-line-category-${index}`}
                value={line.category}
                onChange={(v) => updateLine(index, { category: v as InvoiceCategory })}
              >
                {INVOICE_CATEGORY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </Select>
              <Input
                aria-label="Quantity"
                type="number" min={1} step={1}
                value={line.quantity}
                onChange={(e) => updateLine(index, { quantity: e.target.value })}
              />
              <Input
                aria-label="Unit price"
                type="number" min={0} step="0.01"
                value={line.unitPrice}
                onChange={(e) => updateLine(index, { unitPrice: e.target.value })}
                placeholder="Rs 0.00"
              />
              <Button
                size="sm" variant="ghost"
                aria-label="Remove line"
                onClick={() => setLines((prev) => prev.filter((_, i) => i !== index))}
              >
                <AppIcon name="close" className="h-4 w-4" />
              </Button>
            </div>
          ))}

          <p className="text-right text-[13px] text-muted">
            Manual lines total:{" "}
            <span className="font-semibold text-ink">{formatCurrency(manualTotal)}</span>
          </p>
        </div>
      </div>
    </Modal>
  );
}

export function RecordPaymentDialog({
  open,
  onClose,
  onSuccess,
  invoiceId,
  balanceDue,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  invoiceId: string;
  balanceDue: number;
}) {
  const [amount, setAmount] = useState(() => String(balanceDue));
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [reference, setReference] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    const value = Number(amount);
    if (!(value > 0)) {
      setError("Enter an amount greater than zero.");
      return;
    }
    if (value > balanceDue) {
      setError(`Amount exceeds the balance due of ${formatCurrency(balanceDue)}.`);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await recordPaymentRequest(invoiceId, {
        amount: value,
        paymentMethod: method,
        reference: reference.trim() || undefined,
      });
      onSuccess();
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : "The payment could not be recorded. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record payment"
      description={`Balance due: ${formatCurrency(balanceDue)}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={saving}>
            {saving ? "Recording…" : "Record payment"}
          </Button>
        </>
      }
    >
      <div className="space-y-4 px-5 py-5 sm:px-6">
        {error ? (
          <div role="alert" className="rounded-lg border border-red-200 bg-danger-soft px-3.5 py-3 text-[12.5px] leading-5 text-danger">
            {error}
          </div>
        ) : null}
        <Field id="payment-amount" label="Amount (Rs)" required>
          <Input
            id="payment-amount"
            type="number" min={0} step="0.01" inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            max={balanceDue}
          />
        </Field>
        <Field id="payment-method" label="Payment method" required>
          <Select id="payment-method" value={method} onChange={(v) => setMethod(v as PaymentMethod)}>
            {PAYMENT_METHOD_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </Select>
        </Field>
        <Field id="payment-reference" label="Reference" hint="Optional — cheque, transfer or insurance reference.">
          <Input
            id="payment-reference"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            maxLength={100}
          />
        </Field>
      </div>
    </Modal>
  );
}
