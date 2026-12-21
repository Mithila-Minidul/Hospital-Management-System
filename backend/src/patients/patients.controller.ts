import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { Audit } from '../common/audit/audit.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CreatePatientDto } from './dto/create-patient.dto';
import { PatientQueryDto } from './dto/patient-query.dto';
import { UpdatePatientDto } from './dto/update-patient.dto';
import {
  PATIENT_DOCUMENT_MAX_BYTES,
  PATIENT_DOCUMENT_MIME_TYPES,
} from './patients.constants';
import {
  PatientsService,
  type PatientDocumentUpload,
} from './patients.service';
import {
  AVATAR_UPLOAD_MAX_BYTES,
  AVATAR_UPLOAD_MIME_TYPES,
  type ImageUpload,
} from '../cloudinary/cloudinary.service';

@Controller('patients')
export class PatientsController {
  constructor(private readonly patients: PatientsService) {}

  @Get()
  @RequirePermissions('patients:read')
  findAll(@Query() query: PatientQueryDto) {
    return this.patients.findAll(query);
  }

  @Post()
  @RequirePermissions('patients:write')
  @Audit('PATIENT_CREATED', 'Patient')
  create(@Body() dto: CreatePatientDto) {
    return this.patients.create(dto);
  }

  @Get(':id')
  @RequirePermissions('patients:read')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.patients.findOne(id, user);
  }

  @Patch(':id')
  @RequirePermissions('patients:write')
  @Audit('PATIENT_UPDATED', 'Patient')
  update(@Param('id') id: string, @Body() dto: UpdatePatientDto) {
    return this.patients.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('patients:delete')
  @Audit('PATIENT_DELETED', 'Patient')
  remove(@Param('id') id: string) {
    return this.patients.remove(id);
  }

  @Post(':id/documents')
  @RequirePermissions('patients:documents')
  @Audit('PATIENT_DOCUMENT_UPLOADED', 'PatientDocument')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: PATIENT_DOCUMENT_MAX_BYTES,
        files: 1,
      },
      fileFilter: (_request, file, callback) => {
        if (
          !(PATIENT_DOCUMENT_MIME_TYPES as readonly string[]).includes(
            file.mimetype,
          )
        ) {
          callback(
            new BadRequestException(
              'Only PDF, JPEG and PNG documents can be uploaded',
            ),
            false,
          );
          return;
        }

        callback(null, true);
      },
    }),
  )
  uploadDocument(
    @Param('id') id: string,
    @UploadedFile() file?: PatientDocumentUpload,
  ) {
    return this.patients.addDocument(id, file);
  }

  @Get(':id/documents/:documentId')
  @RequirePermissions('patients:documents')
  async downloadDocument(
    @Param('id') id: string,
    @Param('documentId') documentId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const document = await this.patients.getDocument(id, documentId);
    const file = Buffer.from(document.fileData);
    const fallbackName = document.fileName
      .replace(/[^\x20-\x7e]/g, '_')
      .replace(/["\\]/g, '_');

    res.setHeader('Content-Type', document.fileType);
    res.setHeader('Content-Length', file.length);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${fallbackName}"; filename*=UTF-8''${encodeURIComponent(document.fileName)}`,
    );

    return new StreamableFile(file);
  }

  @Delete(':id/documents/:documentId')
  @RequirePermissions('patients:documents')
  @Audit('PATIENT_DOCUMENT_DELETED', 'PatientDocument')
  removeDocument(
    @Param('id') id: string,
    @Param('documentId') documentId: string,
  ) {
    return this.patients.removeDocument(id, documentId);
  }

  @Post(':id/photo')
  @RequirePermissions('patients:write')
  @Audit('PATIENT_PHOTO_UPLOADED', 'Patient')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: AVATAR_UPLOAD_MAX_BYTES, files: 1 },
      fileFilter: (_request, file, callback) => {
        if (!AVATAR_UPLOAD_MIME_TYPES.includes(file.mimetype)) {
          callback(
            new BadRequestException(
              'Photos must be a JPEG, PNG or WebP image',
            ),
            false,
          );
          return;
        }

        callback(null, true);
      },
    }),
  )
  uploadPhoto(
    @Param('id') id: string,
    @UploadedFile() file?: ImageUpload,
  ) {
    return this.patients.updatePhoto(id, file);
  }

  @Delete(':id/photo')
  @RequirePermissions('patients:write')
  @Audit('PATIENT_PHOTO_REMOVED', 'Patient')
  removePhoto(@Param('id') id: string) {
    return this.patients.removePhoto(id);
  }
}
