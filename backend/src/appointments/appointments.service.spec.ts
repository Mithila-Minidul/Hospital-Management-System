import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { AppointmentsService } from './appointments.service';
import type { AppointmentQueryDto } from './dto/appointment-query.dto';

const PATIENT_ID = 'patient-1';
const DOCTOR_ID = 'doctor-1';

function createPrismaMock() {
  return {
    patient: {
      findUnique: jest.fn(),
    },
    doctor: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
    },
    doctorSchedule: {
      findMany: jest.fn(),
    },
    appointment: {
      count: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };
}

function createService(mock = createPrismaMock()) {
  return {
    mock,
    service: new AppointmentsService(mock as unknown as PrismaService),
  };
}

function patientRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: PATIENT_ID,
    firstName: 'Nimal',
    lastName: 'Perera',
    dateOfBirth: new Date('1990-01-01T00:00:00.000Z'),
    gender: 'Male',
    phone: '+94 77 245 1180',
    ...overrides,
  };
}

function doctorRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: DOCTOR_ID,
    firstName: 'Anushka',
    lastName: 'Perera',
    specialization: 'Consultant Cardiologist',
    phone: '+94 77 230 4108',
    user: { email: 'anushka@example.test', status: 'ACTIVE' },
    department: { id: 'department-1', name: 'Cardiology' },
    ...overrides,
  };
}

function scheduleRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 'schedule-1',
    dayOfWeek: 4,
    startTime: '09:00',
    endTime: '12:30',
    slotMinutes: 15,
    room: 'Heart Centre · Room 3',
    ...overrides,
  };
}

function appointmentRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 'appointment-1',
    patientId: PATIENT_ID,
    doctorId: DOCTOR_ID,
    dateTime: new Date('2026-12-11T09:00:00.000Z'),
    durationMinutes: 15,
    status: 'SCHEDULED',
    reason: null,
    room: null,
    cancellationReason: null,
    cancelledAt: null,
    completedAt: null,
    createdAt: new Date('2026-12-01T09:00:00.000Z'),
    updatedAt: new Date('2026-12-01T09:00:00.000Z'),
    patient: patientRecord(),
    doctor: doctorRecord(),
    ...overrides,
  };
}

describe('AppointmentsService', () => {
  describe('findAll', () => {
    it('returns a paginated, serialized list', async () => {
      const { mock, service } = createService();
      const record = appointmentRecord();

      mock.appointment.count.mockResolvedValue(1);
      mock.appointment.findMany.mockResolvedValue([record]);

      const result = await service.findAll({
        page: 1,
        pageSize: 10,
      } as AppointmentQueryDto);

      expect(result.meta.total).toBe(1);
      expect(result.items).toHaveLength(1);
      expect(result.items[0].id).toBe('appointment-1');
      expect(result.items[0].patient.fullName).toBe('Nimal Perera');
      expect(result.items[0].doctor.fullName).toBe('Anushka Perera');
      expect(result.items[0].statusLabel).toBe('Scheduled');
    });

    it('applies the status and date filters to the query', async () => {
      const { mock, service } = createService();
      mock.appointment.count.mockResolvedValue(0);
      mock.appointment.findMany.mockResolvedValue([]);

      await service.findAll({
        status: 'CANCELLED',
        date: '2026-12-10',
        sortBy: 'dateTime',
        sortOrder: 'asc',
        page: 1,
        pageSize: 10,
      } as AppointmentQueryDto);

      const args = mock.appointment.findMany.mock.calls[0][0] as {
        where: Record<string, unknown>;
      };

      expect(args.where.status).toBe('CANCELLED');
      expect(args.where.dateTime).toEqual({
        gte: expect.any(Date),
        lt: expect.any(Date),
      });
    });

    it('throws when an appointment id is missing', async () => {
      const { service } = createService();

      await expect(service.findOne('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('updateStatus', () => {
    it('cancels a scheduled appointment with a reason', async () => {
      const { mock, service } = createService();
      const record = appointmentRecord();

      mock.appointment.findUnique.mockResolvedValue({ id: record.id, status: 'SCHEDULED' });
      mock.appointment.update.mockResolvedValue(record);

      const result = await service.updateStatus('appointment-1', {
        status: 'CANCELLED',
        reason: 'Patient moved',
      });

      expect(result.status).toBe('SCHEDULED');
      expect(mock.appointment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: record.id },
          data: expect.objectContaining({
            status: 'CANCELLED',
            cancellationReason: 'Patient moved',
          }),
        }),
      );
    });

    it('rejects changing a closed appointment', async () => {
      const { mock, service } = createService();
      mock.appointment.findUnique.mockResolvedValue({
        id: 'appointment-1',
        status: 'COMPLETED',
      });

      await expect(
        service.updateStatus('appointment-1', { status: 'CANCELLED' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects duplicate status updates', async () => {
      const { mock, service } = createService();
      mock.appointment.findUnique.mockResolvedValue({
        id: 'appointment-1',
        status: 'SCHEDULED',
      });

      await expect(
        service.updateStatus('appointment-1', { status: 'SCHEDULED' }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('getSummary', () => {
    it('aggregates status counts for the selected day and week', async () => {
      const { mock, service } = createService();
      const day = new Date('2026-12-10T09:00:00.000Z');
      const monday = new Date('2026-12-07T00:00:00.000Z');

      mock.appointment.findMany.mockResolvedValue([
        { dateTime: day, status: 'SCHEDULED' },
        { dateTime: day, status: 'COMPLETED' },
        { dateTime: day, status: 'CANCELLED' },
        { dateTime: day, status: 'NO_SHOW' },
        { dateTime: monday, status: 'SCHEDULED' },
      ]);

      const result = await service.getSummary('2026-12-10');

      expect(result.date).toBe('2026-12-10');
      expect(result.day).toEqual({
        total: 4,
        scheduled: 1,
        completed: 1,
        cancelled: 1,
        noShow: 1,
      });
      expect(result.week.days).toHaveLength(7);
    });
  });

  describe('create', () => {
    it('rejects bookings that are not in the future', async () => {
      const { mock, service } = createService();
      mock.patient.findUnique.mockResolvedValue(patientRecord());
      mock.doctor.findUnique.mockResolvedValue(doctorRecord());

      await expect(
        service.create({
          patientId: PATIENT_ID,
          doctorId: DOCTOR_ID,
          dateTime: '2020-01-01T09:00:00.000Z',
        } as never),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects bookings outside a doctor schedule block', async () => {
      const { mock, service } = createService();
      const future = new Date();
      future.setDate(future.getDate() + 1);
      future.setHours(14, 0, 0, 0);
      mock.patient.findUnique.mockResolvedValue(patientRecord());
      mock.doctor.findUnique.mockResolvedValue(doctorRecord());
      mock.doctorSchedule.findMany.mockResolvedValue([]);

      await expect(
        service.create({
          patientId: PATIENT_ID,
          doctorId: DOCTOR_ID,
          dateTime: future.toISOString(),
        } as never),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects overlapping bookings for the doctor or patient', async () => {
      const { mock, service } = createService();
      // Tomorrow at 09:00 local, which falls inside the mocked schedule block.
      const future = new Date();
      future.setDate(future.getDate() + 1);
      future.setHours(9, 0, 0, 0);

      mock.patient.findUnique.mockResolvedValue(patientRecord());
      mock.doctor.findUnique.mockResolvedValue(doctorRecord());
      mock.doctorSchedule.findMany.mockResolvedValue([scheduleRecord()]);

      mock.appointment.findMany.mockImplementation(async (args: unknown) => {
        const where = (args as { where: { doctorId?: string; patientId?: string } })
          .where;

        if (where.doctorId) {
          return [
            {
              id: 'existing-1',
              dateTime: future,
              durationMinutes: 15,
            },
          ];
        }

        return [];
      });

      await expect(
        service.create({
          patientId: PATIENT_ID,
          doctorId: DOCTOR_ID,
          dateTime: future.toISOString(),
        } as never),
      ).rejects.toThrow(ConflictException);
    });
  });
});
