import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Audit } from '../common/audit/audit.decorator';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import {
  AVATAR_UPLOAD_MAX_BYTES,
  AVATAR_UPLOAD_MIME_TYPES,
  type ImageUpload,
} from '../cloudinary/cloudinary.service';
import { DoctorsService } from './doctors.service';
import { CreateDoctorDto } from './dto/create-doctor.dto';
import { CreateDoctorScheduleDto } from './dto/create-doctor-schedule.dto';
import { DoctorQueryDto } from './dto/doctor-query.dto';
import { UpdateDoctorDto } from './dto/update-doctor.dto';
import { UpdateDoctorScheduleDto } from './dto/update-doctor-schedule.dto';

@Controller('doctors')
export class DoctorsController {
  constructor(private readonly doctors: DoctorsService) {}

  @Get()
  @RequirePermissions('doctors:read')
  findAll(@Query() query: DoctorQueryDto) {
    return this.doctors.findAll(query);
  }

  @Post()
  @RequirePermissions('doctors:write')
  @Audit('DOCTOR_CREATED', 'Doctor')
  create(@Body() dto: CreateDoctorDto) {
    return this.doctors.create(dto);
  }

  @Get(':id')
  @RequirePermissions('doctors:read')
  findOne(@Param('id') id: string) {
    return this.doctors.findOne(id);
  }

  @Patch(':id')
  @RequirePermissions('doctors:write')
  @Audit('DOCTOR_UPDATED', 'Doctor')
  update(@Param('id') id: string, @Body() dto: UpdateDoctorDto) {
    return this.doctors.update(id, dto);
  }

  @Get(':id/schedules')
  @RequirePermissions('doctors:read')
  findSchedules(@Param('id') id: string) {
    return this.doctors.findSchedules(id);
  }

  @Post(':id/avatar')
  @RequirePermissions('doctors:write')
  @Audit('DOCTOR_AVATAR_UPLOADED', 'Doctor')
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
  uploadAvatar(
    @Param('id') id: string,
    @UploadedFile() file?: ImageUpload,
  ) {
    return this.doctors.updateAvatar(id, file);
  }

  @Delete(':id/avatar')
  @RequirePermissions('doctors:write')
  @Audit('DOCTOR_AVATAR_REMOVED', 'Doctor')
  removeAvatar(@Param('id') id: string) {
    return this.doctors.removeAvatar(id);
  }

  @Post(':id/schedules')
  @RequirePermissions('doctors:write')
  @Audit('DOCTOR_SCHEDULE_CREATED', 'DoctorSchedule')
  addSchedule(@Param('id') id: string, @Body() dto: CreateDoctorScheduleDto) {
    return this.doctors.addSchedule(id, dto);
  }

  @Patch(':id/schedules/:scheduleId')
  @RequirePermissions('doctors:write')
  @Audit('DOCTOR_SCHEDULE_UPDATED', 'DoctorSchedule')
  updateSchedule(
    @Param('id') id: string,
    @Param('scheduleId') scheduleId: string,
    @Body() dto: UpdateDoctorScheduleDto,
  ) {
    return this.doctors.updateSchedule(id, scheduleId, dto);
  }

  @Delete(':id/schedules/:scheduleId')
  @RequirePermissions('doctors:write')
  @Audit('DOCTOR_SCHEDULE_DELETED', 'DoctorSchedule')
  removeSchedule(
    @Param('id') id: string,
    @Param('scheduleId') scheduleId: string,
  ) {
    return this.doctors.removeSchedule(id, scheduleId);
  }
}
