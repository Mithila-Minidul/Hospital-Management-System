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
import { RecordsService } from './records.service';
import { CreateRecordDto } from './dto/create-record.dto';
import { CreatePrescriptionDto } from './dto/prescription.dto';
import { RecordQueryDto } from './dto/record-query.dto';
import { UpdateRecordDto } from './dto/update-record.dto';

@Controller('records')
export class RecordsController {
  constructor(private readonly records: RecordsService) {}

  @Get()
  @RequirePermissions('records:read')
  findAll(@Query() query: RecordQueryDto) {
    return this.records.findAll(query);
  }

  @Get('summary')
  @RequirePermissions('records:read')
  getSummary() {
    return this.records.getSummary();
  }

  @Get('medicines')
  @RequirePermissions('records:read')
  medicineOptions() {
    return this.records.medicineOptions();
  }

  @Get(':id')
  @RequirePermissions('records:read')
  findOne(@Param('id') id: string) {
    return this.records.findOne(id);
  }

  @Post()
  @RequirePermissions('records:write')
  @Audit('MEDICAL_RECORD_CREATED', 'MedicalRecord')
  create(@Body() dto: CreateRecordDto) {
    return this.records.create(dto);
  }

  @Patch(':id')
  @RequirePermissions('records:write')
  @Audit('MEDICAL_RECORD_UPDATED', 'MedicalRecord')
  update(@Param('id') id: string, @Body() dto: UpdateRecordDto) {
    return this.records.update(id, dto);
  }

  @Post(':id/prescriptions')
  @RequirePermissions('records:write')
  @Audit('PRESCRIPTION_CREATED', 'Prescription')
  addPrescription(
    @Param('id') id: string,
    @Body() dto: CreatePrescriptionDto,
  ) {
    return this.records.addPrescription(id, dto);
  }
}
