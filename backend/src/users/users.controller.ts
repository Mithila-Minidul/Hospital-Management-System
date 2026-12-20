import {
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
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedUser } from '../auth/auth.types';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { Audit } from '../common/audit/audit.decorator';
import { CreateUserDto } from './dto/create-user.dto';
import { ResetUserPasswordDto } from './dto/reset-user-password.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { UserQueryDto } from './dto/user-query.dto';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('summary')
  @RequirePermissions('users:manage')
  getSummary() {
    return this.users.getSummary();
  }

  @Get('roles')
  @RequirePermissions('users:manage')
  getRoles() {
    return this.users.getRoles();
  }

  @Get()
  @RequirePermissions('users:manage')
  findAll(@Query() query: UserQueryDto) {
    return this.users.findAll(query);
  }

  @Post()
  @RequirePermissions('users:manage')
  @Audit('USER_CREATED', 'User')
  create(@Body() dto: CreateUserDto) {
    return this.users.create(dto);
  }

  @Patch(':id/status')
  @RequirePermissions('users:manage')
  @Audit('USER_STATUS_CHANGED', 'User')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.users.updateStatus(id, dto.status, user.id);
  }

  @Post(':id/reset-password')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('users:manage')
  @Audit('USER_PASSWORD_RESET', 'User')
  resetPassword(
    @Param('id') id: string,
    @Body() dto: ResetUserPasswordDto,
  ) {
    return this.users.resetPassword(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('users:manage')
  @Audit('USER_DELETED', 'User')
  remove(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.users.remove(id, user.id);
  }

  @Patch(':id')
  @RequirePermissions('users:manage')
  @Audit('USER_UPDATED', 'User')
  update(@Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.users.update(id, dto);
  }
}
