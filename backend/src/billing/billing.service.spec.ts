import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { BillingService } from './billing.service';

const INVOICE_ID = 'invoice-1';
const PATIENT_ID = 'patient-1';
const PRESCRIPTION_ID = 'rx-1';
const USER_ID = 'user-1';

const createdAt = new Date('2026-12-10T08:00:00.000Z');

function invoiceDetailRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: INVOICE_ID,
    invoiceNumber: 'INV-2026-0001',
    patientId: PATIENT_ID,
    patient: { id: PATIENT_ID, firstName: 'Nimal', lastName: 'Perera' },
    totalAmount: 100,
    status: 'UNPAID',
    createdAt,
    updatedAt: createdAt,
    cancelledAt: null,
    createdBy: null,
    items: [
      {
        id: 'item-1',
        description: 'Consultation charge',
        category: 'CONSULTATION',
        quantity: 1,
        unitPrice: 100,
        amount: 100,
        sourceType: null,
        sourceId: null,
      },
    ],
    payments: [],
    ...overrides,
  };
}

function createPrismaMock() {
  const mock = {
    patient: { findUnique: jest.fn() },
    invoice: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      aggregate: jest.fn(),
    },
    invoiceItem: { findFirst: jest.fn() },
    payment: { create: jest.fn(), aggregate: jest.fn() },
    appointment: { findUnique: jest.fn() },
    labTest: { findUnique: jest.fn() },
    prescription: { findUnique: jest.fn() },
    admission: { findUnique: jest.fn() },
    $transaction: jest.fn(),
  };

  return mock;
}

function createService(mock = createPrismaMock()) {
  mock.$transaction.mockImplementation(
    (callback: (tx: unknown) => unknown) => callback(mock),
  );

  return {
    mock,
    service: new BillingService(mock as unknown as PrismaService),
  };
}

describe('BillingService', () => {
  describe('createInvoice', () => {
    it('creates an invoice from manual charge lines', async () => {
      const { mock, service } = createService();
      mock.patient.findUnique.mockResolvedValue({ id: PATIENT_ID });
      mock.invoice.count.mockResolvedValue(0);
      mock.invoice.create.mockResolvedValue({ id: INVOICE_ID });
      mock.invoice.findUnique.mockResolvedValue(invoiceDetailRecord());

      const result = await service.createInvoice(
        {
          patientId: PATIENT_ID,
          items: [
            {
              description: 'Consultation charge',
              category: 'CONSULTATION',
              quantity: 1,
              unitPrice: 100,
            },
          ],
        },
        USER_ID,
      );

      expect(mock.invoice.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            invoiceNumber: expect.stringMatching(/^INV-\d{4}-0001$/),
            patientId: PATIENT_ID,
            totalAmount: 100,
            status: 'UNPAID',
            createdById: USER_ID,
          }),
        }),
      );
      expect(result.totalAmount).toBe(100);
      expect(result.status).toBe('UNPAID');
    });

    it('builds pharmacy lines from a dispensed prescription', async () => {
      const { mock, service } = createService();
      mock.patient.findUnique.mockResolvedValue({ id: PATIENT_ID });
      mock.prescription.findUnique.mockResolvedValue({
        id: PRESCRIPTION_ID,
        status: 'DISPENSED',
        medicalRecord: { patientId: PATIENT_ID },
        items: [
          {
            quantity: 2,
            unitPrice: 50,
            medicine: { name: 'Paracetamol 500 mg', price: 50 },
          },
        ],
      });
      mock.invoiceItem.findFirst.mockResolvedValue(null);
      mock.invoice.count.mockResolvedValue(7);
      mock.invoice.create.mockResolvedValue({ id: INVOICE_ID });
      mock.invoice.findUnique.mockResolvedValue(invoiceDetailRecord());

      await service.createInvoice(
        {
          patientId: PATIENT_ID,
          sources: { prescriptionId: PRESCRIPTION_ID },
        },
        USER_ID,
      );

      const createData = mock.invoice.create.mock.calls[0][0].data;
      expect(createData.totalAmount).toBe(100);
      expect(createData.items.create[0]).toEqual(
        expect.objectContaining({
          category: 'PHARMACY',
          quantity: 2,
          unitPrice: 50,
          amount: 100,
          sourceType: 'PRESCRIPTION',
          sourceId: PRESCRIPTION_ID,
        }),
      );
    });

    it('rejects billing a document that was already billed', async () => {
      const { mock, service } = createService();
      mock.patient.findUnique.mockResolvedValue({ id: PATIENT_ID });
      mock.prescription.findUnique.mockResolvedValue({
        id: PRESCRIPTION_ID,
        status: 'DISPENSED',
        medicalRecord: { patientId: PATIENT_ID },
        items: [],
      });
      mock.invoiceItem.findFirst.mockResolvedValue({ id: 'item-9' });

      await expect(
        service.createInvoice(
          {
            patientId: PATIENT_ID,
            sources: { prescriptionId: PRESCRIPTION_ID },
          },
          USER_ID,
        ),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('rejects a prescription belonging to another patient', async () => {
      const { mock, service } = createService();
      mock.patient.findUnique.mockResolvedValue({ id: PATIENT_ID });
      mock.prescription.findUnique.mockResolvedValue({
        id: PRESCRIPTION_ID,
        status: 'DISPENSED',
        medicalRecord: { patientId: 'patient-2' },
        items: [],
      });

      await expect(
        service.createInvoice(
          {
            patientId: PATIENT_ID,
            sources: { prescriptionId: PRESCRIPTION_ID },
          },
          USER_ID,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('recordPayment', () => {
    it('keeps the invoice unpaid after a part payment', async () => {
      const { mock, service } = createService();
      mock.invoice.findUnique.mockResolvedValue(
        invoiceDetailRecord({ payments: [] }),
      );
      mock.payment.create.mockResolvedValue({ id: 'payment-1' });
      mock.invoice.update.mockResolvedValue({ id: INVOICE_ID });

      await service.recordPayment(
        INVOICE_ID,
        { amount: 40, paymentMethod: 'CASH' },
        USER_ID,
      );

      expect(mock.invoice.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: 'UNPAID' },
        }),
      );
    });

    it('rejects a payment larger than the balance due', async () => {
      const { mock, service } = createService();
      mock.invoice.findUnique.mockResolvedValue(
        invoiceDetailRecord({
          payments: [{ amount: 60 }],
        }),
      );

      await expect(
        service.recordPayment(
          INVOICE_ID,
          { amount: 50, paymentMethod: 'CARD' },
          USER_ID,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(mock.payment.create).not.toHaveBeenCalled();
    });
  });

  describe('cancelInvoice', () => {
    it('cannot cancel an invoice with recorded payments', async () => {
      const { mock, service } = createService();
      mock.invoice.findUnique.mockResolvedValue(
        invoiceDetailRecord({
          payments: [{ id: 'payment-1', amount: 40 }],
        }),
      );

      await expect(service.cancelInvoice(INVOICE_ID)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(mock.invoice.update).not.toHaveBeenCalled();
    });

    it('cancels an unpaid invoice', async () => {
      const { mock, service } = createService();
      mock.invoice.findUnique.mockResolvedValueOnce(
        invoiceDetailRecord({ payments: [] }),
      );
      mock.invoice.findUnique.mockResolvedValue(
        invoiceDetailRecord({ status: 'CANCELLED', payments: [] }),
      );
      mock.invoice.update.mockResolvedValue({ id: INVOICE_ID });

      const result = await service.cancelInvoice(INVOICE_ID);

      expect(result.status).toBe('CANCELLED');
      expect(result.balanceDue).toBe(0);
    });
  });

  describe('findOneInvoice', () => {
    it('throws when the invoice does not exist', async () => {
      const { mock, service } = createService();
      mock.invoice.findUnique.mockResolvedValue(null);

      await expect(service.findOneInvoice('missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
