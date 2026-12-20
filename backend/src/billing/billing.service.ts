import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { formatDoctorName } from '../common/format/person-name';
import {
  buildPaginatedResult,
  getPagination,
} from '../common/pagination/pagination';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  INVOICE_CATEGORY_LABELS,
  INVOICE_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  resolveInvoiceCategory,
} from './billing.constants';
import type { CreateInvoiceDto } from './dto/create-invoice.dto';
import type { InvoiceQueryDto } from './dto/invoice-query.dto';
import type { RecordPaymentDto } from './dto/record-payment.dto';

const patientSelect = {
  id: true,
  firstName: true,
  lastName: true,
  photoUrl: true,
} satisfies Prisma.PatientSelect;

const invoiceListSelect = {
  id: true,
  invoiceNumber: true,
  patientId: true,
  patient: { select: patientSelect },
  totalAmount: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  payments: { select: { amount: true } },
  _count: { select: { items: true } },
} satisfies Prisma.InvoiceSelect;

const invoiceDetailSelect = {
  id: true,
  invoiceNumber: true,
  patientId: true,
  patient: { select: patientSelect },
  totalAmount: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  cancelledAt: true,
  createdBy: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      avatarUrl: true,
    },
  },
  items: {
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      description: true,
      category: true,
      quantity: true,
      unitPrice: true,
      amount: true,
      sourceType: true,
      sourceId: true,
    },
  },
  payments: {
    orderBy: { paidAt: 'asc' },
    select: {
      id: true,
      amount: true,
      paymentMethod: true,
      reference: true,
      paidAt: true,
    },
  },
} satisfies Prisma.InvoiceSelect;

type InvoiceLine = {
  description: string;
  category: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  sourceType?: string;
  sourceId?: string;
};

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function patientFullName(patient: {
  firstName: string | null | undefined;
  lastName: string | null | undefined;
}) {
  return [patient.firstName, patient.lastName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");
}

@Injectable()
export class BillingService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary() {
    const [invoiced, collected, unpaidCount, paidCount] = await Promise.all([
      this.prisma.invoice.aggregate({
        _sum: { totalAmount: true },
        where: { status: { not: 'CANCELLED' } },
      }),
      this.prisma.payment.aggregate({
        _sum: { amount: true },
        where: { invoice: { status: { not: 'CANCELLED' } } },
      }),
      this.prisma.invoice.count({
        where: { status: 'UNPAID' },
      }),
      this.prisma.invoice.count({ where: { status: 'PAID' } }),
    ]);

    const totalInvoiced = roundMoney(Number(invoiced._sum.totalAmount ?? 0));
    const totalCollected = roundMoney(Number(collected._sum.amount ?? 0));

    return {
      totalInvoiced,
      totalCollected,
      outstandingAmount: roundMoney(totalInvoiced - totalCollected),
      unpaidCount,
      paidCount,
    };
  }

  async findAllInvoices(query: InvoiceQueryDto) {
    const pagination = getPagination(query);
    const where: Prisma.InvoiceWhereInput = {};

    if (query.status) where.status = query.status;
    if (query.patientId) where.patientId = query.patientId;

    const searchTerms = (query.search ?? '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 5);

    if (searchTerms.length > 0) {
      where.AND = searchTerms.map((term) => ({
        OR: [
          { invoiceNumber: { contains: term, mode: 'insensitive' as const } },
          {
            patient: {
              firstName: { contains: term, mode: 'insensitive' as const },
            },
          },
          {
            patient: {
              lastName: { contains: term, mode: 'insensitive' as const },
            },
          },
        ],
      }));
    }

    const [total, invoices] = await Promise.all([
      this.prisma.invoice.count({ where }),
      this.prisma.invoice.findMany({
        where,
        orderBy: { createdAt: query.sortOrder === 'asc' ? 'asc' : 'desc' },
        skip: pagination.skip,
        take: pagination.take,
        select: invoiceListSelect,
      }),
    ]);

    return buildPaginatedResult(
      invoices.map((invoice) => this.serializeInvoiceSummary(invoice)),
      total,
      pagination,
    );
  }

  async findOneInvoice(id: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      select: invoiceDetailSelect,
    });

    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }

    return this.serializeInvoiceDetail(invoice);
  }

  async createInvoice(dto: CreateInvoiceDto, userId: string) {
    const patient = await this.prisma.patient.findUnique({
      where: { id: dto.patientId },
      select: { id: true },
    });

    if (!patient) {
      throw new NotFoundException('Patient not found');
    }

    const lines: InvoiceLine[] = [];

    for (const item of dto.items ?? []) {
      const quantity = item.quantity ?? 1;
      const unitPrice = roundMoney(item.unitPrice);
      lines.push({
        description: item.description.trim(),
        category: item.category ?? 'OTHER',
        quantity,
        unitPrice,
        amount: roundMoney(quantity * unitPrice),
      });
    }

    const sources = dto.sources ?? {};

    if (sources.appointmentId) {
      lines.push(
        await this.appointmentLine(sources.appointmentId, dto.patientId),
      );
    }
    if (sources.labOrderId) {
      lines.push(await this.labLine(sources.labOrderId, dto.patientId));
    }
    if (sources.prescriptionId) {
      lines.push(
        ...(await this.prescriptionLines(
          sources.prescriptionId,
          dto.patientId,
        )),
      );
    }
    if (sources.admissionId) {
      lines.push(await this.admissionLine(sources.admissionId, dto.patientId));
    }

    if (lines.length === 0) {
      throw new BadRequestException(
        'Add at least one charge line or select a source document',
      );
    }

    const totalAmount = roundMoney(
      lines.reduce((sum, line) => sum + line.amount, 0),
    );

    if (totalAmount <= 0) {
      throw new BadRequestException(
        'Invoice total must be greater than zero',
      );
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const count = await tx.invoice.count();
      const invoiceNumber = `INV-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

      return tx.invoice.create({
        data: {
          invoiceNumber,
          patientId: dto.patientId,
          totalAmount,
          status: 'UNPAID',
          createdById: userId,
          items: { create: lines },
        },
        select: { id: true },
      });
    });

    return this.findOneInvoice(created.id);
  }

  async recordPayment(id: string, dto: RecordPaymentDto, userId: string) {
    const amount = roundMoney(dto.amount);

    await this.prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({
        where: { id },
        select: {
          id: true,
          totalAmount: true,
          status: true,
          payments: { select: { amount: true } },
        },
      });

      if (!invoice) {
        throw new NotFoundException('Invoice not found');
      }
      if (invoice.status === 'CANCELLED') {
        throw new BadRequestException('A cancelled invoice cannot be paid');
      }
      if (invoice.status === 'PAID') {
        throw new BadRequestException('This invoice is already fully paid');
      }

      const amountPaid = roundMoney(
        invoice.payments.reduce(
          (sum, payment) => sum + Number(payment.amount),
          0,
        ),
      );
      const balanceDue = roundMoney(Number(invoice.totalAmount) - amountPaid);

      if (amount > balanceDue) {
        throw new BadRequestException(
          `Payment exceeds the balance due of ${balanceDue.toFixed(2)}`,
        );
      }

      await tx.payment.create({
        data: {
          invoiceId: id,
          amount,
          paymentMethod: dto.paymentMethod,
          reference: dto.reference?.trim() || null,
          recordedById: userId,
        },
      });

      const paidAfter = roundMoney(amountPaid + amount);
      await tx.invoice.update({
        where: { id },
        data: {
          status:
            paidAfter >= Number(invoice.totalAmount)
              ? 'PAID'
              : 'UNPAID',
        },
      });
    });

    return this.findOneInvoice(id);
  }

  async cancelInvoice(id: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      select: { id: true, status: true, payments: { select: { id: true } } },
    });

    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }
    if (invoice.status === 'CANCELLED') {
      throw new ConflictException('Invoice is already cancelled');
    }
    if (invoice.payments.length > 0) {
      throw new BadRequestException(
        'Invoices with recorded payments cannot be cancelled',
      );
    }

    await this.prisma.invoice.update({
      where: { id },
      data: { status: 'CANCELLED', cancelledAt: new Date() },
    });

    return this.findOneInvoice(id);
  }

  private async ensureNotBilled(sourceType: string, sourceId: string) {
    const existing = await this.prisma.invoiceItem.findFirst({
      where: {
        sourceType,
        sourceId,
        invoice: { status: { not: 'CANCELLED' } },
      },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException(
        'This document has already been billed on another invoice',
      );
    }
  }

  private assertSourcePatient(
    actualPatientId: string | undefined,
    expectedPatientId: string,
    label: string,
  ) {
    if (actualPatientId !== expectedPatientId) {
      throw new BadRequestException(
        `${label} does not belong to the selected patient`,
      );
    }
  }

  private async appointmentLine(
    appointmentId: string,
    patientId: string,
  ): Promise<InvoiceLine> {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
      select: {
        id: true,
        patientId: true,
        status: true,
        doctor: {
          select: {
            firstName: true,
            lastName: true,
            consultationFee: true,
            user: { select: { email: true } },
          },
        },
      },
    });

    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }
    this.assertSourcePatient(
      appointment.patientId,
      patientId,
      'This appointment',
    );
    if (appointment.status !== 'COMPLETED') {
      throw new BadRequestException(
        'Only completed appointments can be billed',
      );
    }
    await this.ensureNotBilled('APPOINTMENT', appointment.id);

    const unitPrice = roundMoney(Number(appointment.doctor.consultationFee));
    const doctorName = formatDoctorName(
      appointment.doctor.firstName,
      appointment.doctor.lastName,
      appointment.doctor.user.email,
    );

    return {
      description: `Consultation with Dr ${doctorName}`,
      category: 'CONSULTATION',
      quantity: 1,
      unitPrice,
      amount: unitPrice,
      sourceType: 'APPOINTMENT',
      sourceId: appointment.id,
    };
  }

  private async labLine(
    labOrderId: string,
    patientId: string,
  ): Promise<InvoiceLine> {
    const test = await this.prisma.labTest.findUnique({
      where: { id: labOrderId },
      select: { id: true, patientId: true, testName: true, status: true, price: true },
    });

    if (!test) {
      throw new NotFoundException('Laboratory order not found');
    }
    this.assertSourcePatient(test.patientId, patientId, 'This laboratory order');
    if (test.status !== 'VERIFIED') {
      throw new BadRequestException(
        'Only verified laboratory results can be billed',
      );
    }
    await this.ensureNotBilled('LAB_TEST', test.id);

    const unitPrice = roundMoney(Number(test.price));

    return {
      description: `Laboratory test — ${test.testName}`,
      category: 'LABORATORY',
      quantity: 1,
      unitPrice,
      amount: unitPrice,
      sourceType: 'LAB_TEST',
      sourceId: test.id,
    };
  }

  private async prescriptionLines(
    prescriptionId: string,
    patientId: string,
  ): Promise<InvoiceLine[]> {
    const prescription = await this.prisma.prescription.findUnique({
      where: { id: prescriptionId },
      select: {
        id: true,
        status: true,
        medicalRecord: { select: { patientId: true } },
        items: {
          select: {
            quantity: true,
            unitPrice: true,
            medicine: { select: { name: true, price: true } },
          },
        },
      },
    });

    if (!prescription) {
      throw new NotFoundException('Prescription not found');
    }
    this.assertSourcePatient(
      prescription.medicalRecord.patientId,
      patientId,
      'This prescription',
    );
    if (prescription.status !== 'DISPENSED') {
      throw new BadRequestException(
        'Only dispensed prescriptions can be billed',
      );
    }
    await this.ensureNotBilled('PRESCRIPTION', prescription.id);

    return prescription.items.map((item) => {
      const unitPrice = roundMoney(
        Number(item.unitPrice) > 0
          ? Number(item.unitPrice)
          : Number(item.medicine.price),
      );
      return {
        description: `Medicine — ${item.medicine.name}`,
        category: 'PHARMACY',
        quantity: item.quantity,
        unitPrice,
        amount: roundMoney(item.quantity * unitPrice),
        sourceType: 'PRESCRIPTION',
        sourceId: prescription.id,
      };
    });
  }

  private async admissionLine(
    admissionId: string,
    patientId: string,
  ): Promise<InvoiceLine> {
    const admission = await this.prisma.admission.findUnique({
      where: { id: admissionId },
      select: {
        id: true,
        patientId: true,
        admissionDate: true,
        dischargeDate: true,
        billingAmount: true,
        ward: { select: { name: true, dailyRate: true } },
      },
    });

    if (!admission) {
      throw new NotFoundException('Admission not found');
    }
    this.assertSourcePatient(admission.patientId, patientId, 'This admission');
    await this.ensureNotBilled('ADMISSION', admission.id);

    const end = admission.dischargeDate ?? new Date();
    const nights = Math.max(
      1,
      Math.ceil(
        (end.getTime() - admission.admissionDate.getTime()) / 86_400_000,
      ),
    );
    const dailyRate = admission.ward
      ? roundMoney(Number(admission.ward.dailyRate))
      : 0;
    const amount =
      admission.billingAmount !== null
        ? roundMoney(Number(admission.billingAmount))
        : roundMoney(dailyRate * nights);

    if (amount <= 0) {
      throw new BadRequestException(
        'This admission has no ward charge to bill',
      );
    }

    return {
      description: `Ward stay${admission.ward ? ` — ${admission.ward.name}` : ''} (${nights} night${nights === 1 ? '' : 's'})`,
      category: 'ADMISSION',
      quantity: nights,
      unitPrice: dailyRate > 0 ? dailyRate : amount,
      amount,
      sourceType: 'ADMISSION',
      sourceId: admission.id,
    };
  }

  private serializeInvoiceSummary(
    invoice: Prisma.InvoiceGetPayload<{ select: typeof invoiceListSelect }>,
  ) {
    const totalAmount = roundMoney(Number(invoice.totalAmount));
    const amountPaid = roundMoney(
      invoice.payments.reduce(
        (sum, payment) => sum + Number(payment.amount),
        0,
      ),
    );

    return {
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      patient: {
        id: invoice.patient.id,
        fullName: patientFullName(invoice.patient),
        photoUrl: invoice.patient.photoUrl,
      },
      status: invoice.status,
      statusLabel: INVOICE_STATUS_LABELS[invoice.status] ?? invoice.status,
      totalAmount,
      amountPaid,
      balanceDue:
        invoice.status === 'CANCELLED'
          ? 0
          : roundMoney(totalAmount - amountPaid),
      itemCount: invoice._count.items,
      createdAt: invoice.createdAt.toISOString(),
      updatedAt: invoice.updatedAt.toISOString(),
    };
  }

  private serializeInvoiceDetail(
    invoice: Prisma.InvoiceGetPayload<{ select: typeof invoiceDetailSelect }>,
  ) {
    const summary = this.serializeInvoiceSummary({
      ...invoice,
      payments: invoice.payments,
      _count: { items: invoice.items.length },
    });

    return {
      ...summary,
      cancelledAt: invoice.cancelledAt?.toISOString() ?? null,
      createdBy: invoice.createdBy
        ? {
            id: invoice.createdBy.id,
            fullName:
              patientFullName(invoice.createdBy) ||
              invoice.createdBy.email,
            email: invoice.createdBy.email,
            avatarUrl: invoice.createdBy.avatarUrl,
          }
        : null,
      items: invoice.items.map((item) => {
        const category = resolveInvoiceCategory(item.category, item.description);

        return {
          id: item.id,
          description: item.description,
          category,
          categoryLabel: INVOICE_CATEGORY_LABELS[category] ?? category,
          quantity: item.quantity,
          unitPrice: roundMoney(Number(item.unitPrice)),
          amount: roundMoney(Number(item.amount)),
          sourceType: item.sourceType,
          sourceId: item.sourceId,
        };
      }),
      payments: invoice.payments.map((payment) => ({
        id: payment.id,
        amount: roundMoney(Number(payment.amount)),
        paymentMethod: payment.paymentMethod,
        paymentMethodLabel:
          PAYMENT_METHOD_LABELS[payment.paymentMethod] ??
          payment.paymentMethod,
        reference: payment.reference,
        paidAt: payment.paidAt.toISOString(),
      })),
    };
  }
}
