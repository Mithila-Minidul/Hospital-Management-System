import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { RecordsService } from './records.service';
import type { RecordQueryDto } from './dto/record-query.dto';

const PATIENT_ID = 'patient-1';
const DOCTOR_ID = 'doctor-1';
const RECORD_ID = 'record-1';
const APPOINTMENT_ID = 'appointment-1';

function createPrismaMock() {
  return {
    patient: { findUnique: jest.fn() },
    doctor: { findUnique: jest.fn() },
    appointment: { findUnique: jest.fn() },
    medicine: { findMany: jest.fn() },
    medicalRecord: {
      count: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    prescription: {
      count: jest.fn(),
      create: jest.fn(),
    },
  };
}

function createService(mock = createPrismaMock()) {
  return {
    mock,
    service: new RecordsService(mock as unknown as PrismaService),
  };
}

function patientRecord() {
  return {
    id: PATIENT_ID,
    firstName: 'Nimal',
    lastName: 'Perera',
    dateOfBirth: new Date('1990-01-01T00:00:00.000Z'),
    gender: 'Male',
    phone: '+94 77 245 1180',
  };
}

function doctorRecord() {
  return {
    id: DOCTOR_ID,
    firstName: 'Anushka',
    lastName: 'Perera',
    specialization: 'Consultant Cardiologist',
    phone: '+94 77 230 4108',
    user: { email: 'anushka@example.test', status: 'ACTIVE' },
    department: { id: 'department-1', name: 'Cardiology' },
  };
}

function medicalRecordRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: RECORD_ID,
    patientId: PATIENT_ID,
    doctorId: DOCTOR_ID,
    appointmentId: null,
    diagnosis: 'Hypertension',
    symptoms: null,
    treatment: 'Lifestyle changes and medication',
    notes: null,
    followUpDate: null,
    status: 'FINAL',
    createdAt: new Date('2026-12-10T09:00:00.000Z'),
    updatedAt: new Date('2026-12-10T09:00:00.000Z'),
    patient: patientRecord(),
    doctor: doctorRecord(),
    appointment: null,
    prescriptions: [],
    ...overrides,
  };
}

describe('RecordsService', () => {
  describe('findAll', () => {
    it('returns a paginated, serialized list', async () => {
      const { mock, service } = createService();

      mock.medicalRecord.count.mockResolvedValue(1);
      mock.medicalRecord.findMany.mockResolvedValue([medicalRecordRecord()]);

      const result = await service.findAll({
        page: 1,
        pageSize: 10,
      } as RecordQueryDto);

      expect(result.meta.total).toBe(1);
      expect(result.items).toHaveLength(1);
      expect(result.items[0].diagnosis).toBe('Hypertension');
      expect(result.items[0].patient.fullName).toBe('Nimal Perera');
      expect(result.items[0].doctor.fullName).toBe('Anushka Perera');
      expect(result.items[0].statusLabel).toBe('Final');
    });

    it('applies status and date range filters', async () => {
      const { mock, service } = createService();
      mock.medicalRecord.count.mockResolvedValue(0);
      mock.medicalRecord.findMany.mockResolvedValue([]);

      await service.findAll({
        status: 'DRAFT',
        from: '2026-12-01',
        to: '2026-12-31',
        page: 1,
        pageSize: 10,
      } as RecordQueryDto);

      const args = mock.medicalRecord.findMany.mock.calls[0][0] as {
        where: Record<string, unknown>;
      };

      expect(args.where.status).toBe('DRAFT');
      expect(args.where.createdAt).toEqual({
        gte: expect.any(Date),
        lt: expect.any(Date),
      });
    });

    it('throws when a record id is missing', async () => {
      const { service } = createService();

      await expect(service.findOne('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('rejects a record without a patient or appointment', async () => {
      const { service } = createService();

      await expect(
        service.create({ diagnosis: 'Migraine' } as never),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects an unknown patient', async () => {
      const { mock, service } = createService();
      mock.patient.findUnique.mockResolvedValue(null);
      mock.doctor.findUnique.mockResolvedValue({ id: DOCTOR_ID });

      await expect(
        service.create({
          patientId: PATIENT_ID,
          doctorId: DOCTOR_ID,
          diagnosis: 'Migraine',
        } as never),
      ).rejects.toThrow(BadRequestException);
    });

    it('derives the patient and doctor from a completed appointment', async () => {
      const { mock, service } = createService();

      mock.appointment.findUnique.mockResolvedValue({
        id: APPOINTMENT_ID,
        patientId: PATIENT_ID,
        doctorId: DOCTOR_ID,
        status: 'COMPLETED',
        medicalRecord: null,
      });
      mock.patient.findUnique.mockResolvedValue({ id: PATIENT_ID });
      mock.doctor.findUnique.mockResolvedValue({ id: DOCTOR_ID });
      mock.medicine.findMany.mockResolvedValue([]);
      mock.medicalRecord.create.mockResolvedValue(
        medicalRecordRecord({ appointmentId: APPOINTMENT_ID }),
      );

      const result = await service.create({
        appointmentId: APPOINTMENT_ID,
        diagnosis: 'Angina follow-up',
      } as never);

      expect(result.id).toBe(RECORD_ID);
      expect(mock.medicalRecord.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            patientId: PATIENT_ID,
            doctorId: DOCTOR_ID,
            appointmentId: APPOINTMENT_ID,
          }),
        }),
      );
    });

    it('rejects documenting an appointment that is not completed', async () => {
      const { mock, service } = createService();
      mock.appointment.findUnique.mockResolvedValue({
        id: APPOINTMENT_ID,
        patientId: PATIENT_ID,
        doctorId: DOCTOR_ID,
        status: 'SCHEDULED',
        medicalRecord: null,
      });

      await expect(
        service.create({ appointmentId: APPOINTMENT_ID, diagnosis: 'X' } as never),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects a duplicate record for the same appointment', async () => {
      const { mock, service } = createService();
      mock.appointment.findUnique.mockResolvedValue({
        id: APPOINTMENT_ID,
        patientId: PATIENT_ID,
        doctorId: DOCTOR_ID,
        status: 'COMPLETED',
        medicalRecord: { id: RECORD_ID },
      });

      await expect(
        service.create({ appointmentId: APPOINTMENT_ID, diagnosis: 'X' } as never),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('update', () => {
    it('rejects empty changes', async () => {
      const { mock, service } = createService();
      mock.medicalRecord.findUnique.mockResolvedValue({ id: RECORD_ID });

      await expect(service.update(RECORD_ID, {})).rejects.toThrow(
        BadRequestException,
      );
    });

    it('throws when the record does not exist', async () => {
      const { mock, service } = createService();
      mock.medicalRecord.findUnique.mockResolvedValue(null);

      await expect(
        service.update('missing', { diagnosis: 'Updated' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('addPrescription', () => {
    it('rejects unknown medicines', async () => {
      const { mock, service } = createService();
      mock.medicalRecord.findUnique.mockResolvedValue({ id: RECORD_ID });
      mock.medicine.findMany.mockResolvedValue([]);

      await expect(
        service.addPrescription(RECORD_ID, {
          items: [{ medicineId: 'missing-medicine', quantity: 10, dosage: '1 daily' }],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('creates a prescription with its items', async () => {
      const { mock, service } = createService();
      mock.medicalRecord.findUnique.mockResolvedValue({ id: RECORD_ID });
      mock.medicine.findMany.mockResolvedValue([{ id: 'med-1' }]);
      mock.prescription.create.mockResolvedValue({
        id: 'rx-1',
        status: 'PENDING',
        notes: null,
        createdAt: new Date('2026-12-10T09:00:00.000Z'),
        items: [
          {
            id: 'rx-item-1',
            quantity: 10,
            dosage: '1 tablet daily',
            medicine: { id: 'med-1', name: 'Paracetamol 500 mg' },
          },
        ],
      });

      const result = await service.addPrescription(RECORD_ID, {
        items: [{ medicineId: 'med-1', quantity: 10, dosage: '1 tablet daily' }],
      });

      expect(result.items[0].medicine).toBe('Paracetamol 500 mg');
      expect(result.statusLabel).toBe('Pending');
    });
  });

  describe('getSummary', () => {
    it('aggregates record and prescription counts', async () => {
      const { mock, service } = createService();
      mock.medicalRecord.count
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(6);
      mock.prescription.count.mockResolvedValue(5);
      mock.medicalRecord.findMany.mockResolvedValue([
        { patientId: PATIENT_ID },
        { patientId: 'patient-2' },
      ]);

      const result = await service.getSummary();

      expect(result).toEqual({
        total: 10,
        today: 2,
        week: 6,
        prescriptions: 5,
        patients: 2,
      });
    });
  });

  describe('medicineOptions', () => {
    it('returns available medicines', async () => {
      const { mock, service } = createService();
      mock.medicine.findMany.mockResolvedValue([
        { id: 'med-1', name: 'Paracetamol 500 mg', stockQuantity: 120 },
      ]);

      const result = await service.medicineOptions();

      expect(result.items).toHaveLength(1);
      expect(result.items[0].name).toBe('Paracetamol 500 mg');
    });
  });
});