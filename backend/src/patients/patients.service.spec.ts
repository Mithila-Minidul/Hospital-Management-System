import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.types';
import type { PrismaService } from '../prisma/prisma.service';
import type { PatientQueryDto } from './dto/patient-query.dto';
import { PatientsService } from './patients.service';

const PATIENT_ID = '0f3f64fb-6e63-4a9e-bfa0-1cdb87fe4026';
const DOCTOR_ID = 'a2ee12d0-670c-4f70-b68d-9f945fd172c4';

const adminUser: AuthenticatedUser = {
  id: 'user-admin',
  email: 'admin@example.test',
  role: 'ADMIN',
  status: 'ACTIVE',
  permissions: [
    'patients:read',
    'patients:write',
    'records:read',
    'appointments:read',
    'admissions:read',
    'lab:read',
  ],
};

const readOnlyUser: AuthenticatedUser = {
  id: 'user-read',
  email: 'read@example.test',
  role: 'RECEPTIONIST',
  status: 'ACTIVE',
  permissions: ['patients:read'],
};

function patientRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: PATIENT_ID,
    firstName: 'Nimal',
    lastName: 'Perera',
    dateOfBirth: new Date(Date.UTC(1956, 4, 10)),
    gender: 'Male',
    phone: '+94 77 245 1180',
    address: '12 Temple Road, Colombo',
    createdAt: new Date('2026-01-15T09:00:00.000Z'),
    ...overrides,
  };
}

function createPrismaMock() {
  const mock = {
    patient: {
      count: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    medicalRecord: { findMany: jest.fn(), deleteMany: jest.fn() },
    appointment: { findMany: jest.fn(), deleteMany: jest.fn() },
    admission: { findMany: jest.fn(), deleteMany: jest.fn() },
    invoice: { deleteMany: jest.fn() },
    labTest: { findMany: jest.fn(), count: jest.fn(), deleteMany: jest.fn() },
    doctor: { findMany: jest.fn() },
    patientDocument: {
      findMany: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      delete: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  mock.$transaction.mockImplementation(
    async (
      input:
        | ((tx: typeof mock) => Promise<unknown> | unknown)
        | Promise<unknown>[],
    ) => {
      if (typeof input === 'function') return input(mock);
      return Promise.all(input);
    },
  );

  return mock;
}

function createCloudinaryMock() {
  return { deleteImage: jest.fn().mockResolvedValue(undefined) };
}

function createService(mock = createPrismaMock()) {
  const cloudinary = createCloudinaryMock();
  return {
    mock,
    cloudinary,
    service: new PatientsService(
      mock as unknown as PrismaService,
      cloudinary as never,
    ),
  };
}

describe('PatientsService', () => {
  describe('findAll', () => {
    it('searches names and phone numbers with pagination and sorting', async () => {
      const { mock, service } = createService();
      const createdAt = new Date('2026-02-01T10:00:00.000Z');
      mock.patient.count.mockResolvedValue(2);
      mock.patient.findMany.mockResolvedValue([
        patientRecord({ createdAt }),
        patientRecord({ id: 'second', firstName: 'Kavindi', gender: 'Female' }),
      ]);

      const result = await service.findAll({
        search: 'Nimal 077',
        gender: 'Male',
        sortBy: 'firstName',
        sortOrder: 'asc',
        page: 2,
        pageSize: 1,
      } as PatientQueryDto);

      expect(mock.patient.count).toHaveBeenCalledWith({
        where: expect.objectContaining({ gender: 'Male' }),
      });

      const args = mock.patient.findMany.mock.calls[0][0] as {
        where: {
          gender: string;
          AND: { OR: Record<string, unknown>[] }[];
        };
        orderBy: unknown;
        skip: number;
        take: number;
      };

      expect(args.where.gender).toBe('Male');
      expect(args.where.AND).toHaveLength(2);
      expect(args.where.AND[0].OR).toEqual([
        { firstName: { contains: 'Nimal', mode: 'insensitive' } },
        { lastName: { contains: 'Nimal', mode: 'insensitive' } },
        { phone: { contains: 'Nimal' } },
      ]);
      expect(args.where.AND[1].OR).toHaveLength(3);
      expect(args.orderBy).toEqual([{ firstName: 'asc' }, { lastName: 'asc' }]);
      expect(args.skip).toBe(1);
      expect(args.take).toBe(1);

      expect(result.meta).toEqual({
        page: 2,
        pageSize: 1,
        total: 2,
        totalPages: 2,
      });
      expect(result.items[0]).toEqual({
        id: PATIENT_ID,
        firstName: 'Nimal',
        lastName: 'Perera',
        dateOfBirth: patientRecord().dateOfBirth.toISOString(),
        age: expect.any(Number),
        gender: 'Male',
        phone: '+94 77 245 1180',
        address: '12 Temple Road, Colombo',
        createdAt: createdAt.toISOString(),
      });
    });

    it('matches a full UUID when searching by patient ID', async () => {
      const { mock, service } = createService();
      mock.patient.count.mockResolvedValue(0);
      mock.patient.findMany.mockResolvedValue([]);

      await service.findAll({
        search: PATIENT_ID,
        sortBy: 'createdAt',
        sortOrder: 'desc',
        page: 1,
        pageSize: 20,
      } as PatientQueryDto);

      const args = mock.patient.findMany.mock.calls[0][0] as {
        where: { AND: { OR: Record<string, unknown>[] }[] };
      };

      expect(args.where.AND[0].OR).toContainEqual({ id: PATIENT_ID });
    });
  });

  describe('findOne', () => {
    it('throws when the patient does not exist', async () => {
      const { mock, service } = createService();
      mock.patient.findUnique.mockResolvedValue(null);

      await expect(service.findOne(PATIENT_ID, adminUser)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('hides clinical history when the role has no clinical permissions', async () => {
      const { mock, service } = createService();
      mock.patient.findUnique.mockResolvedValue({
        ...patientRecord(),
        _count: {
          appointments: 3,
          admissions: 0,
          medicalRecords: 2,
          documents: 1,
        },
      });
      mock.patientDocument.findMany.mockResolvedValue([
        {
          id: 'doc-1',
          fileName: 'Referral.pdf',
          fileType: 'application/pdf',
          uploadedAt: new Date('2026-03-01T08:30:00.000Z'),
        },
      ]);

      const result = await service.findOne(PATIENT_ID, readOnlyUser);

      expect(result.history).toBeNull();
      expect(result.documents).toEqual([
        {
          id: 'doc-1',
          fileName: 'Referral.pdf',
          fileType: 'application/pdf',
          uploadedAt: '2026-03-01T08:30:00.000Z',
        },
      ]);
      expect(mock.medicalRecord.findMany).not.toHaveBeenCalled();
      expect(mock.appointment.findMany).not.toHaveBeenCalled();
      expect(mock.admission.findMany).not.toHaveBeenCalled();
      expect(mock.labTest.findMany).not.toHaveBeenCalled();
    });

    it('returns permission-filtered history and totals', async () => {
      const { mock, service } = createService();
      mock.patient.findUnique.mockResolvedValue({
        ...patientRecord(),
        _count: {
          appointments: 4,
          admissions: 0,
          medicalRecords: 1,
          documents: 1,
        },
      });
      mock.patientDocument.findMany.mockResolvedValue([]);
      mock.medicalRecord.findMany.mockResolvedValue([
        {
          id: 'record-1',
          diagnosis: 'Hypertension',
          treatment: 'Lifestyle changes',
          createdAt: new Date('2026-02-10T09:15:00.000Z'),
          doctor: {
            specialization: 'Cardiology',
            user: { email: 'anushka.perera@medicore.test' },
            department: { name: 'Cardiology' },
          },
          prescriptions: [
            {
              id: 'rx-1',
              status: 'PENDING',
              items: [
                {
                  quantity: 30,
                  dosage: '1 tablet daily',
                  medicine: { name: 'Amlodipine 5mg' },
                },
              ],
            },
          ],
        },
      ]);
      mock.appointment.findMany.mockResolvedValue([
        {
          id: 'appointment-1',
          dateTime: new Date('2026-02-10T09:00:00.000Z'),
          status: 'COMPLETED',
          reason: 'Review',
          doctor: {
            specialization: 'Cardiology',
            user: { email: 'anushka.perera@medicore.test' },
            department: { name: 'Cardiology' },
          },
        },
      ]);
      mock.admission.findMany.mockResolvedValue([]);
      mock.labTest.findMany.mockResolvedValue([
        {
          id: 'lab-1',
          doctorId: DOCTOR_ID,
          testName: 'Full blood count',
          category: 'HAEMATOLOGY',
          sampleType: 'BLOOD',
          priority: 'ROUTINE',
          status: 'COMPLETED',
          resultSummary: 'Normal haemoglobin',
          resultData: 'Hb 13.2 g/dL',
          referenceRange: 'Hb 13.0–17.0 g/dL',
          collectedAt: new Date('2026-02-11T08:00:00.000Z'),
          resultedAt: new Date('2026-02-11T09:00:00.000Z'),
          verifiedAt: null,
          createdAt: new Date('2026-02-11T07:30:00.000Z'),
        },
      ]);
      mock.labTest.count.mockResolvedValue(3);
      mock.doctor.findMany.mockResolvedValue([
        {
          id: DOCTOR_ID,
          specialization: 'Cardiology',
          user: { email: 'anushka.perera@medicore.test' },
          department: { name: 'Cardiology' },
        },
      ]);

      const result = await service.findOne(PATIENT_ID, adminUser);

      expect(result.history?.totals).toEqual({
        records: 1,
        appointments: 4,
        admissions: 0,
        labTests: 3,
      });
      expect(result.history?.records?.[0].doctorName).toBe('Anushka Perera');
      expect(result.history?.records?.[0].prescriptions[0]).toEqual({
        id: 'rx-1',
        status: 'PENDING',
        statusLabel: 'Pending',
        items: [
          {
            medicine: 'Amlodipine 5mg',
            quantity: 30,
            dosage: '1 tablet daily',
          },
        ],
      });
      expect(result.history?.appointments?.[0].statusLabel).toBe('Completed');
      expect(result.history?.admissions).toEqual([]);
      expect(result.history?.labTests?.[0]).toEqual({
        id: 'lab-1',
        testName: 'Full blood count',
        category: 'HAEMATOLOGY',
        sampleType: 'BLOOD',
        priority: 'ROUTINE',
        status: 'COMPLETED',
        statusLabel: 'Awaiting verification',
        resultSummary: 'Normal haemoglobin',
        resultData: 'Hb 13.2 g/dL',
        referenceRange: 'Hb 13.0–17.0 g/dL',
        collectedAt: '2026-02-11T08:00:00.000Z',
        resultedAt: '2026-02-11T09:00:00.000Z',
        verifiedAt: null,
        createdAt: '2026-02-11T07:30:00.000Z',
        doctorName: 'Anushka Perera',
        doctorAvatarUrl: null,
        department: 'Cardiology',
        specialization: 'Cardiology',
      });
    });
  });

  describe('create', () => {
    it('creates a patient with a parsed date of birth', async () => {
      const { mock, service } = createService();
      mock.patient.create.mockResolvedValue(
        patientRecord({ createdAt: new Date('2026-03-02T11:00:00.000Z') }),
      );

      const result = await service.create({
        firstName: 'Nimal',
        lastName: 'Perera',
        dateOfBirth: '1956-05-10',
        gender: 'Male',
        phone: '+94 77 245 1180',
        address: '12 Temple Road, Colombo',
      });

      const args = mock.patient.create.mock.calls[0][0] as {
        data: { dateOfBirth: Date; address: string | null };
      };

      expect(args.data.dateOfBirth).toEqual(new Date(Date.UTC(1956, 4, 10)));
      expect(args.data.dateOfBirth.toISOString()).toBe(
        '1956-05-10T00:00:00.000Z',
      );
      expect(args.data.address).toBe('12 Temple Road, Colombo');
      expect(result.createdAt).toBe('2026-03-02T11:00:00.000Z');
    });

    it('rejects future and impossible dates of birth', async () => {
      const { mock, service } = createService();

      await expect(
        service.create({
          firstName: 'Future',
          lastName: 'Patient',
          dateOfBirth: '2999-01-01',
          gender: 'Other',
          phone: '+94 70 000 0000',
        }),
      ).rejects.toThrow('Date of birth cannot be in the future');

      await expect(
        service.create({
          firstName: 'Impossible',
          lastName: 'Patient',
          dateOfBirth: '2023-02-30',
          gender: 'Other',
          phone: '+94 70 000 0000',
        }),
      ).rejects.toThrow('Enter a valid date of birth');

      expect(mock.patient.create).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('throws when the patient does not exist', async () => {
      const { mock, service } = createService();
      mock.patient.findUnique.mockResolvedValue(null);

      await expect(
        service.update(PATIENT_ID, { phone: '+94 70 000 0000' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('rejects an update without any changes', async () => {
      const { mock, service } = createService();
      mock.patient.findUnique.mockResolvedValue({ id: PATIENT_ID });

      await expect(service.update(PATIENT_ID, {})).rejects.toThrow(
        new BadRequestException('No patient changes were supplied'),
      );
      expect(mock.patient.update).not.toHaveBeenCalled();
    });

    it('updates supplied fields including clearing the address', async () => {
      const { mock, service } = createService();
      mock.patient.findUnique.mockResolvedValue({ id: PATIENT_ID });
      mock.patient.update.mockResolvedValue(patientRecord({ address: null }));

      const result = await service.update(PATIENT_ID, {
        phone: '+94 70 000 0000',
        address: null,
      });

      expect(mock.patient.update).toHaveBeenCalledWith({
        where: { id: PATIENT_ID },
        data: { phone: '+94 70 000 0000', address: null },
        select: expect.any(Object),
      });
      expect(result.address).toBeNull();
    });
  });

  describe('remove', () => {
    it('throws when the patient does not exist', async () => {
      const { mock, cloudinary, service } = createService();
      mock.patient.findUnique.mockResolvedValue(null);

      await expect(service.remove(PATIENT_ID)).rejects.toThrow(
        NotFoundException,
      );
      expect(mock.patient.delete).not.toHaveBeenCalled();
      expect(cloudinary.deleteImage).not.toHaveBeenCalled();
    });

    it('removes linked clinical and billing records before the patient', async () => {
      const { mock, cloudinary, service } = createService();
      mock.patient.findUnique.mockResolvedValue({
        id: PATIENT_ID,
        photoPublicId: 'Hospital MS/patients/photo-1',
      });
      mock.patient.delete.mockResolvedValue({ id: PATIENT_ID });

      const result = await service.remove(PATIENT_ID);

      expect(mock.medicalRecord.deleteMany).toHaveBeenCalledWith({
        where: { patientId: PATIENT_ID },
      });
      expect(mock.labTest.deleteMany).toHaveBeenCalledWith({
        where: { patientId: PATIENT_ID },
      });
      expect(mock.admission.deleteMany).toHaveBeenCalledWith({
        where: { patientId: PATIENT_ID },
      });
      expect(mock.invoice.deleteMany).toHaveBeenCalledWith({
        where: { patientId: PATIENT_ID },
      });
      expect(mock.appointment.deleteMany).toHaveBeenCalledWith({
        where: { patientId: PATIENT_ID },
      });
      expect(mock.patient.delete).toHaveBeenCalledWith({
        where: { id: PATIENT_ID },
      });
      expect(cloudinary.deleteImage).toHaveBeenCalledWith(
        'Hospital MS/patients/photo-1',
      );
      expect(result.id).toBe(PATIENT_ID);
    });
  });

  describe('documents', () => {
    const validFile = {
      originalname: '..\\..\\Patient report.pdf',
      mimetype: 'application/pdf',
      size: 1024,
      buffer: Buffer.from('%PDF-1.4 test'),
    };

    it('requires a file and validates type, size and patient', async () => {
      const { mock, service } = createService();

      await expect(service.addDocument(PATIENT_ID)).rejects.toThrow(
        'Choose a document to upload',
      );

      await expect(
        service.addDocument(PATIENT_ID, {
          ...validFile,
          mimetype: 'text/plain',
        }),
      ).rejects.toThrow('Only PDF, JPEG and PNG documents can be uploaded');

      await expect(
        service.addDocument(PATIENT_ID, { ...validFile, size: 0 }),
      ).rejects.toThrow('The selected document is empty');

      await expect(
        service.addDocument(PATIENT_ID, {
          ...validFile,
          size: 5 * 1024 * 1024 + 1,
        }),
      ).rejects.toThrow('Documents must be 5 MB or smaller');

      mock.patient.findUnique.mockResolvedValue(null);

      await expect(service.addDocument(PATIENT_ID, validFile)).rejects.toThrow(
        NotFoundException,
      );
      expect(mock.patientDocument.create).not.toHaveBeenCalled();
    });

    it('stores a sanitized document', async () => {
      const { mock, service } = createService();
      mock.patient.findUnique.mockResolvedValue({ id: PATIENT_ID });
      mock.patientDocument.create.mockResolvedValue({
        id: 'document-1',
        fileName: 'Patient report.pdf',
        fileType: 'application/pdf',
        uploadedAt: new Date('2026-04-01T10:30:00.000Z'),
      });

      const result = await service.addDocument(PATIENT_ID, validFile);
      const args = mock.patientDocument.create.mock.calls[0][0] as {
        data: { fileName: string; fileData: Uint8Array };
      };

      expect(args.data.fileName).toBe('Patient report.pdf');
      expect(args.data.fileData).toBeInstanceOf(Uint8Array);
      expect(Array.from(args.data.fileData)).toEqual(
        Array.from(validFile.buffer),
      );
      expect(result).toEqual({
        id: 'document-1',
        fileName: 'Patient report.pdf',
        fileType: 'application/pdf',
        uploadedAt: '2026-04-01T10:30:00.000Z',
      });
    });

    it('rejects missing documents on download and delete', async () => {
      const { mock, service } = createService();
      mock.patientDocument.findFirst.mockResolvedValue(null);

      await expect(service.getDocument(PATIENT_ID, 'missing')).rejects.toThrow(
        'Document not found',
      );
      await expect(
        service.removeDocument(PATIENT_ID, 'missing'),
      ).rejects.toThrow('Document not found');
      expect(mock.patientDocument.delete).not.toHaveBeenCalled();
    });

    it('returns the stored document payload for download', async () => {
      const { mock, service } = createService();
      mock.patientDocument.findFirst.mockResolvedValue({
        fileName: 'Report.pdf',
        fileType: 'application/pdf',
        fileData: Buffer.from('%PDF-1.4'),
      });

      const document = await service.getDocument(PATIENT_ID, 'document-1');

      expect(mock.patientDocument.findFirst).toHaveBeenCalledWith({
        where: { id: 'document-1', patientId: PATIENT_ID },
        select: {
          fileName: true,
          fileType: true,
          fileData: true,
        },
      });
      expect(document.fileName).toBe('Report.pdf');
    });

    it('deletes an existing document', async () => {
      const { mock, service } = createService();
      mock.patientDocument.findFirst.mockResolvedValue({ id: 'document-1' });
      mock.patientDocument.delete.mockResolvedValue({});

      await expect(
        service.removeDocument(PATIENT_ID, 'document-1'),
      ).resolves.toEqual({ id: 'document-1', success: true });
      expect(mock.patientDocument.delete).toHaveBeenCalledWith({
        where: { id: 'document-1' },
      });
    });
  });
});
