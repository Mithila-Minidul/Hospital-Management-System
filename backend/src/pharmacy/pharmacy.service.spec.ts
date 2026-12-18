import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { PharmacyService } from './pharmacy.service';

const MEDICINE_ID = 'med-1';
const PRESCRIPTION_ID = 'rx-1';
const USER_ID = 'user-1';

const createdAt = new Date('2026-12-10T08:00:00.000Z');

function futureDate(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
}

function medicineRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: MEDICINE_ID,
    name: 'Paracetamol 500 mg',
    category: 'ANALGESIC',
    form: 'TABLET',
    strength: '500 mg',
    unit: 'tablet',
    batchNumber: 'BATCH-01',
    supplier: 'MediCore Supplies',
    location: 'Shelf A1',
    description: null,
    stockQuantity: 40,
    price: 2.5,
    expiryDate: futureDate(180),
    isActive: true,
    createdAt,
    updatedAt: createdAt,
    _count: { prescriptionItems: 0, movements: 1 },
    movements: [],
    ...overrides,
  };
}

function stockRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: MEDICINE_ID,
    name: 'Paracetamol 500 mg',
    category: 'ANALGESIC',
    form: 'TABLET',
    strength: '500 mg',
    unit: 'tablet',
    batchNumber: 'BATCH-01',
    stockQuantity: 40,
    price: 2.5,
    expiryDate: futureDate(180),
    isActive: true,
    ...overrides,
  };
}

function prescriptionRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: PRESCRIPTION_ID,
    status: 'PENDING',
    notes: null,
    dispenseNotes: null,
    createdAt,
    dispensedAt: null,
    cancelledAt: null,
    cancelReason: null,
    dispensedBy: null,
    medicalRecord: {
      id: 'record-1',
      diagnosis: 'Acute viral fever',
      createdAt,
      patient: {
        id: 'patient-1',
        firstName: 'Nimal',
        lastName: 'Perera',
        dateOfBirth: new Date('1957-03-14T00:00:00.000Z'),
        gender: 'Male',
        phone: '+94 77 245 1180',
        photoUrl: null,
      },
      doctor: {
        id: 'doctor-1',
        firstName: 'Anushka',
        lastName: 'Perera',
        specialization: 'Consultant Physician',
        user: { email: 'anushka.perera@medicore.test' },
        department: { name: 'General Medicine' },
      },
    },
    items: [
      {
        id: 'item-1',
        quantity: 10,
        dosage: '1 tablet three times daily',
        unitPrice: 2.5,
        medicine: {
          id: MEDICINE_ID,
          name: 'Paracetamol 500 mg',
          category: 'ANALGESIC',
          form: 'TABLET',
          strength: '500 mg',
          unit: 'tablet',
          price: 2.5,
          stockQuantity: 40,
          expiryDate: futureDate(180),
          isActive: true,
        },
      },
    ],
    ...overrides,
  };
}

function createPrismaMock() {
  const mock = {
    medicine: {
      count: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
    },
    prescription: {
      count: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
    stockMovement: {
      create: jest.fn(),
    },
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
    service: new PharmacyService(mock as unknown as PrismaService),
  };
}

describe('PharmacyService', () => {
  describe('getSummary', () => {
    it('derives stock alerts and value from live inventory', async () => {
      const { mock, service } = createService();
      mock.medicine.findMany.mockResolvedValue([
        stockRecord({ id: 'm1', stockQuantity: 0, price: 10 }),
        stockRecord({ id: 'm2', stockQuantity: 15, price: 2 }),
        stockRecord({
          id: 'm3',
          stockQuantity: 50,
          price: 1.5,
          expiryDate: futureDate(30),
        }),
        stockRecord({
          id: 'm4',
          stockQuantity: 100,
          price: 3,
          expiryDate: futureDate(400),
        }),
        stockRecord({
          id: 'm5',
          stockQuantity: 5,
          price: 4,
          expiryDate: futureDate(-10),
        }),
      ]);
      mock.prescription.count
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(1);

      const result = await service.getSummary();

      expect(result).toMatchObject({
        totalMedicines: 5,
        activeMedicines: 5,
        lowStock: 3,
        criticalStock: 1,
        outOfStock: 1,
        expiringSoon: 1,
        expired: 1,
        stockValue: 425,
        pendingPrescriptions: 2,
        dispensedToday: 1,
      });
    });
  });

  describe('inventory', () => {
    it('rejects a duplicate medicine name', async () => {
      const { mock, service } = createService();
      mock.medicine.findFirst.mockResolvedValue({ id: 'other' });

      await expect(
        service.createMedicine(
          {
            name: 'Paracetamol 500 mg',
            category: 'ANALGESIC',
            form: 'TABLET',
            unit: 'tablet',
            price: 2.5,
            expiryDate: futureDate(180).toISOString(),
          },
          USER_ID,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('records opening stock as a stock movement', async () => {
      const { mock, service } = createService();
      mock.medicine.findFirst.mockResolvedValue(null);
      mock.medicine.create.mockResolvedValue({ id: MEDICINE_ID });
      mock.medicine.findUnique.mockResolvedValue(
        medicineRecord({ stockQuantity: 40 }),
      );

      const result = await service.createMedicine(
        {
          name: 'Paracetamol 500 mg',
          category: 'ANALGESIC',
          form: 'TABLET',
          unit: 'tablet',
          price: 2.5,
          expiryDate: futureDate(180).toISOString(),
          stockQuantity: 40,
        },
        USER_ID,
      );

      expect(mock.stockMovement.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            medicineId: MEDICINE_ID,
            type: 'RECEIVED',
            quantity: 40,
            balanceAfter: 40,
            createdById: USER_ID,
          }) as unknown,
        }),
      );
      expect(result.stockQuantity).toBe(40);
    });

    it('refuses to remove more stock than is available', async () => {
      const { mock, service } = createService();
      mock.medicine.findUnique.mockResolvedValue({
        id: MEDICINE_ID,
        stockQuantity: 5,
      });
      mock.medicine.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.adjustStock(
          MEDICINE_ID,
          { quantity: -10, reason: 'Damaged stock' },
          USER_ID,
        ),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('records a received stock movement', async () => {
      const { mock, service } = createService();
      mock.medicine.findUnique
        .mockResolvedValueOnce({ id: MEDICINE_ID, stockQuantity: 10 })
        .mockResolvedValueOnce(medicineRecord({ stockQuantity: 15 }));
      mock.medicine.update.mockResolvedValue({ stockQuantity: 15 });

      const result = await service.adjustStock(
        MEDICINE_ID,
        { quantity: 5, reason: 'Supplier delivery' },
        USER_ID,
      );

      expect(mock.stockMovement.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            type: 'RECEIVED',
            quantity: 5,
            balanceAfter: 15,
          }) as unknown,
        }),
      );
      expect(result.stockQuantity).toBe(15);
    });

    it('refuses to delete a medicine with prescription history', async () => {
      const { mock, service } = createService();
      mock.medicine.findUnique.mockResolvedValue({
        id: MEDICINE_ID,
        _count: { prescriptionItems: 2, movements: 0 },
      });

      await expect(
        service.removeMedicine(MEDICINE_ID),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('dispensing', () => {
    it('refuses to dispense a prescription that is not pending', async () => {
      const { mock, service } = createService();
      mock.prescription.findUnique.mockResolvedValue(
        prescriptionRecord({ status: 'DISPENSED', items: [] }),
      );

      await expect(
        service.dispensePrescription(PRESCRIPTION_ID, {}, USER_ID),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('refuses to dispense when stock is short', async () => {
      const { mock, service } = createService();
      const record = prescriptionRecord();
      record.items[0].medicine.stockQuantity = 2;
      mock.prescription.findUnique.mockResolvedValue(record);

      await expect(
        service.dispensePrescription(PRESCRIPTION_ID, {}, USER_ID),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(mock.medicine.updateMany).not.toHaveBeenCalled();
    });

    it('decrements stock and records a dispense movement', async () => {
      const { mock, service } = createService();
      mock.prescription.findUnique
        .mockResolvedValueOnce(prescriptionRecord())
        .mockResolvedValueOnce(
          prescriptionRecord({
            status: 'DISPENSED',
            dispensedAt: new Date(),
            dispensedBy: {
              firstName: 'Ruwan',
              lastName: 'Fernando',
              email: 'demo.pharmacist@medicore.test',
            },
          }),
        );
      mock.prescription.updateMany.mockResolvedValue({ count: 1 });
      mock.medicine.updateMany.mockResolvedValue({ count: 1 });
      mock.medicine.findUnique.mockResolvedValue({ stockQuantity: 30 });

      const result = await service.dispensePrescription(
        PRESCRIPTION_ID,
        { notes: 'Counselled on dosing' },
        USER_ID,
      );

      expect(mock.prescription.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: PRESCRIPTION_ID, status: 'PENDING' },
          data: expect.objectContaining({
            status: 'DISPENSED',
            dispensedById: USER_ID,
            dispenseNotes: 'Counselled on dosing',
          }) as unknown,
        }),
      );
      expect(mock.medicine.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: MEDICINE_ID,
            stockQuantity: { gte: 10 },
          },
        }),
      );
      expect(mock.stockMovement.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            type: 'DISPENSED',
            quantity: -10,
            balanceAfter: 30,
            reference: PRESCRIPTION_ID,
          }) as unknown,
        }),
      );
      expect(result.status).toBe('DISPENSED');
      expect(result.dispensedBy).toBe('Ruwan Fernando');
    });

    it('refuses to cancel a dispensed prescription', async () => {
      const { mock, service } = createService();
      mock.prescription.findUnique.mockResolvedValue({
        id: PRESCRIPTION_ID,
        status: 'DISPENSED',
      });

      await expect(
        service.cancelPrescription(PRESCRIPTION_ID, { reason: 'Duplicate' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('findOneMedicine', () => {
    it('throws when a medicine does not exist', async () => {
      const { mock, service } = createService();
      mock.medicine.findUnique.mockResolvedValue(null);

      await expect(
        service.findOneMedicine('missing'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
