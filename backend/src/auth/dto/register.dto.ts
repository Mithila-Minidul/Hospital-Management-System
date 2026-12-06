import { IsEmail, IsIn, IsString, MinLength } from 'class-validator';

export const ROLES = [
  'ADMIN',
  'DOCTOR',
  'NURSE',
  'RECEPTIONIST',
  'LAB',
  'PHARMACIST',
  'ACCOUNTANT',
] as const;

export class RegisterDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  password: string;

  @IsIn([...ROLES])
  role: (typeof ROLES)[number];
}