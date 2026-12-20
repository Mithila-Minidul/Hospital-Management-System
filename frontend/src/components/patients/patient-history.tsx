import type { ReactNode } from "react";
import Link from "next/link";
import { AppIcon, type IconName } from "@/components/app-icon";
import { DoctorAvatar } from "@/components/staff/doctor-avatar";
import {
  humanizeValue,
  labPriorityTone,
  labStatusTone,
  statusTone,
} from "@/components/patients/patient-utils";
import { Badge } from "@/components/ui/badge";
import type {
  PatientHistory,
  PatientHistoryAdmission,
  PatientHistoryAppointment,
  PatientHistoryLabTest,
  PatientHistoryRecord,
} from "@/lib/api";
import { formatDate, formatNumber, formatTime } from "@/lib/format";

type HistorySectionProps = {
  icon: IconName;
  title: string;
  count: number;
  total?: number;
  children: ReactNode;
};

function HistorySection({
  icon,
  title,
  count,
  total,
  children,
}: HistorySectionProps) {
  const limited = typeof total === "number" && total > count;

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-surface shadow-card">
      <header className="flex items-center gap-3 border-b border-line px-5 py-3.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
          <AppIcon name={icon} className="h-4 w-4" />
        </span>
        <h3 className="text-[13px] font-semibold text-ink">{title}</h3>
        <Badge tone="neutral" className="ml-auto">
          {formatNumber(count)}
        </Badge>
        {limited ? (
          <span className="hidden text-[10.5px] text-subtle sm:block">
            latest {formatNumber(count)} of {formatNumber(total)}
          </span>
        ) : null}
      </header>
      {children}
    </section>
  );
}

function EmptyHistoryRow({ label }: { label: string }) {
  return (
    <p className="px-5 py-5 text-[12px] text-muted">
      No {label} recorded for this patient.
    </p>
  );
}

function MetaLine({ children }: { children: ReactNode }) {
  return (
    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-muted">
      {children}
    </p>
  );
}

function Divider() {
  return (
    <span className="text-line-strong" aria-hidden="true">
      ·
    </span>
  );
}

export function PatientHistoryPanel({ history }: { history: PatientHistory }) {
  const hasAnySection =
    history.records !== undefined ||
    history.appointments !== undefined ||
    history.admissions !== undefined ||
    history.labTests !== undefined;

  if (!hasAnySection) {
    return (
      <div className="rounded-xl border border-dashed border-line-strong bg-surface px-6 py-10 text-center">
        <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          <AppIcon name="lock" className="h-4 w-4" />
        </span>
        <p className="mt-3 text-[13px] font-semibold text-ink">
          Clinical history is not available to your role
        </p>
        <p className="mt-1 text-[12px] leading-5 text-muted">
          Patient demographics and documents remain available. Ask hospital
          administration if you need clinical access.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {history.records !== undefined ? (
        <HistorySection
          icon="records"
          title="Medical records"
          count={history.records.length}
          total={history.totals?.records}
        >
          {history.records.length === 0 ? (
            <EmptyHistoryRow label="medical records" />
          ) : (
            <ul className="divide-y divide-line">
              {history.records.map((record) => (
                <RecordRow key={record.id} record={record} />
              ))}
            </ul>
          )}
        </HistorySection>
      ) : null}

      {history.appointments !== undefined ? (
        <HistorySection
          icon="appointments"
          title="Appointments"
          count={history.appointments.length}
          total={history.totals?.appointments}
        >
          {history.appointments.length === 0 ? (
            <EmptyHistoryRow label="appointments" />
          ) : (
            <ul className="divide-y divide-line">
              {history.appointments.map((appointment) => (
                <AppointmentRow
                  key={appointment.id}
                  appointment={appointment}
                />
              ))}
            </ul>
          )}
        </HistorySection>
      ) : null}

      {history.admissions !== undefined ? (
        <HistorySection
          icon="admissions"
          title="Admissions"
          count={history.admissions.length}
          total={history.totals?.admissions}
        >
          {history.admissions.length === 0 ? (
            <EmptyHistoryRow label="admissions" />
          ) : (
            <ul className="divide-y divide-line">
              {history.admissions.map((admission) => (
                <AdmissionRow key={admission.id} admission={admission} />
              ))}
            </ul>
          )}
        </HistorySection>
      ) : null}

      {history.labTests !== undefined ? (
        <HistorySection
          icon="lab"
          title="Laboratory tests"
          count={history.labTests.length}
          total={history.totals?.labTests}
        >
          {history.labTests.length === 0 ? (
            <EmptyHistoryRow label="laboratory tests" />
          ) : (
            <ul className="divide-y divide-line">
              {history.labTests.map((test) => (
                <LabRow key={test.id} test={test} />
              ))}
            </ul>
          )}
        </HistorySection>
      ) : null}
    </div>
  );
}

function RecordRow({ record }: { record: PatientHistoryRecord }) {
  return (
    <li>
      <Link
        href={`/medical-records/${record.id}`}
        className="block px-5 py-4 transition-colors hover:bg-brand-50/40"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-[13px] font-semibold text-ink">{record.diagnosis}</p>
        <p className="text-[11px] text-subtle">
          {formatDate(record.createdAt)}
          <Divider />
          {formatTime(record.createdAt)}
        </p>
      </div>

      <MetaLine>
        <span className="inline-flex items-center gap-1.5 font-medium text-brand-800">
          <DoctorAvatar
            name={record.doctorName}
            src={record.doctorAvatarUrl}
            size="xs"
            className="h-3.5 w-3.5 text-[6px]"
          />
          {record.doctorName}
        </span>
        <Divider />
        <span>{record.department}</span>
        <Divider />
        <span>{record.specialization}</span>
      </MetaLine>

      {record.treatment ? (
        <p className="mt-2 text-[12px] leading-5 text-muted">
          {record.treatment}
        </p>
      ) : null}

      {record.prescriptions.length > 0 ? (
        <div className="mt-2.5 space-y-2">
          {record.prescriptions.map((prescription) => (
            <div
              key={prescription.id}
              className="rounded-lg border border-line bg-slate-50/70 px-3 py-2"
            >
              <div className="flex items-center gap-2">
                <AppIcon
                  name="pharmacy"
                  className="h-3.5 w-3.5 text-brand-700"
                />
                <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Prescription
                </span>
                <Badge
                  tone={statusTone(prescription.status)}
                  className="ml-auto"
                >
                  {prescription.statusLabel}
                </Badge>
              </div>
              <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
                {prescription.items.map((item, index) => (
                  <li
                    key={`${prescription.id}-${index}`}
                    className="text-[11.5px] text-muted"
                  >
                    <span className="font-medium text-ink">
                      {item.medicine}
                    </span>{" "}
                    × {item.quantity}
                    <span className="text-subtle"> · {item.dosage}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : null}
      </Link>
    </li>
  );
}

function AppointmentRow({
  appointment,
}: {
  appointment: PatientHistoryAppointment;
}) {
  return (
    <li className="flex flex-wrap items-start gap-x-4 gap-y-1.5 px-5 py-4">
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold text-ink">
          {appointment.department}
          <span className="font-normal text-muted">
            {" "}
            · {appointment.specialization}
          </span>
        </p>
        <MetaLine>
          <span className="inline-flex items-center gap-1.5">
            <DoctorAvatar
              name={appointment.doctorName}
              src={appointment.doctorAvatarUrl}
              size="xs"
              className="h-3.5 w-3.5 text-[6px]"
            />
            {appointment.doctorName}
          </span>
          <Divider />
          <span>
            {formatDate(appointment.dateTime)} at{" "}
            {formatTime(appointment.dateTime)}
          </span>
        </MetaLine>
        {appointment.reason ? (
          <p className="mt-1.5 text-[12px] leading-5 text-muted">
            {appointment.reason}
          </p>
        ) : null}
      </div>
      <Badge tone={statusTone(appointment.status)}>
        {appointment.statusLabel}
      </Badge>
    </li>
  );
}

function AdmissionRow({ admission }: { admission: PatientHistoryAdmission }) {
  return (
    <li>
      <Link
        href={`/admissions/${admission.id}`}
        className="flex flex-wrap items-start gap-x-4 gap-y-1.5 px-5 py-4 transition-colors hover:bg-brand-50/40"
      >
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-ink">
            {admission.roomNumber}
          </p>
          <MetaLine>
            <span>Admitted {formatDate(admission.admissionDate)}</span>
            <Divider />
            <span>
              {admission.dischargeDate
                ? `Discharged ${formatDate(admission.dischargeDate)}`
                : "Currently admitted"}
            </span>
          </MetaLine>
        </div>
        <Badge tone={statusTone(admission.status)}>{admission.statusLabel}</Badge>
      </Link>
    </li>
  );
}

function LabRow({ test }: { test: PatientHistoryLabTest }) {
  return (
    <li>
      <Link
        href={`/laboratory/${test.id}`}
        className="block px-5 py-4 transition-colors hover:bg-brand-50/40"
      >
        <div className="flex flex-wrap items-start gap-x-4 gap-y-1.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[13px] font-semibold text-ink">
                {test.testName}
              </p>
              {test.priority !== "ROUTINE" ? (
                <Badge
                  tone={labPriorityTone(test.priority)}
                  className="text-[8.5px]"
                >
                  {humanizeValue(test.priority)}
                </Badge>
              ) : null}
            </div>
            <MetaLine>
              <span className="inline-flex items-center gap-1.5">
                <DoctorAvatar
                  name={test.doctorName}
                  src={test.doctorAvatarUrl}
                  size="xs"
                  className="h-3.5 w-3.5 text-[6px]"
                />
                {test.doctorName}
              </span>
              {test.department ? (
                <>
                  <Divider />
                  <span>{test.department}</span>
                </>
              ) : null}
              <Divider />
              <span>{humanizeValue(test.sampleType)}</span>
              <Divider />
              <span>{formatDate(test.createdAt)}</span>
            </MetaLine>
          </div>
          <Badge tone={labStatusTone(test.status)}>{test.statusLabel}</Badge>
        </div>

        {test.resultSummary ? (
          <p className="mt-2 text-[12px] font-medium leading-5 text-ink">
            {test.resultSummary}
          </p>
        ) : null}

        {test.resultData ? (
          <div className="mt-2.5 rounded-lg border border-line bg-slate-50/70 px-3 py-2">
            <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-subtle">
              Result
            </p>
            <p className="mt-1 whitespace-pre-wrap break-words text-[12px] leading-5 text-muted">
              {test.resultData}
            </p>
            {test.referenceRange ? (
              <p className="mt-1.5 border-t border-line pt-1.5 text-[10.5px] text-subtle">
                Reference: {test.referenceRange}
              </p>
            ) : null}
          </div>
        ) : null}
      </Link>
    </li>
  );
}
