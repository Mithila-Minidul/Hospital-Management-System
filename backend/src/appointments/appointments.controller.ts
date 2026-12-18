import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { Audit } from '../common/audit/audit.decorator';
import { AppointmentsService } from './appointments.service';
import { AppointmentAvailabilityQueryDto } from './dto/appointment-availability-query.dto';
import { AppointmentQueryDto } from './dto/appointment-query.dto';
import { AppointmentSummaryQueryDto } from './dto/appointment-summary-query.dto';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { UpdateAppointmentDto } from './dto/update-appointment.dto';
import { UpdateAppointmentStatusDto } from './dto/update-appointment-status.dto';

@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly appointments: AppointmentsService) {}

  @Get()
  @RequirePermissions('appointments:read')
  findAll(@Query() query: AppointmentQueryDto) {
    return this.appointments.findAll(query);
  }

  @Get('summary')
  @RequirePermissions('appointments:read')
  getSummary(@Query() query: AppointmentSummaryQueryDto) {
    return this.appointments.getSummary(query.date);
  }

  @Get('availability')
  @RequirePermissions('appointments:read')
  getAvailability(@Query() query: AppointmentAvailabilityQueryDto) {
    return this.appointments.getAvailability(query);
  }

  @Get(':id')
  @RequirePermissions('appointments:read')
  findOne(@Param('id') id: string) {
    return this.appointments.findOne(id);
  }

  @Post()
  @RequirePermissions('appointments:write')
  @Audit('APPOINTMENT_BOOKED', 'Appointment')
  create(@Body() dto: CreateAppointmentDto) {
    return this.appointments.create(dto);
  }

  @Patch(':id')
  @RequirePermissions('appointments:write')
  @Audit('APPOINTMENT_RESCHEDULED', 'Appointment')
  reschedule(@Param('id') id: string, @Body() dto: UpdateAppointmentDto) {
    return this.appointments.reschedule(id, dto);
  }

  @Patch(':id/status')
  @RequirePermissions('appointments:write')
  @Audit('APPOINTMENT_STATUS_UPDATED', 'Appointment')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateAppointmentStatusDto,
  ) {
    return this.appointments.updateStatus(id, dto);
  }
}
