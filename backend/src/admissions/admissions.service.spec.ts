import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { AdmissionsService } from './admissions.service';

const PATIENT_ID = 'patient-1';
const WARD_ID = 'ward-1';
const BED_ID = 'bed-1';
const ADMISSION_ID = 'admission-1';
const DOCTOR_ID = 'doctor-1';
const USER_ID = 'user-1';

const admissionDate = new Date('2026-12-01T08:00:00.000Z');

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

function admissionRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: ADMISSION_ID,
    patientId: PATIENT_ID,
    wardId: WARD_ID,
    bedId: BED_ID,
    doctorId: null,
    roomNumber: 'Ward 3 · 12A',
    reason: null,
    notes: null,
    admissionDate,
    expectedDischargeDate: null,
    dischargeDate: null,
    dischargeSummary: null,
    billingAmount: null,
    status: 'ADMITTED',
    createdAt: admissionDate,
    updatedAt: admissionDate,
    patient: patientRecord(),
    ward: {
      id: WARD_ID,
      name: 'Ward 3',
      type: 'GENERAL',
      floor: 'Level 3',
      dailyRate: 6500,
    },
    bed: { id: BED_ID, label: '12A' },
    doctor: null,
    transfers: [],
    observations: [],
    ...overrides,
  };
}

function createPrismaMock() {
  const mock = {
    patient: { findUnique: jest.fn() },
    doctor: { findUnique: jest.fn() },
    ward: {
      count: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    bed: {
      count: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    admission: {
      count: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    admissionNote: { create: jest.fn(), createMany: jest.fn() },
    admissionTransfer: { create: jest.fn() },
    $transaction: jest.fn(),
  };

  mock.$transaction.mockImplementation(
    async (callback: (tx: typeof mock) => unknown) => callback(mock),
  );

  return mock;
}

function createService(mock = createPrismaMock()) {
  return {
    mock,
    service: new AdmissionsService(mock as unknown as PrismaService),
  };
}

const validBed = {
  id: BED_ID,
  label: '12A',
  wardId: WARD_ID,
  isActive: true,
  ward: { id: WARD_ID, name: 'Ward 3', isActive: true },
};

describe('AdmissionsService', () => {
  describe('create', () => {
    it('rejects a patient who already has an open admission', async () => {
      const { mock, service } = createService();
      mock.patient.findUnique.mockResolvedValue({ id: PATIENT_ID });
      mock.bed.findUnique.mockResolvedValue(validBed);
      mock.admission.findFirst
        .mockResolvedValueOnce({ id: 'existing-admission' })
        .mockResolvedValueOnce(null);

      await expect(
        service.create({
          patientId: PATIENT_ID,
          wardId: WARD_ID,
          bedId: BED_ID,
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('rejects a bed that is already occupied', async () => {
      const { mock, service } = createService();
      mock.patient.findUnique.mockResolvedValue({ id: PATIENT_ID });
      mock.bed.findUnique.mockResolvedValue(validBed);
      mock.admission.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 'other-admission' });

      await expect(
        service.create({
          patientId: PATIENT_ID,
          wardId: WARD_ID,
          bedId: BED_ID,
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('creates an admission with a formatted room number', async () => {
      const { mock, service } = createService();
      mock.patient.findUnique.mockResolvedValue({ id: PATIENT_ID });
      mock.bed.findUnique.mockResolvedValue(validBed);
      mock.doctor.findUnique.mockResolvedValue({ id: DOCTOR_ID });
      mock.admission.findFirst.mockResolvedValue(null);
      mock.admission.create.mockImplementation(
        async ({ data }: { data: { roomNumber: string } }) =>
          admissionRecord({
            roomNumber: data.roomNumber,
            doctorId: DOCTOR_ID,
            doctor: {
              id: DOCTOR_ID,
              firstName: 'Anushka',
              lastName: 'Perera',
              specialization: 'Consultant Cardiologist',
              user: { email: 'anushka@example.test' },
              department: { name: 'Cardiology' },
            },
          }),
      );

      const result = await service.create({
        patientId: PATIENT_ID,
        wardId: WARD_ID,
        bedId: BED_ID,
        doctorId: DOCTOR_ID,
        reason: '  Chest pain  ',
      });

      expect(mock.admission.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            roomNumber: 'Ward 3 · 12A',
            reason: 'Chest pain',
            status: 'ADMITTED',
          }) as unknown,
        }),
      );
      expect(result.roomNumber).toBe('Ward 3 · 12A');
      expect(result.doctor?.fullName).toBe('Anushka Perera');
    });

    it('rejects a bed that belongs to another ward', async () => {
      const { mock, service } = createService();
      mock.patient.findUnique.mockResolvedValue({ id: PATIENT_ID });
      mock.bed.findUnique.mockResolvedValue({
        ...validBed,
        wardId: 'ward-2',
      });

      await expect(
        service.create({
          patientId: PATIENT_ID,
          wardId: WARD_ID,
          bedId: BED_ID,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('update', () => {
    it('clears the attending doctor and expected discharge date when null is supplied', async () => {
      const { mock, service } = createService();
      mock.admission.findUnique.mockResolvedValue({
        id: ADMISSION_ID,
        admissionDate,
      });
      mock.admission.update.mockResolvedValue(admissionRecord());

      await service.update(ADMISSION_ID, {
        doctorId: null,
        expectedDischargeDate: null,
      });

      expect(mock.admission.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            doctorId: null,
            expectedDischargeDate: null,
          }) as unknown,
        }),
      );
    });

    it('rejects an expected discharge date before the admission date', async () => {
      const { mock, service } = createService();
      mock.admission.findUnique.mockResolvedValue({
        id: ADMISSION_ID,
        admissionDate,
      });

      await expect(
        service.update(ADMISSION_ID, { expectedDischargeDate: '2026-11-30' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('transfer', () => {
    it('records the move in transfer history and updates the bed', async () => {
      const { mock, service } = createService();
      mock.admission.findUnique.mockResolvedValue({
        id: ADMISSION_ID,
        status: 'ADMITTED',
        bedId: BED_ID,
        ward: { name: 'Ward 3' },
        bed: { label: '12A' },
      });
      mock.bed.findUnique.mockResolvedValue({
        id: 'bed-2',
        label: '02',
        wardId: 'ward-icu',
        isActive: true,
        ward: { id: 'ward-icu', name: 'Intensive Care', isActive: true },
      });
      mock.admission.findFirst.mockResolvedValue(null);
      mock.admissionTransfer.create.mockResolvedValue({});
      mock.admission.update.mockResolvedValue(
        admissionRecord({
          wardId: 'ward-icu',
          bedId: 'bed-2',
          roomNumber: 'Intensive Care · 02',
          ward: {
            id: 'ward-icu',
            name: 'Intensive Care',
            type: 'ICU',
            floor: 'Level 2',
            dailyRate: 24000,
          },
          bed: { id: 'bed-2', label: '02' },
        }),
      );

      const result = await service.transfer(ADMISSION_ID, {
        wardId: 'ward-icu',
        bedId: 'bed-2',
        reason: 'Needs closer monitoring',
      });

      expect(mock.admissionTransfer.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            fromWardName: 'Ward 3',
            fromBedLabel: '12A',
            toWardName: 'Intensive Care',
            toBedLabel: '02',
          }) as unknown,
        }),
      );
      expect(result.roomNumber).toBe('Intensive Care · 02');
    });

    it('rejects transferring a discharged admission', async () => {
      const { mock, service } = createService();
      mock.admission.findUnique.mockResolvedValue({
        id: ADMISSION_ID,
        status: 'DISCHARGED',
        bedId: BED_ID,
        ward: { name: 'Ward 3' },
        bed: { label: '12A' },
      });

      await expect(
        service.transfer(ADMISSION_ID, { wardId: WARD_ID, bedId: BED_ID }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('discharge', () => {
    it('calculates billing from the ward daily rate and stay length', async () => {
      const { mock, service } = createService();
      mock.admission.findUnique.mockResolvedValue({
        id: ADMISSION_ID,
        status: 'ADMITTED',
        admissionDate: new Date('2026-12-01T08:00:00.000Z'),
        ward: { dailyRate: 6500 },
      });
      mock.admission.update.mockResolvedValue(
        admissionRecord({
          status: 'DISCHARGED',
          dischargeDate: new Date('2026-12-04T08:00:00.000Z'),
          billingAmount: 19500,
        }),
      );

      const result = await service.discharge(
        ADMISSION_ID,
        {
          dischargeDate: '2026-12-04T08:00:00.000Z',
          dischargeSummary: 'Recovered',
        },
        USER_ID,
      );

      expect(mock.admission.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'DISCHARGED',
            billingAmount: 19500,
            dischargeSummary: 'Recovered',
          }) as unknown,
        }),
      );
      expect(result.status).toBe('DISCHARGED');
    });

    it('rejects a discharge date before the admission date', async () => {
      const { mock, service } = createService();
      mock.admission.findUnique.mockResolvedValue({
        id: ADMISSION_ID,
        status: 'ADMITTED',
        admissionDate: new Date('2026-12-01T08:00:00.000Z'),
        ward: { dailyRate: 6500 },
      });

      await expect(
        service.discharge(ADMISSION_ID, {
          dischargeDate: '2026-11-28T08:00:00.000Z',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('addObservation', () => {
    it('stores a ward note with the signed-in author', async () => {
      const { mock, service } = createService();
      mock.admission.findUnique.mockResolvedValue({ id: ADMISSION_ID });
      mock.admissionNote.create.mockResolvedValue({
        id: 'note-1',
        note: 'Oxygen reduced',
        recordedAt: new Date('2026-12-05T09:00:00.000Z'),
        recordedBy: {
          id: USER_ID,
          firstName: 'Nadeesha',
          lastName: 'Bandara',
          email: 'demo.admin@medicore.test',
        },
      });

      const result = await service.addObservation(
        ADMISSION_ID,
        { note: '  Oxygen reduced  ' },
        USER_ID,
      );

      expect(mock.admissionNote.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            admissionId: ADMISSION_ID,
            note: 'Oxygen reduced',
            recordedById: USER_ID,
          },
        }),
      );
      expect(result.recordedByName).toBe('Nadeesha Bandara');
    });

    it('throws when the admission does not exist', async () => {
      const { mock, service } = createService();
      mock.admission.findUnique.mockResolvedValue(null);

      await expect(
        service.addObservation('missing', { note: 'Observation' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('ward configuration', () => {
    it('refuses to close a ward that still has admitted patients', async () => {
      const { mock, service } = createService();
      mock.ward.findUnique.mockResolvedValue({ id: WARD_ID });
      mock.admission.findFirst.mockResolvedValue({ id: ADMISSION_ID });

      await expect(
        service.updateWard(WARD_ID, { isActive: false }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('refuses to delete a ward that still has beds', async () => {
      const { mock, service } = createService();
      mock.ward.findUnique.mockResolvedValue({
        id: WARD_ID,
        _count: { beds: 4, admissions: 0 },
      });

      await expect(service.removeWard(WARD_ID)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('refuses to close an occupied bed', async () => {
      const { mock, service } = createService();
      mock.bed.findUnique.mockResolvedValue({
        id: BED_ID,
        wardId: WARD_ID,
        label: '12A',
        admissions: [{ id: ADMISSION_ID }],
      });

      await expect(
        service.updateBed(BED_ID, { isActive: false }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('getSummary', () => {
    it('derives available beds and occupancy rate from live counts', async () => {
      const { mock, service } = createService();
      mock.admission.count
        .mockResolvedValueOnce(4)
        .mockResolvedValueOnce(1)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(3);
      mock.bed.count.mockResolvedValue(12);
      mock.ward.count.mockResolvedValue(3);

      const result = await service.getSummary();

      expect(result).toMatchObject({
        active: 4,
        admittedToday: 1,
        dischargesToday: 0,
        beds: 12,
        occupiedBeds: 3,
        availableBeds: 9,
        wards: 3,
        occupancyRate: 25,
      });
    });
  });
});
