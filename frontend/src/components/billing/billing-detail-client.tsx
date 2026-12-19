"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { AppIcon } from "@/components/app-icon";
import { Avatar } from "@/components/ui/avatar";
import { PatientAvatar } from "@/components/patients/patient-avatar";
import { RecordPaymentDialog } from "@/components/billing/billing-dialogs";
import { invoiceStatusTone } from "@/components/billing/billing-utils";
import { PrintDocumentHeader } from "@/components/print/print-document-header";
import { SectionPage } from "@/components/section-page";
import { Modal } from "@/components/staff/staff-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSession } from "@/lib/app-session";
import {
  ApiError,
  cancelInvoiceRequest,
  invoiceRequest,
  type InvoiceDetail,
} from "@/lib/api";
import { formatCurrency, formatDate } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

type Status = "loading" | "ready" | "error";

export function BillingDetailView({ id }: { id: string }) {
  const user = useAppSession();
  const canManage = hasAnyPermission(user.permissions, ["billing:manage"]);

  const [invoice, setInvoice] = useState<InvoiceDetail | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [refreshError, setRefreshError] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  function load() {
    return invoiceRequest(id)
      .then((data) => {
        setInvoice(data);
        setStatus("ready");
        setRefreshError(false);
      })
      .catch(() => {
        if (invoice) setRefreshError(true);
        else setStatus("error");
      });
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function handleCancel() {
    setCancelling(true);
    setActionError(null);
    try {
      setInvoice(await cancelInvoiceRequest(id));
      setCancelOpen(false);
    } catch (error) {
      setActionError(
        error instanceof ApiError
          ? error.message
          : "The invoice could not be cancelled. Please try again.",
      );
    } finally {
      setCancelling(false);
    }
  }

  const isOpen = invoice && invoice.status === "UNPAID";
  const canCancel =
    canManage &&
    invoice &&
    invoice.status !== "CANCELLED" &&
    invoice.payments.length === 0;

  const actions = (
    <>
      {invoice ? (
        <Badge tone={invoiceStatusTone(invoice.status)} className="h-9 px-3 text-[10px]">
          {invoice.statusLabel}
        </Badge>
      ) : null}
      <Button variant="secondary" className="h-9 px-3.5" onClick={() => window.print()} disabled={!invoice}>
        <AppIcon name="file" className="h-4 w-4" />
        Print
      </Button>
      {canManage && isOpen ? (
        <Button onClick={() => setPaymentOpen(true)} className="h-9 px-3.5">
          <AppIcon name="plus" className="h-4 w-4" />
          Record payment
        </Button>
      ) : null}
      {canCancel ? (
        <Button variant="danger" onClick={() => setCancelOpen(true)} className="h-9 px-3.5">
          Cancel invoice
        </Button>
      ) : null}
    </>
  );

  let content: ReactNode;

  if (status === "loading") {
    content = (
      <div aria-busy="true" className="space-y-4">
        <Skeleton className="h-[180px] rounded-xl" />
        <Skeleton className="h-[220px] rounded-xl" />
      </div>
    );
  } else if (status === "error" || !invoice) {
    content = (
      <Card className="p-5 sm:p-6">
        <EmptyState
          icon={<AppIcon name="alert" className="h-5 w-5" />}
          title="We couldn't load this invoice"
          description="The invoice could not be found or the billing service did not respond."
          action={
            <Button variant="secondary" onClick={() => void load()}>
              Try again
            </Button>
          }
        />
      </Card>
    );
  } else {
    content = (
      <div className="space-y-4">
        {refreshError ? (
          <p role="status" className="rounded-lg border border-amber-200 bg-warning-soft px-3 py-2 text-[12px] text-warning">
            Could not refresh this invoice — showing the last known state.
          </p>
        ) : null}
        {actionError ? (
          <p role="alert" className="rounded-lg border border-red-200 bg-danger-soft px-3 py-2 text-[12.5px] text-danger">
            {actionError}
          </p>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <Card className="report-card p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <PatientAvatar
                  name={invoice.patient.fullName}
                  src={invoice.patient.photoUrl}
                  size="md"
                />
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-subtle">Patient</p>
                  <p className="mt-1 text-[16px] font-semibold text-ink">{invoice.patient.fullName}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-1 text-[12px] text-muted">
                    <span>Issued {formatDate(invoice.createdAt)}</span>
                    {invoice.createdBy ? (
                      <span className="inline-flex items-center gap-1">
                        <span aria-hidden="true">· by</span>
                        <Avatar
                          name={invoice.createdBy.fullName}
                          src={invoice.createdBy.avatarUrl}
                          size="xs"
                          className="h-3.5 w-3.5 text-[6px]"
                        />
                        <span>{invoice.createdBy.fullName}</span>
                      </span>
                    ) : null}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-subtle">Total</p>
                <p className="mt-1 text-[20px] font-semibold tracking-[-0.02em] text-ink">
                  {formatCurrency(invoice.totalAmount)}
                </p>
              </div>
            </div>

            {invoice.status === "CANCELLED" ? (
              <p className="mt-4 rounded-lg border border-red-200 bg-danger-soft px-3.5 py-3 text-[12.5px] leading-5 text-danger">
                This invoice was cancelled
                {invoice.cancelledAt ? ` on ${formatDate(invoice.cancelledAt)}` : ""}. Its
                charges are excluded from outstanding balances and source documents can be
                billed again.
              </p>
            ) : null}

            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-line text-[11px] uppercase tracking-[0.08em] text-subtle">
                    <th className="py-2 pr-3 font-medium">Description</th>
                    <th className="py-2 pr-3 font-medium">Category</th>
                    <th className="py-2 pr-3 text-right font-medium">Qty</th>
                    <th className="py-2 pr-3 text-right font-medium">Unit price</th>
                    <th className="py-2 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.items.map((item) => (
                    <tr key={item.id} className="border-b border-line/60 last:border-0">
                      <td className="py-2.5 pr-3 font-medium text-ink">{item.description}</td>
                      <td className="py-2.5 pr-3 text-muted">{item.categoryLabel}</td>
                      <td className="py-2.5 pr-3 text-right text-muted">{item.quantity}</td>
                      <td className="py-2.5 pr-3 text-right text-muted">{formatCurrency(item.unitPrice)}</td>
                      <td className="py-2.5 text-right font-medium text-ink">{formatCurrency(item.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="space-y-4 print:grid print:grid-cols-2 print:gap-4 print:space-y-0">
            <Card className="report-card p-5">
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-subtle">Balance</p>
              <dl className="mt-3 space-y-2 text-[13px]">
                <div className="flex justify-between"><dt className="text-muted">Total</dt><dd className="font-medium text-ink">{formatCurrency(invoice.totalAmount)}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Paid</dt><dd className="font-medium text-ink">{formatCurrency(invoice.amountPaid)}</dd></div>
                <div className="flex justify-between border-t border-line pt-2">
                  <dt className="font-semibold text-ink">Balance due</dt>
                  <dd className="font-semibold text-ink">
                    {invoice.status === "CANCELLED" ? formatCurrency(0) : formatCurrency(invoice.balanceDue)}
                  </dd>
                </div>
              </dl>
            </Card>

            <Card className="report-card p-5">
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-subtle">Payments</p>
              {invoice.payments.length === 0 ? (
                <p className="mt-3 text-[12.5px] leading-5 text-muted">No payments recorded yet.</p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {invoice.payments.map((payment) => (
                    <li key={payment.id} className="flex items-start justify-between gap-3 text-[13px]">
                      <div>
                        <p className="font-medium text-ink">{payment.paymentMethodLabel}</p>
                        <p className="mt-0.5 text-[11.5px] text-muted">
                          {formatDate(payment.paidAt)}
                          {payment.reference ? ` · ${payment.reference}` : ""}
                        </p>
                      </div>
                      <span className="font-semibold text-ink">{formatCurrency(payment.amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {!canManage && isOpen ? (
                <p className="mt-4 border-t border-line pt-3 text-[11.5px] text-subtle">
                  Read-only access — payments can only be recorded by billing staff.
                </p>
              ) : null}
            </Card>
          </div>
        </div>
      </div>
    );
  }

  return (
    <SectionPage
      title={invoice ? `Invoice ${invoice.invoiceNumber}` : "Invoice"}
      description="Charge lines, payments and balance for this invoice."
      actions={actions}
      backHref="/billing"
      backLabel="Invoices"
      printHeader={
        invoice ? (
          <PrintDocumentHeader
            documentLabel="Billing document"
            title={`Invoice ${invoice.invoiceNumber}`}
            description="Charge lines, payments and balance for this invoice."
            meta={[
              `Issued: ${formatDate(invoice.createdAt)}`,
              `Patient: ${invoice.patient.fullName}`,
              ...(invoice.createdBy ? [`Billed by: ${invoice.createdBy.fullName}`] : []),
            ]}
            badge={
              <Badge tone={invoiceStatusTone(invoice.status)}>
                {invoice.statusLabel}
              </Badge>
            }
          />
        ) : undefined
      }
    >
      {content}

      {invoice && paymentOpen ? (
        <RecordPaymentDialog
          open={paymentOpen}
          invoiceId={invoice.id}
          balanceDue={invoice.balanceDue}
          onClose={() => setPaymentOpen(false)}
          onSuccess={() => {
            setPaymentOpen(false);
            void load();
          }}
        />
      ) : null}

      <Modal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Cancel this invoice?"
        description="The invoice will be marked cancelled and excluded from balances. Source documents can then be billed again."
        footer={
          <>
            <Button variant="secondary" onClick={() => setCancelOpen(false)} disabled={cancelling}>
              Keep invoice
            </Button>
            <Button variant="danger" onClick={() => void handleCancel()} disabled={cancelling}>
              {cancelling ? "Cancelling…" : "Cancel invoice"}
            </Button>
          </>
        }
      >
        <p className="px-5 py-5 text-[13px] leading-6 text-muted sm:px-6">
          Only invoices with no recorded payments can be cancelled.
        </p>
      </Modal>
    </SectionPage>
  );
}
