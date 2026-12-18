import { IsIn } from 'class-validator';

export const USER_STATUS_TRANSITIONS = ['ACTIVE', 'SUSPENDED'] as const;

export class UpdateUserStatusDto {
  @IsIn(USER_STATUS_TRANSITIONS, {
    message: 'Status must be ACTIVE or SUSPENDED',
  })
  status!: (typeof USER_STATUS_TRANSITIONS)[number];
}
