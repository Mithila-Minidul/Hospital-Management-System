"use client";

import { useState } from "react";
import { AppIcon } from "@/components/app-icon";
import { DoctorAvatar } from "@/components/staff/doctor-avatar";
import { PatientAvatar } from "@/components/patients/patient-avatar";
import { Avatar } from "@/components/ui/avatar";
import { Modal } from "@/components/staff/staff-dialog";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, inputClassName } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import {
  ApiError,
  adjustStockRequest,
  cancelPrescriptionRequest,
  createMedicineRequest,
  deleteMedicineRequest,
  dispensePrescriptionRequest,
  updateMedicineRequest,
  type CreateMedicineInput,
  type Medicine,
  type MedicineDetail,
  type Prescription,
  type UpdateMedicineInput,
} from "@/lib/api";
import { formatCurrency, formatShortDate } from "@/lib/format";
import {
  MEDICINE_CATEGORY_OPTIONS,
  MEDICINE_FORM_OPTIONS,
  MEDICINE_UNIT_OPTIONS,
  expiryStatus,
  stockMovementTone,
  stockStatusTone,
} from "./pharmacy-utils";

function todayDateValue(): string {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

export function AddMedicineDialog({
  open,
  onClose,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<CreateMedicineInput["category"]>(
    "ANALGESIC",
  );
  const [form, setForm] = useState<CreateMedicineInput["form"]>("TABLET");
  const [strength, setStrength] = useState("");
  const [unit, setUnit] = useState<CreateMedicineInput["unit"]>("tablet");
  const [batchNumber, setBatchNumber] = useState("");
  const [supplier, setSupplier] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [stockQuantity, setStockQuantity] = useState("");
  const [price, setPrice] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    category?: string;
    form?: string;
    unit?: string;
    price?: string;
    expiryDate?: string;
    stockQuantity?: string;
  }>({});

  const minDate = todayDateValue();

  async function submit() {
    const nextErrors: typeof fieldErrors = {};

    if (!name.trim()) nextErrors.name = "Enter the medicine name.";
    if (!category) nextErrors.category = "Select a category.";
    if (!form) nextErrors.form = "Select a form.";
    if (!unit) nextErrors.unit = "Select a unit.";
    if (!price || Number(price) <= 0)
      nextErrors.price = "Enter a valid price.";
    if (!expiryDate) nextErrors.expiryDate = "Select an expiry date.";
    else if (expiryDate < todayDateValue())
      nextErrors.expiryDate = "Expiry date cannot be in the past.";
    if (stockQuantity && Number(stockQuantity) < 0)
      nextErrors.stockQuantity = "Stock cannot be negative.";

    setFieldErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    setError(null);

    try {
      await createMedicineRequest({
        name: name.trim(),
        category,
        form,
        strength: strength.trim() || undefined,
        unit,
        batchNumber: batchNumber.trim() || undefined,
        supplier: supplier.trim() || undefined,
        location: location.trim() || undefined,
        description: description.trim() || undefined,
        stockQuantity: stockQuantity ? Number(stockQuantity) : undefined,
        price: Number(price),
        expiryDate,
        isActive,
      });
      onSuccess();
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : "The medicine could not be created. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add medicine"
      description="Add a new medicine to the pharmacy inventory."
      className="max-w-[640px]"
      footer={
        <>
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={saving}
            className="h-9"
          >
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={saving} className="h-9">
            {saving ? "Adding…" : "Add medicine"}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <Field
          id="pharmacy-medicine-name"
          label="Medicine name"
          required
          error={fieldErrors.name}
        >
          <Input
            id="pharmacy-medicine-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Paracetamol 500 mg"
            maxLength={160}
            aria-invalid={Boolean(fieldErrors.name)}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="pharmacy-medicine-category"
            label="Category"
            required
            error={fieldErrors.category}
          >
            <div className="relative">
              <select
                id="pharmacy-medicine-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as CreateMedicineInput["category"])}
                className={cn(inputClassName, "appearance-none pr-8 text-[13px]")}
                aria-invalid={Boolean(fieldErrors.category)}
              >
                {MEDICINE_CATEGORY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <AppIcon
                name="chevronDown"
                className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle"
              />
            </div>
          </Field>

          <Field
            id="pharmacy-medicine-form"
            label="Form"
            required
            error={fieldErrors.form}
          >
            <div className="relative">
              <select
                id="pharmacy-medicine-form"
                value={form}
                onChange={(e) => setForm(e.target.value as CreateMedicineInput["form"])}
                className={cn(inputClassName, "appearance-none pr-8 text-[13px]")}
                aria-invalid={Boolean(fieldErrors.form)}
              >
                {MEDICINE_FORM_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <AppIcon
                name="chevronDown"
                className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle"
              />
            </div>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field
            id="pharmacy-medicine-strength"
            label="Strength"
            hint="Optional, e.g. 500 mg, 100 IU/mL"
          >
            <Input
              id="pharmacy-medicine-strength"
              value={strength}
              onChange={(e) => setStrength(e.target.value)}
              placeholder="500 mg"
              maxLength={60}
            />
          </Field>

          <Field
            id="pharmacy-medicine-unit"
            label="Unit"
            required
            error={fieldErrors.unit}
          >
            <div className="relative">
              <select
                id="pharmacy-medicine-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value as CreateMedicineInput["unit"])}
                className={cn(inputClassName, "appearance-none pr-8 text-[13px]")}
                aria-invalid={Boolean(fieldErrors.unit)}
              >
                {MEDICINE_UNIT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <AppIcon
                name="chevronDown"
                className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle"
              />
            </div>
          </Field>

          <Field
            id="pharmacy-medicine-batch"
            label="Batch number"
            hint="Optional"
          >
            <Input
              id="pharmacy-medicine-batch"
              value={batchNumber}
              onChange={(e) => setBatchNumber(e.target.value)}
              placeholder="BATCH-24118"
              maxLength={60}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="pharmacy-medicine-supplier"
            label="Supplier"
            hint="Optional"
          >
            <Input
              id="pharmacy-medicine-supplier"
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              placeholder="Ceylon Pharma Distributors"
              maxLength={160}
            />
          </Field>

          <Field
            id="pharmacy-medicine-location"
            label="Location"
            hint="Optional, e.g. Shelf A1, Cold room 1"
          >
            <Input
              id="pharmacy-medicine-location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Shelf A1"
              maxLength={120}
            />
          </Field>
        </div>

        <Field
          id="pharmacy-medicine-description"
          label="Description"
          hint="Optional"
        >
          <textarea
            id="pharmacy-medicine-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            maxLength={500}
            className={cn(inputClassName, "h-auto resize-y py-2 leading-6")}
            placeholder="First-line analgesic and antipyretic for mild to moderate pain."
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field
            id="pharmacy-medicine-stock"
            label="Opening stock"
            hint="Optional, default 0"
          >
            <Input
              id="pharmacy-medicine-stock"
              type="number"
              value={stockQuantity}
              onChange={(e) => setStockQuantity(e.target.value)}
              min="0"
              max="1000000"
              placeholder="0"
              aria-invalid={Boolean(fieldErrors.stockQuantity)}
            />
          </Field>

          <Field
            id="pharmacy-medicine-price"
            label="Price per unit"
            required
            error={fieldErrors.price}
            hint="Price per unit in local currency"
          >
            <Input
              id="pharmacy-medicine-price"
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              min="0"
              step="0.01"
              max="10000000"
              placeholder="2.50"
              aria-invalid={Boolean(fieldErrors.price)}
            />
          </Field>

          <Field
            id="pharmacy-medicine-expiry"
            label="Expiry date"
            required
            error={fieldErrors.expiryDate}
          >
            <Input
              id="pharmacy-medicine-expiry"
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              min={minDate}
              aria-invalid={Boolean(fieldErrors.expiryDate)}
            />
          </Field>
        </div>

        <Field
          id="pharmacy-medicine-active"
          label="Active"
        >
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              id="pharmacy-medicine-active"
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-line text-brand-700 focus:ring-2 focus:ring-brand-500"
            />
            <span className="text-[13px] text-ink">Available for prescribing and dispensing</span>
          </label>
        </Field>

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-danger-soft px-3 py-2.5 text-[12.5px] leading-5 text-danger"
          >
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

export function EditMedicineDialog({
  open,
  medicine,
  onClose,
  onSuccess,
}: {
  open: boolean;
  medicine: Medicine | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [name, setName] = useState(medicine?.name ?? "");
  const [category, setCategory] = useState<UpdateMedicineInput["category"]>(
    medicine?.category ?? "ANALGESIC",
  );
  const [form, setForm] = useState<UpdateMedicineInput["form"]>(
    medicine?.form ?? "TABLET",
  );
  const [strength, setStrength] = useState(medicine?.strength ?? "");
  const [unit, setUnit] = useState<UpdateMedicineInput["unit"]>(
    medicine?.unit ?? "tablet",
  );
  const [batchNumber, setBatchNumber] = useState(medicine?.batchNumber ?? "");
  const [supplier, setSupplier] = useState(medicine?.supplier ?? "");
  const [location, setLocation] = useState(medicine?.location ?? "");
  const [description, setDescription] = useState(medicine?.description ?? "");
  const [price, setPrice] = useState(
    medicine ? String(medicine.price) : "",
  );
  const [expiryDate, setExpiryDate] = useState(
    medicine?.expiryDate.split("T")[0] ?? "",
  );
  const [isActive, setIsActive] = useState(medicine?.isActive ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    price?: string;
    expiryDate?: string;
  }>({});

  async function submit() {
    if (!medicine) return;

    const nextErrors: typeof fieldErrors = {};

    if (!name.trim()) nextErrors.name = "Enter the medicine name.";
    if (!price || Number(price) <= 0)
      nextErrors.price = "Enter a valid price.";
    if (!expiryDate) nextErrors.expiryDate = "Select an expiry date.";
    else if (
      expiryDate < todayDateValue() &&
      expiryDate !== medicine.expiryDate.split("T")[0]
    )
      nextErrors.expiryDate = "Expiry date cannot be in the past.";

    setFieldErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    setError(null);

    try {
      await updateMedicineRequest(medicine.id, {
        name: name.trim(),
        category,
        form,
        strength: strength.trim() || undefined,
        unit,
        batchNumber: batchNumber.trim() || undefined,
        supplier: supplier.trim() || undefined,
        location: location.trim() || undefined,
        description: description.trim() || undefined,
        price: Number(price),
        expiryDate,
        isActive,
      });
      onSuccess();
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : "The medicine could not be updated. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (!medicine) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit medicine"
      description={`Update details for ${medicine.name}.`}
      className="max-w-[640px]"
      footer={
        <>
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={saving}
            className="h-9"
          >
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={saving} className="h-9">
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <Field
          id="pharmacy-medicine-name"
          label="Medicine name"
          required
          error={fieldErrors.name}
        >
          <Input
            id="pharmacy-medicine-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={160}
            aria-invalid={Boolean(fieldErrors.name)}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="pharmacy-medicine-category"
            label="Category"
            required
          >
            <div className="relative">
              <select
                id="pharmacy-medicine-category"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as UpdateMedicineInput["category"])
                }
                className={cn(inputClassName, "appearance-none pr-8 text-[13px]")}
              >
                {MEDICINE_CATEGORY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <AppIcon
                name="chevronDown"
                className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle"
              />
            </div>
          </Field>

          <Field
            id="pharmacy-medicine-form"
            label="Form"
            required
          >
            <div className="relative">
              <select
                id="pharmacy-medicine-form"
                value={form}
                onChange={(e) =>
                  setForm(e.target.value as UpdateMedicineInput["form"])
                }
                className={cn(inputClassName, "appearance-none pr-8 text-[13px]")}
              >
                {MEDICINE_FORM_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <AppIcon
                name="chevronDown"
                className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle"
              />
            </div>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field
            id="pharmacy-medicine-strength"
            label="Strength"
            hint="Optional, e.g. 500 mg, 100 IU/mL"
          >
            <Input
              id="pharmacy-medicine-strength"
              value={strength}
              onChange={(e) => setStrength(e.target.value)}
              placeholder="500 mg"
              maxLength={60}
            />
          </Field>

          <Field
            id="pharmacy-medicine-unit"
            label="Unit"
            required
          >
            <div className="relative">
              <select
                id="pharmacy-medicine-unit"
                value={unit}
                onChange={(e) =>
                  setUnit(e.target.value as UpdateMedicineInput["unit"])
                }
                className={cn(inputClassName, "appearance-none pr-8 text-[13px]")}
              >
                {MEDICINE_UNIT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <AppIcon
                name="chevronDown"
                className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle"
              />
            </div>
          </Field>

          <Field
            id="pharmacy-medicine-batch"
            label="Batch number"
            hint="Optional"
          >
            <Input
              id="pharmacy-medicine-batch"
              value={batchNumber}
              onChange={(e) => setBatchNumber(e.target.value)}
              placeholder="BATCH-24118"
              maxLength={60}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="pharmacy-medicine-supplier"
            label="Supplier"
            hint="Optional"
          >
            <Input
              id="pharmacy-medicine-supplier"
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              placeholder="Ceylon Pharma Distributors"
              maxLength={160}
            />
          </Field>

          <Field
            id="pharmacy-medicine-location"
            label="Location"
            hint="Optional, e.g. Shelf A1, Cold room 1"
          >
            <Input
              id="pharmacy-medicine-location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Shelf A1"
              maxLength={120}
            />
          </Field>
        </div>

        <Field
          id="pharmacy-medicine-description"
          label="Description"
          hint="Optional"
        >
          <textarea
            id="pharmacy-medicine-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            maxLength={500}
            className={cn(inputClassName, "h-auto resize-y py-2 leading-6")}
            placeholder="First-line analgesic and antipyretic for mild to moderate pain."
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field
            id="pharmacy-medicine-price"
            label="Price per unit"
            required
            error={fieldErrors.price}
            hint="Price per unit in local currency"
          >
            <Input
              id="pharmacy-medicine-price"
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              min="0"
              step="0.01"
              max="10000000"
              placeholder="2.50"
              aria-invalid={Boolean(fieldErrors.price)}
            />
          </Field>

          <Field
            id="pharmacy-medicine-expiry"
            label="Expiry date"
            required
            error={fieldErrors.expiryDate}
          >
            <Input
              id="pharmacy-medicine-expiry"
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              min={todayDateValue()}
              aria-invalid={Boolean(fieldErrors.expiryDate)}
            />
          </Field>

          <Field
            id="pharmacy-medicine-active"
            label="Active"
          >
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                id="pharmacy-medicine-active"
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-line text-brand-700 focus:ring-2 focus:ring-brand-500"
              />
              <span className="text-[13px] text-ink">
                Available for prescribing and dispensing
              </span>
            </label>
          </Field>
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-danger-soft px-3 py-2.5 text-[12.5px] leading-5 text-danger"
          >
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

export function DeleteMedicineDialog({
  open,
  medicine,
  onClose,
  onSuccess,
}: {
  open: boolean;
  medicine: Medicine | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!medicine) return;
    setSaving(true);
    setError(null);

    try {
      await deleteMedicineRequest(medicine.id);
      onSuccess();
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : "The medicine could not be deleted. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (!medicine) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Delete medicine"
      description={`Delete ${medicine.name}? This action cannot be undone.`}
      footer={
        <>
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={saving}
            className="h-9"
          >
            Keep medicine
          </Button>
          <Button
            variant="danger"
            onClick={() => void submit()}
            disabled={saving}
            className="h-9"
          >
            {saving ? "Deleting…" : "Delete medicine"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-[12.5px] leading-6 text-muted">
          This medicine will be permanently removed from the inventory. This
          action is only allowed if the medicine has no prescription or stock
          movement history.
        </p>
        <div className="rounded-lg border border-line bg-slate-50/70 px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
            Medicine to delete
          </p>
          <p className="mt-1 text-[13px] font-medium text-ink">{medicine.name}</p>
          <p className="mt-0.5 text-[11.5px] text-muted">
            {medicine.categoryLabel} · {medicine.formLabel} · Stock:{" "}
            {medicine.stockQuantity}
          </p>
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-danger-soft px-3 py-2.5 text-[12.5px] leading-5 text-danger"
          >
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

export function AdjustStockDialog({
  open,
  medicine,
  onClose,
  onSuccess,
}: {
  open: boolean;
  medicine: Medicine | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    quantity?: string;
    reason?: string;
  }>({});

  async function submit() {
    if (!medicine) return;

    const nextErrors: typeof fieldErrors = {};

    const qty = Number(quantity);
    if (!quantity || Number.isNaN(qty) || qty === 0) {
      nextErrors.quantity = "Enter a non-zero quantity to adjust.";
    }
    if (!reason.trim()) {
      nextErrors.reason = "Enter a reason for the stock adjustment.";
    }

    setFieldErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    setError(null);

    try {
      await adjustStockRequest(medicine.id, { quantity: qty, reason: reason.trim() });
      onSuccess();
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : "The stock could not be adjusted. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (!medicine) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Adjust stock"
      description={`Record a stock movement for ${medicine.name}.`}
      footer={
        <>
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={saving}
            className="h-9"
          >
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={saving} className="h-9">
            {saving ? "Saving…" : "Record adjustment"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-line bg-slate-50/70 px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
            Medicine
          </p>
          <p className="mt-1 text-[13px] font-medium text-ink">{medicine.name}</p>
          <p className="mt-0.5 text-[11.5px] text-muted">
            Current stock: {medicine.stockQuantity} {medicine.unit}
          </p>
        </div>

        <Field
          id="pharmacy-adjust-quantity"
          label="Quantity"
          required
          error={fieldErrors.quantity}
          hint="Positive to add stock, negative to remove stock"
        >
          <Input
            id="pharmacy-adjust-quantity"
            type="number"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            placeholder="+10 or -5"
            min="-1000000"
            max="1000000"
            aria-invalid={Boolean(fieldErrors.quantity)}
          />
        </Field>

        <Field
          id="pharmacy-adjust-reason"
          label="Reason"
          required
          error={fieldErrors.reason}
        >
          <Input
            id="pharmacy-adjust-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Supplier delivery, Damaged stock, Audit correction"
            maxLength={300}
            aria-invalid={Boolean(fieldErrors.reason)}
          />
        </Field>

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-danger-soft px-3 py-2.5 text-[12.5px] leading-5 text-danger"
          >
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

export function DispensePrescriptionDialog({
  open,
  prescription,
  onClose,
  onSuccess,
}: {
  open: boolean;
  prescription: Prescription | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!prescription) return;
    setSaving(true);
    setError(null);

    try {
      await dispensePrescriptionRequest(prescription.id, {
        notes: notes.trim() || undefined,
      });
      onSuccess();
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : "The prescription could not be dispensed. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (!prescription) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Dispense prescription"
      description={`Dispense prescription for ${prescription.patient.fullName}.`}
      className="max-w-[600px]"
      footer={
        <>
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={saving}
            className="h-9"
          >
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={saving} className="h-9">
            {saving ? "Dispensing…" : "Confirm dispense"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-line bg-slate-50/70 px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
            Prescription #{prescription.id.slice(-8).toUpperCase()}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] font-medium text-ink">
            <span className="inline-flex items-center gap-1.5">
              <PatientAvatar
                name={prescription.patient.fullName}
                src={prescription.patient.photoUrl}
                size="xs"
              />
              {prescription.patient.fullName}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <DoctorAvatar
                name={prescription.doctor.fullName}
                src={prescription.doctor.avatarUrl}
                size="xs"
              />
              {prescription.doctor.fullName}
            </span>
          </div>
          <p className="mt-0.5 text-[11.5px] text-muted">
            {prescription.itemCount} item(s) · Total:{" "}
            {formatCurrency(prescription.total)}
          </p>
        </div>

        <ul className="divide-y divide-line">
          {prescription.items.map((item) => (
            <li key={item.id} className="py-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium text-ink">
                    {item.medicineName}
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-muted">
                    {item.dosage} · {item.quantity} {item.unit}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[13px] font-semibold text-ink">
                    {formatCurrency(item.lineTotal)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    Stock: {item.stockQuantity}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <div className="border-t border-line pt-3">
          <p className="text-right text-[15px] font-semibold text-ink">
            Total: {formatCurrency(prescription.total)}
          </p>
        </div>

        <Field
          id="pharmacy-dispense-notes"
          label="Dispensing notes"
          hint="Optional. Counselling provided, substitutions made, etc."
        >
          <textarea
            id="pharmacy-dispense-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            maxLength={2000}
            className={cn(inputClassName, "h-auto resize-y py-2 leading-6")}
            placeholder="e.g. Counseled on dosing, generic substitution approved…"
          />
        </Field>

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-danger-soft px-3 py-2.5 text-[12.5px] leading-5 text-danger"
          >
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

export function CancelPrescriptionDialog({
  open,
  prescription,
  onClose,
  onSuccess,
}: {
  open: boolean;
  prescription: Prescription | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!prescription) return;

    if (reason.trim().length < 2) {
      setError("Enter a reason for cancelling this prescription.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      await cancelPrescriptionRequest(prescription.id, {
        reason: reason.trim(),
      });
      onSuccess();
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : "The prescription could not be cancelled. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (!prescription) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Cancel prescription"
      description={`Cancel prescription for ${prescription.patient.fullName}. The reason is kept in the audit trail.`}
      footer={
        <>
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={saving}
            className="h-9"
          >
            Keep prescription
          </Button>
          <Button
            variant="danger"
            onClick={() => void submit()}
            disabled={saving}
            className="h-9"
          >
            {saving ? "Cancelling…" : "Cancel prescription"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-2.5 rounded-lg border border-line bg-slate-50/70 px-3 py-2.5">
          <PatientAvatar
            name={prescription.patient.fullName}
            src={prescription.patient.photoUrl}
            size="sm"
          />
          <div className="min-w-0">
            <p className="truncate text-[12.5px] font-semibold text-ink">
              {prescription.patient.fullName}
            </p>
            <p className="truncate text-[11px] text-muted">
              {prescription.doctor.fullName} · {prescription.doctor.department}
            </p>
          </div>
        </div>
        <Field
          id="pharmacy-cancel-reason"
          label="Cancellation reason"
          required
        >
          <textarea
            id="pharmacy-cancel-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            maxLength={500}
            className={cn(inputClassName, "h-auto resize-y py-2 leading-6")}
            placeholder="e.g. Prescriber withdrew order, duplicate prescription, patient discharged…"
          />
        </Field>

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-danger-soft px-3 py-2.5 text-[12.5px] leading-5 text-danger"
          >
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

export function MedicineDetailDialog({
  open,
  medicine,
  onClose,
}: {
  open: boolean;
  medicine: (Medicine & { movements?: MedicineDetail["movements"] }) | null;
  onClose: () => void;
}) {
  if (!medicine) return null;

  const movements = medicine.movements ?? [];
  const expiry = expiryStatus(medicine.expiryDate);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={medicine.name}
      description={`${medicine.categoryLabel} · ${medicine.formLabel} · ${medicine.unit}`}
      className="max-w-[720px]"
      footer={
        <Button variant="secondary" onClick={onClose} className="h-9">
          Close
        </Button>
      }
    >
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field id="medicine-detail-name" label="Name">
            <p className="text-[13px] font-medium text-ink">{medicine.name}</p>
          </Field>
          <Field id="medicine-detail-category" label="Category">
            <p className="text-[13px] text-muted">{medicine.categoryLabel}</p>
          </Field>
          <Field id="medicine-detail-form" label="Form">
            <p className="text-[13px] text-muted">{medicine.formLabel}</p>
          </Field>
          <Field id="medicine-detail-strength" label="Strength">
            <p className="text-[13px] text-muted">
              {medicine.strength ?? "—"}
            </p>
          </Field>
          <Field id="medicine-detail-unit" label="Unit">
            <p className="text-[13px] text-muted">{medicine.unit}</p>
          </Field>
          <Field id="medicine-detail-batch" label="Batch">
            <p className="text-[13px] text-muted">
              {medicine.batchNumber ?? "—"}
            </p>
          </Field>
          <Field id="medicine-detail-supplier" label="Supplier">
            <p className="text-[13px] text-muted">{medicine.supplier ?? "—"}</p>
          </Field>
          <Field id="medicine-detail-location" label="Location">
            <p className="text-[13px] text-muted">{medicine.location ?? "—"}</p>
          </Field>
          <Field id="medicine-detail-stock" label="Stock quantity">
            <p className="text-[13px] font-semibold text-ink">
              {medicine.stockQuantity} {medicine.unit}
            </p>
          </Field>
          <Field id="medicine-detail-price" label="Price per unit">
            <p className="text-[13px] text-muted">
              {formatCurrency(medicine.price)}
            </p>
          </Field>
          <Field id="medicine-detail-value" label="Stock value">
            <p className="text-[13px] font-semibold text-ink">
              {formatCurrency(medicine.value)}
            </p>
          </Field>
          <Field id="medicine-detail-expiry" label="Expiry date">
            <div className="flex items-center gap-2">
              <p className="text-[13px] text-muted">{formatShortDate(medicine.expiryDate)}</p>
              <span
                className={cn(
                  "px-1.5 py-0.5 rounded text-[9px] font-medium",
                  expiry.status === "expired" && "bg-red-100 text-red-700",
                  expiry.status === "expiring" && "bg-amber-100 text-amber-700",
                  expiry.status === "valid" && "bg-emerald-100 text-emerald-700",
                )}
              >
                {expiry.status === "expired"
                  ? `Expired ${expiry.days}d ago`
                  : expiry.status === "expiring"
                    ? `Expires in ${expiry.days}d`
                    : "Valid"}
              </span>
            </div>
          </Field>
          <Field id="medicine-detail-status" label="Stock status">
            <span
              className={cn(
                "inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium",
                stockStatusTone(medicine.stockStatus),
              )}
            >
              {medicine.stockStatusLabel}
            </span>
          </Field>
          <Field id="medicine-detail-active" label="Active">
            <span
              className={cn(
                "inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium",
                medicine.isActive
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-slate-100 text-slate-700",
              )}
            >
              {medicine.isActive ? "Yes" : "No"}
            </span>
          </Field>
        </div>

        <div className="border-t border-line pt-4">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-subtle">
            Stock movements
          </h3>
          {movements.length === 0 ? (
            <p className="mt-3 text-center text-[12px] text-muted">
              No stock movements recorded.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-line max-h-64 overflow-y-auto">
              {movements.slice(0, 20).map((movement) => (
                <li key={movement.id} className="py-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-medium",
                          stockMovementTone(movement.type),
                        )}
                      >
                        {movement.typeLabel}
                      </span>
                      <span className="text-[12.5px] font-medium text-ink">
                        {movement.quantity > 0 ? "+" : ""}{movement.quantity}
                      </span>
                    </div>
                    <div className="text-right min-w-0">
                      <p className="text-[11px] text-muted truncate">
                        {movement.reason ?? "—"}
                      </p>
                      <p className="mt-0.5 flex items-center justify-end gap-1 text-[10px] text-subtle">
                        <Avatar
                          name={movement.createdBy}
                          src={movement.createdByAvatarUrl}
                          size="xs"
                          className="h-3.5 w-3.5 text-[6px]"
                        />
                        <span className="truncate">
                          {movement.createdBy} ·{" "}
                          {formatShortDate(movement.createdAt)}
                        </span>
                      </p>
                    </div>
                    <p className="text-[11px] text-muted shrink-0">
                      Balance: {movement.balanceAfter}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  );
}