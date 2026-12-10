import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { Audit } from '../common/audit/audit.decorator';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { DepartmentsService } from './departments.service';
import { CreateDepartmentDto } from './dto/create-department.dto';
import { UpdateDepartmentDto } from './dto/update-department.dto';

@Controller('departments')
export class DepartmentsController {
  constructor(private readonly departments: DepartmentsService) {}

  @Get()
  @RequirePermissions('doctors:read')
  findAll() {
    return this.departments.findAll();
  }

  @Post()
  @RequirePermissions('doctors:write')
  @Audit('DEPARTMENT_CREATED', 'Department')
  create(@Body() dto: CreateDepartmentDto) {
    return this.departments.create(dto);
  }

  @Get(':id')
  @RequirePermissions('doctors:read')
  findOne(@Param('id') id: string) {
    return this.departments.findOne(id);
  }

  @Patch(':id')
  @RequirePermissions('doctors:write')
  @Audit('DEPARTMENT_UPDATED', 'Department')
  update(@Param('id') id: string, @Body() dto: UpdateDepartmentDto) {
    return this.departments.update(id, dto);
  }

  @Delete(':id')
  @RequirePermissions('doctors:write')
  @Audit('DEPARTMENT_DELETED', 'Department')
  remove(@Param('id') id: string) {
    return this.departments.remove(id);
  }
}
