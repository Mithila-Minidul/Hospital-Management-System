import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { MedicalRecordForm } from "@/components/records/medical-record-form";

export const instant = false;

export const metadata: Metadata = {
  title: "New medical record",
  description: "Document a consultation, diagnosis and prescription.",
  robots: { index: false, follow: false },
};

export default function NewMedicalRecordPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-[1040px] space-y-4">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-80" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      }
    >
      <MedicalRecordForm />
    </Suspense>
  );
}