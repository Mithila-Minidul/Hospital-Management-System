import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { LaboratoryService } from './laboratory.service';

const PATIENT_ID = 'patient-1';
const DOCTOR_ID = 'doctor-1';
const TEST_ID = 'lab-1';
const CATALOG_ID = 'catalog-1';
const USER_ID = 'user-1';

const createdAt = new Date('2026-12-10T08:00:00.000Z');

function patientRecord() {
  return {
    id: PATIENT_ID,
    firstName: 'Nimal',
    lastName: 'Perera',
    dateOfBirth: new Date('1957-03-14T00:00:00.000Z'),
    gender: 'Male',
    phone: '+94 77 245 1180',
    photoUrl: null,
  };
}

function testRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: TEST_ID,
    patientId: PATIENT_ID,
    doctorId: DOCTOR_ID,
    catalogId: CATALOG_ID,
    testName: 'Full Blood Count',
    category: 'HAEMATOLOGY',
    sampleType: 'BLOOD',
    priority: 'ROUTINE',
    status: 'REQUESTED',
    notes: null,
    resultData: null,
    resultSummary: null,
    referenceRange: 'Hb 13.0–17.0 g/dL',
    price: 1800,
    collectedAt: null,
    resultedAt: null,
    verifiedAt: null,
    cancelReason: null,
    cancelledAt: null,
    createdAt,
    updatedAt: createdAt,
    patient: patientRecord(),
    doctor: {
      id: DOCTOR_ID,
      firstName: 'Anushka',
      lastName: 'Perera',
      specialization: 'Consultant Cardiologist',
      user: { email: 'anushka.perera@medicore.test' },
      department: { name: 'Cardiology' },
    },
    catalog: { id: CATALOG_ID, name: 'Full Blood Count' },
    verifiedBy: null,
    ...overrides,
  };
}

function createPrismaMock() {
  const mock = {
    patient: { findUnique: jest.fn() },
    doctor: { findUnique: jest.fn() },
    labTest: {
      count: jest.fn(),
      groupBy: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    labTestCatalog: {
      count: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  return mock;
}

function createService(mock = createPrismaMock()) {
  return {
    mock,
    service: new LaboratoryService(mock as unknown as PrismaService),
  };
}

function workflowRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: TEST_ID,
    status: 'REQUESTED',
    sampleType: 'BLOOD',
    notes: null,
    referenceRange: 'Hb 13.0–17.0 g/dL',
    collectedAt: null,
    createdAt,
    ...overrides,
  };
}

describe('LaboratoryService', () => {
  describe('create', () => {
    it('derives the test details from the catalogue', async () => {
      const { mock, service } = createService();
      mock.patient.findUnique.mockResolvedValue({ id: PATIENT_ID });
      mock.doctor.findUnique.mockResolvedValue({ id: DOCTOR_ID });
      mock.labTestCatalog.findUnique.mockResolvedValue({
        id: CATALOG_ID,
        name: 'Full Blood Count',
        category: 'HAEMATOLOGY',
        sampleType: 'BLOOD',
        price: 1800,
        referenceRange: 'Hb 13.0–17.0 g/dL',
        isActive: true,
      });
      mock.labTest.create.mockResolvedValue(testRecord());

      const result = await service.create({
        patientId: PATIENT_ID,
        doctorId: DOCTOR_ID,
        catalogId: CATALOG_ID,
      });

      expect(mock.labTest.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            testName: 'Full Blood Count',
            category: 'HAEMATOLOGY',
            sampleType: 'BLOOD',
            priority: 'ROUTINE',
            status: 'REQUESTED',
            price: 1800,
            catalogId: CATALOG_ID,
          }) as unknown,
        }),
      );
      expect(result.status).toBe('REQUESTED');
      expect(result.patient.age).toBeGreaterThan(60);
    });

    it('rejects an inactive catalogue entry', async () => {
      const { mock, service } = createService();
      mock.patient.findUnique.mockResolvedValue({ id: PATIENT_ID });
      mock.doctor.findUnique.mockResolvedValue({ id: DOCTOR_ID });
      mock.labTestCatalog.findUnique.mockResolvedValue({
        id: CATALOG_ID,
        name: 'Full Blood Count',
        category: 'HAEMATOLOGY',
        sampleType: 'BLOOD',
        price: 1800,
        referenceRange: null,
        isActive: false,
      });

      await expect(
        service.create({
          patientId: PATIENT_ID,
          doctorId: DOCTOR_ID,
          catalogId: CATALOG_ID,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('workflow', () => {
    it('marks a requested sample as collected', async () => {
      const { mock, service } = createService();
      mock.labTest.findUnique.mockResolvedValue(workflowRecord());
      mock.labTest.update.mockResolvedValue(
        testRecord({ status: 'COLLECTED', collectedAt: new Date() }),
      );

      const result = await service.collect(TEST_ID, { sampleType: 'SERUM' });

      expect(mock.labTest.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'COLLECTED',
            sampleType: 'SERUM',
            collectedAt: expect.any(Date) as unknown,
          }) as unknown,
        }),
      );
      expect(result.status).toBe('COLLECTED');
    });

    it('refuses to start analysis before a sample is collected', async () => {
      const { mock, service } = createService();
      mock.labTest.findUnique.mockResolvedValue(workflowRecord());

      await expect(service.startProcessing(TEST_ID)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('refuses to enter a result before a sample is collected', async () => {
      const { mock, service } = createService();
      mock.labTest.findUnique.mockResolvedValue(workflowRecord());

      await expect(
        service.enterResult(TEST_ID, { resultSummary: 'Normal' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('stores an entered result and marks it ready for verification', async () => {
      const { mock, service } = createService();
      mock.labTest.findUnique.mockResolvedValue(
        workflowRecord({
          status: 'IN_PROGRESS',
          collectedAt: new Date('2026-12-10T09:00:00.000Z'),
        }),
      );
      mock.labTest.update.mockResolvedValue(
        testRecord({
          status: 'COMPLETED',
          resultSummary: 'Mild anaemia',
          resultedAt: new Date(),
        }),
      );

      const result = await service.enterResult(TEST_ID, {
        resultSummary: ' Mild anaemia ',
        resultData: 'Hb 11.4 g/dL',
      });

      expect(mock.labTest.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'COMPLETED',
            resultSummary: 'Mild anaemia',
            resultData: 'Hb 11.4 g/dL',
            resultedAt: expect.any(Date) as unknown,
          }) as unknown,
        }),
      );
      expect(result.status).toBe('COMPLETED');
    });

    it('releases a completed result with the verifying user', async () => {
      const { mock, service } = createService();
      mock.labTest.findUnique.mockResolvedValue(
        workflowRecord({ status: 'COMPLETED' }),
      );
      mock.labTest.update.mockResolvedValue(
        testRecord({
          status: 'VERIFIED',
          verifiedAt: new Date(),
          verifiedBy: {
            id: USER_ID,
            firstName: 'Nadeesha',
            lastName: 'Bandara',
            email: 'demo.admin@medicore.test',
          },
        }),
      );

      const result = await service.verify(TEST_ID, USER_ID);

      expect(mock.labTest.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'VERIFIED',
            verifiedById: USER_ID,
          }) as unknown,
        }),
      );
      expect(result.verifiedBy).toBe('Nadeesha Bandara');
    });

    it('refuses to verify a result that is still in progress', async () => {
      const { mock, service } = createService();
      mock.labTest.findUnique.mockResolvedValue(
        workflowRecord({ status: 'IN_PROGRESS' }),
      );

      await expect(
        service.verify(TEST_ID, USER_ID),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('refuses to cancel a released result', async () => {
      const { mock, service } = createService();
      mock.labTest.findUnique.mockResolvedValue(
        workflowRecord({ status: 'VERIFIED' }),
      );

      await expect(
        service.cancel(TEST_ID, { reason: 'Duplicate request' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('getSummary', () => {
    it('derives the worklist counts from live status groups', async () => {
      const { mock, service } = createService();
      mock.labTest.groupBy.mockResolvedValue([
        { status: 'REQUESTED', _count: { _all: 4 } },
        { status: 'COLLECTED', _count: { _all: 3 } },
        { status: 'IN_PROGRESS', _count: { _all: 2 } },
        { status: 'COMPLETED', _count: { _all: 1 } },
      ]);
      mock.labTest.count
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(3)
        .mockResolvedValueOnce(1);
      mock.labTestCatalog.count.mockResolvedValue(10);

      const result = await service.getSummary();

      expect(result).toMatchObject({
        active: 10,
        requested: 4,
        collected: 3,
        inProgress: 2,
        awaitingVerification: 1,
        releasedToday: 5,
        stat: 2,
        urgent: 3,
        overdue: 1,
        catalogSize: 10,
      });
    });
  });

  describe('catalogue', () => {
    it('rejects a duplicate catalogue name', async () => {
      const { mock, service } = createService();
      mock.labTestCatalog.findFirst.mockResolvedValue({ id: 'other' });

      await expect(
        service.createCatalog({
          name: 'Full Blood Count',
          category: 'HAEMATOLOGY',
          sampleType: 'BLOOD',
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('refuses to delete a test that has orders against it', async () => {
      const { mock, service } = createService();
      mock.labTestCatalog.findUnique.mockResolvedValue({
        id: CATALOG_ID,
        _count: { tests: 3 },
      });

      await expect(service.removeCatalog(CATALOG_ID)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });

  describe('findOne', () => {
    it('throws when the laboratory order does not exist', async () => {
      const { mock, service } = createService();
      mock.labTest.findUnique.mockResolvedValue(null);

      await expect(service.findOne('missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
