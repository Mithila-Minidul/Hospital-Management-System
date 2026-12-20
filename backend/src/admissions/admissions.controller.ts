import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import type { AuthenticatedUser } from '../auth/auth.types';
import { Audit } from '../common/audit/audit.decorator';
import { AdmissionsService } from './admissions.service';
import { AdmissionQueryDto } from './dto/admission-query.dto';
import { CreateAdmissionDto } from './dto/create-admission.dto';
import { CreateAdmissionNoteDto } from './dto/create-admission-note.dto';
import { CreateBedDto, UpdateBedDto } from './dto/bed.dto';
import { DischargeAdmissionDto } from './dto/discharge-admission.dto';
import { TransferAdmissionDto } from './dto/transfer-admission.dto';
import { UpdateAdmissionDto } from './dto/update-admission.dto';
import { CreateWardDto, UpdateWardDto } from './dto/ward.dto';

@Controller('admissions')
export class AdmissionsController {
  constructor(private readonly admissions: AdmissionsService) {}

  @Get()
  @RequirePermissions('admissions:read')
  findAll(@Query() query: AdmissionQueryDto) {
    return this.admissions.findAll(query);
  }

  @Get('summary')
  @RequirePermissions('admissions:read')
  getSummary() {
    return this.admissions.getSummary();
  }

  @Get('board')
  @RequirePermissions('admissions:read')
  getBoard() {
    return this.admissions.getBoard();
  }

  @Get('wards')
  @RequirePermissions('admissions:read')
  listWards() {
    return this.admissions.listWards();
  }

  @Post('wards')
  @RequirePermissions('admissions:configure')
  @Audit('WARD_CREATED', 'Ward')
  createWard(@Body() dto: CreateWardDto) {
    return this.admissions.createWard(dto);
  }

  @Patch('wards/:id')
  @RequirePermissions('admissions:configure')
  @Audit('WARD_UPDATED', 'Ward')
  updateWard(@Param('id') id: string, @Body() dto: UpdateWardDto) {
    return this.admissions.updateWard(id, dto);
  }

  @Delete('wards/:id')
  @RequirePermissions('admissions:configure')
  @Audit('WARD_DELETED', 'Ward')
  removeWard(@Param('id') id: string) {
    return this.admissions.removeWard(id);
  }

  @Post('wards/:id/beds')
  @RequirePermissions('admissions:configure')
  @Audit('BED_CREATED', 'Bed')
  addBed(@Param('id') id: string, @Body() dto: CreateBedDto) {
    return this.admissions.addBed(id, dto);
  }

  @Patch('beds/:id')
  @RequirePermissions('admissions:configure')
  @Audit('BED_UPDATED', 'Bed')
  updateBed(@Param('id') id: string, @Body() dto: UpdateBedDto) {
    return this.admissions.updateBed(id, dto);
  }

  @Delete('beds/:id')
  @RequirePermissions('admissions:configure')
  @Audit('BED_DELETED', 'Bed')
  removeBed(@Param('id') id: string) {
    return this.admissions.removeBed(id);
  }

  @Get(':id')
  @RequirePermissions('admissions:read')
  findOne(@Param('id') id: string) {
    return this.admissions.findOne(id);
  }

  @Post()
  @RequirePermissions('admissions:manage')
  @Audit('ADMISSION_CREATED', 'Admission')
  create(@Body() dto: CreateAdmissionDto) {
    return this.admissions.create(dto);
  }

  @Patch(':id')
  @RequirePermissions('admissions:manage')
  @Audit('ADMISSION_UPDATED', 'Admission')
  update(@Param('id') id: string, @Body() dto: UpdateAdmissionDto) {
    return this.admissions.update(id, dto);
  }

  @Post(':id/transfer')
  @RequirePermissions('admissions:manage')
  @Audit('ADMISSION_TRANSFERRED', 'Admission')
  transfer(@Param('id') id: string, @Body() dto: TransferAdmissionDto) {
    return this.admissions.transfer(id, dto);
  }

  @Post(':id/discharge')
  @RequirePermissions('admissions:manage')
  @Audit('ADMISSION_DISCHARGED', 'Admission')
  discharge(
    @Param('id') id: string,
    @Body() dto: DischargeAdmissionDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admissions.discharge(id, dto, user.id);
  }

  @Post(':id/notes')
  @RequirePermissions('admissions:clinical')
  @Audit('ADMISSION_NOTE_ADDED', 'AdmissionNote')
  addObservation(
    @Param('id') id: string,
    @Body() dto: CreateAdmissionNoteDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admissions.addObservation(id, dto, user.id);
  }
}
