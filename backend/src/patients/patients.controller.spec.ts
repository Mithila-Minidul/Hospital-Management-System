import { StreamableFile } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { PermissionsGuard } from '../auth/permissions.guard';
import { PERMISSIONS_KEY } from '../auth/require-permissions.decorator';
import { AUDIT_KEY } from '../common/audit/audit.decorator';
import { PatientsController } from './patients.controller';
import type { PatientsService } from './patients.service';

describe('PatientsController', () => {
  const reflector = new Reflector();

  it('protects read routes with patients:read', () => {
    for (const handler of [
      PatientsController.prototype.findAll,
      PatientsController.prototype.findOne,
    ]) {
      expect(reflector.get<string[]>(PERMISSIONS_KEY, handler)).toEqual([
        'patients:read',
      ]);
    }
  });

  it('protects write routes with patients:write', () => {
    for (const handler of [
      PatientsController.prototype.create,
      PatientsController.prototype.update,
      PatientsController.prototype.uploadPhoto,
      PatientsController.prototype.removePhoto,
    ]) {
      expect(reflector.get<string[]>(PERMISSIONS_KEY, handler)).toEqual([
        'patients:write',
      ]);
    }
  });

  it('protects document routes with patients:documents', () => {
    for (const handler of [
      PatientsController.prototype.downloadDocument,
      PatientsController.prototype.uploadDocument,
      PatientsController.prototype.removeDocument,
    ]) {
      expect(reflector.get<string[]>(PERMISSIONS_KEY, handler)).toEqual([
        'patients:documents',
      ]);
    }
  });

  it('protects delete routes with patients:delete', () => {
    expect(
      reflector.get<string[]>(
        PERMISSIONS_KEY,
        PatientsController.prototype.remove,
      ),
    ).toEqual(['patients:delete']);
  });

  it('audits patient deletion', () => {
    expect(
      reflector.get(AUDIT_KEY, PatientsController.prototype.remove),
    ).toEqual({ action: 'PATIENT_DELETED', entity: 'Patient' });
  });

  it('audits patient and document mutations', () => {
    expect(
      reflector.get(AUDIT_KEY, PatientsController.prototype.create),
    ).toEqual({ action: 'PATIENT_CREATED', entity: 'Patient' });
    expect(
      reflector.get(AUDIT_KEY, PatientsController.prototype.update),
    ).toEqual({ action: 'PATIENT_UPDATED', entity: 'Patient' });
    expect(
      reflector.get(AUDIT_KEY, PatientsController.prototype.uploadDocument),
    ).toEqual({
      action: 'PATIENT_DOCUMENT_UPLOADED',
      entity: 'PatientDocument',
    });
    expect(
      reflector.get(AUDIT_KEY, PatientsController.prototype.removeDocument),
    ).toEqual({
      action: 'PATIENT_DOCUMENT_DELETED',
      entity: 'PatientDocument',
    });
  });

  it('enforces permissions through the guard using route metadata', () => {
    const guard = new PermissionsGuard(reflector);
    const context = {
      getHandler: () => PatientsController.prototype.create,
      getClass: () => PatientsController,
      switchToHttp: () => ({
        getRequest: () => ({
          user: {
            id: 'user-1',
            email: 'doctor@example.test',
            role: 'DOCTOR',
            status: 'ACTIVE',
            permissions: ['patients:read'],
          },
        }),
      }),
    } as unknown as ExecutionContext;

    expect(() => guard.canActivate(context)).toThrow(
      'Missing required permission: patients:write',
    );
  });

  it('streams downloaded documents with safe headers', async () => {
    const getDocument = jest.fn().mockResolvedValue({
      fileName: 'Patient report.pdf',
      fileType: 'application/pdf',
      fileData: Buffer.from('%PDF-1.4 test'),
    });
    const controller = new PatientsController({
      getDocument,
    } as unknown as PatientsService);
    const response = { setHeader: jest.fn() } as unknown as Response;

    const file = await controller.downloadDocument(
      'patient-1',
      'document-1',
      response,
    );

    expect(getDocument).toHaveBeenCalledWith('patient-1', 'document-1');
    expect(response.setHeader).toHaveBeenCalledWith(
      'Content-Type',
      'application/pdf',
    );
    expect(response.setHeader).toHaveBeenCalledWith(
      'Content-Disposition',
      expect.stringContaining("filename*=UTF-8''Patient%20report.pdf"),
    );
    expect(file).toBeInstanceOf(StreamableFile);
  });
});
