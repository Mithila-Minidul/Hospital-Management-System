"use client";

import { useRef, useState } from "react";
import type { DragEvent } from "react";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  ApiError,
  deletePatientDocumentRequest,
  downloadPatientDocumentRequest,
  uploadPatientDocumentRequest,
  type PatientDocument,
} from "@/lib/api";
import { clearToken } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["application/pdf", "image/jpeg", "image/png"];

const TYPE_LABELS: Record<string, string> = {
  "application/pdf": "PDF",
  "image/jpeg": "JPEG",
  "image/png": "PNG",
};

export function PatientDocumentsPanel({
  patientId,
  documents,
  canWrite,
  onChange,
}: {
  patientId: string;
  documents: PatientDocument[];
  canWrite: boolean;
  onChange: (documents: PatientDocument[]) => void;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  function handleUnauthorized(error: unknown) {
    if (error instanceof ApiError && error.status === 401) {
      clearToken();
      router.replace("/login");
      return true;
    }

    return false;
  }

  async function upload(file: File) {
    setUploadError(null);
    setNotice(null);
    setActionError(null);

    if (!ALLOWED_TYPES.includes(file.type)) {
      setUploadError("Choose a PDF, JPEG or PNG document.");
      return;
    }

    if (file.size === 0) {
      setUploadError("The selected document is empty.");
      return;
    }

    if (file.size > MAX_BYTES) {
      setUploadError("Documents must be 5 MB or smaller.");
      return;
    }

    setUploading(true);

    try {
      const document = await uploadPatientDocumentRequest(patientId, file);
      onChange([document, ...documents]);
      setNotice(`${document.fileName} uploaded.`);
    } catch (error) {
      if (handleUnauthorized(error)) return;

      setUploadError(
        error instanceof ApiError
          ? error.message
          : "The document could not be uploaded. Please try again.",
      );
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function download(document: PatientDocument) {
    setDownloadingId(document.id);
    setActionError(null);

    try {
      const blob = await downloadPatientDocumentRequest(patientId, document.id);
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = document.fileName;
      window.document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      if (handleUnauthorized(error)) return;

      setActionError(
        error instanceof ApiError
          ? error.message
          : "The document could not be downloaded.",
      );
    } finally {
      setDownloadingId(null);
    }
  }

  async function remove(document: PatientDocument) {
    setDeletingId(document.id);
    setActionError(null);

    try {
      await deletePatientDocumentRequest(patientId, document.id);
      onChange(documents.filter((item) => item.id !== document.id));
      setConfirmingId(null);
      setNotice(`${document.fileName} deleted.`);
    } catch (error) {
      if (handleUnauthorized(error)) return;

      setActionError(
        error instanceof ApiError
          ? error.message
          : "The document could not be deleted.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);

    if (!canWrite || uploading) return;

    const file = event.dataTransfer.files[0];
    if (file) void upload(file);
  }

  return (
    <Card className="overflow-hidden">
      <header className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
          <AppIcon name="file" className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[14px] font-semibold text-ink">Documents</h2>
          <p className="mt-0.5 text-[11px] text-subtle">
            PDF, JPEG or PNG · up to 5 MB
          </p>
        </div>
        <Badge tone="neutral">
          {documents.length} {documents.length === 1 ? "file" : "files"}
        </Badge>
      </header>

      <div className="space-y-4 px-5 py-5">
        {canWrite ? (
          <div
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={cn(
              "rounded-xl border border-dashed px-5 py-6 text-center transition-colors",
              dragging
                ? "border-brand-400 bg-brand-50/70"
                : "border-line-strong bg-slate-50/50",
            )}
          >
            <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-surface text-brand-700 ring-1 ring-inset ring-line">
              {uploading ? (
                <span
                  className="h-4 w-4 animate-spin rounded-full border-2 border-brand-200 border-t-brand-700"
                  aria-hidden="true"
                />
              ) : (
                <AppIcon name="upload" className="h-4 w-4" />
              )}
            </span>
            <p className="mt-3 text-[12.5px] font-semibold text-ink">
              {uploading ? "Uploading document…" : "Upload a patient document"}
            </p>
            <p className="mt-1 text-[11.5px] leading-5 text-muted">
              Drag and drop a file here, or choose one from your computer.
            </p>

            <input
              ref={inputRef}
              id="patient-document"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              className="sr-only"
              disabled={uploading}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void upload(file);
              }}
            />

            <Button
              variant="secondary"
              size="sm"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="mt-3 h-8"
            >
              <AppIcon name="upload" className="h-3.5 w-3.5" />
              Choose document
            </Button>
          </div>
        ) : (
          <p className="rounded-lg border border-line bg-slate-50/70 px-3.5 py-2.5 text-[11.5px] leading-5 text-muted">
            Your role can view and download documents. Uploading and deleting
            documents is limited to registration staff.
          </p>
        )}

        {uploadError ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-danger-soft px-3.5 py-2.5 text-[12px] leading-5 text-danger"
          >
            {uploadError}
          </p>
        ) : null}

        {actionError ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-danger-soft px-3.5 py-2.5 text-[12px] leading-5 text-danger"
          >
            {actionError}
          </p>
        ) : null}

        {notice ? (
          <p
            role="status"
            className="rounded-lg border border-green-200 bg-success-soft px-3.5 py-2.5 text-[12px] leading-5 text-success"
          >
            {notice}
          </p>
        ) : null}

        {documents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line-strong px-5 py-8 text-center">
            <p className="text-[12.5px] font-semibold text-ink">
              No documents uploaded
            </p>
            <p className="mt-1 text-[11.5px] leading-5 text-muted">
              Referral letters, reports and scanned records added to this
              patient will appear here.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {documents.map((document) => {
              const confirming = confirmingId === document.id;
              const deleting = deletingId === document.id;
              const downloading = downloadingId === document.id;

              return (
                <li key={document.id} className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                      <AppIcon name="file" className="h-4 w-4" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-medium text-ink">
                        {document.fileName}
                      </p>
                      <p className="mt-0.5 text-[11px] text-subtle">
                        Uploaded {formatDate(document.uploadedAt)}
                      </p>
                    </div>

                    <Badge tone="neutral" className="hidden sm:inline-flex">
                      {TYPE_LABELS[document.fileType] ?? "File"}
                    </Badge>

                    {confirming ? (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-muted">Delete?</span>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => void remove(document)}
                          disabled={deleting}
                          className="h-8"
                        >
                          {deleting ? "Deleting…" : "Delete"}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirmingId(null)}
                          disabled={deleting}
                          className="h-8"
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void download(document)}
                          disabled={downloading}
                          aria-label={`Download ${document.fileName}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-slate-100 hover:text-ink disabled:opacity-50"
                        >
                          {downloading ? (
                            <span
                              className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-line-strong border-t-brand-700"
                              aria-hidden="true"
                            />
                          ) : (
                            <AppIcon name="download" className="h-4 w-4" />
                          )}
                        </button>

                        {canWrite ? (
                          <button
                            type="button"
                            onClick={() => {
                              setNotice(null);
                              setConfirmingId(document.id);
                            }}
                            aria-label={`Delete ${document.fileName}`}
                            className="flex h-8 w-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                          >
                            <AppIcon name="trash" className="h-4 w-4" />
                          </button>
                        ) : null}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {documents.length > 0 ? (
          <p className="text-[10.5px] text-subtle">
            Documents are stored with the patient record and every download is
            audited.
          </p>
        ) : null}
      </div>
    </Card>
  );
}
