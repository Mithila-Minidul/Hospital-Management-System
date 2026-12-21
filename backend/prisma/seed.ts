import 'dotenv/config';
import * as argon2 from 'argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const ROLES = [
  { name: 'ADMIN', description: 'System administrator - full access' },
  { name: 'DOCTOR', description: 'Physician - clinical records, appointments, requests' },
  { name: 'NURSE', description: 'Nursing staff - patient care and admissions' },
  { name: 'RECEPTIONIST', description: 'Front desk - patients, appointments, billing' },
  { name: 'LAB', description: 'Laboratory staff - tests, samples, results' },
  { name: 'PHARMACIST', description: 'Pharmacy staff - inventory and dispensing' },
  { name: 'ACCOUNTANT', description: 'Finance - invoices, payments, revenue reports' },
  { name: 'UNASSIGNED', description: 'Self-registered account awaiting admin approval' },
] as const;

const PERMISSIONS = {
  'users:manage': 'Approve, suspend and manage user accounts',
  'audit:read': 'View the audit trail',
  'dashboard:read': 'View the dashboard',
  'patients:read': 'View patient records',
  'patients:write': 'Create and update patient records',
  'patients:delete': 'Permanently delete patient records',
  'doctors:read': 'View doctors and schedules',
  'doctors:write': 'Manage doctors and schedules',
  'appointments:read': 'View appointments',
  'appointments:write': 'Book, reschedule and cancel appointments',
  'records:read': 'View medical records',
  'records:write': 'Create and update medical records',
  'lab:read': 'View laboratory requests',
  'lab:request': 'Request laboratory tests',
  'lab:manage': 'Process samples and enter results',
  'lab:configure': 'Manage the laboratory test catalogue',
  'pharmacy:read': 'View medicines and prescriptions',
  'pharmacy:manage': 'Manage inventory and batches',
  'pharmacy:dispense': 'Dispense prescriptions',
  'billing:read': 'View invoices and payments',
  'billing:manage': 'Create invoices and record payments',
  'admissions:read': 'View admissions and beds',
  'admissions:manage': 'Admit, transfer and discharge patients',
  'admissions:configure': 'Configure wards, beds and daily rates',
  'admissions:clinical': 'Record clinical observations and admission notes',
  'patients:documents': 'Upload, download and manage patient documents',
  'staff:read': 'View staff records',
  'staff:manage': 'Manage staff, attendance and leave',
  'staff:self': 'View and manage own attendance and leave',
  'reports:clinical': 'View clinical reports',
  'reports:lab': 'View laboratory reports',
  'reports:pharmacy': 'View pharmacy reports',
  'reports:revenue': 'View revenue reports',
  'reports:all': 'View all reports',
} as const;

type PermissionAction = keyof typeof PERMISSIONS;

const ROLE_PERMISSIONS: Record<string, PermissionAction[]> = {
  ADMIN: Object.keys(PERMISSIONS).filter((p) => p !== 'staff:self') as PermissionAction[],
  DOCTOR: [
    'dashboard:read', 'patients:read', 'patients:write', 'patients:documents', 'doctors:read',
    'appointments:read', 'appointments:write', 'records:read',
    'records:write', 'lab:read', 'lab:request', 'pharmacy:read',
    'admissions:read', 'admissions:clinical', 'staff:self', 'reports:clinical',
  ],
  NURSE: [
    'dashboard:read', 'patients:read', 'patients:write', 'patients:documents', 'doctors:read',
    'appointments:read', 'records:read', 'lab:read', 'pharmacy:read',
    'admissions:read', 'admissions:manage', 'admissions:clinical', 'staff:self',
  ],
  RECEPTIONIST: [
    'dashboard:read', 'patients:read', 'patients:write', 'patients:documents', 'doctors:read',
    'appointments:read', 'appointments:write', 'billing:read',
    'billing:manage', 'admissions:read', 'admissions:manage', 'staff:self',
  ],
  LAB: [
    'dashboard:read', 'patients:read', 'doctors:read',
    'lab:read', 'lab:manage', 'lab:configure', 'staff:self', 'reports:lab',
  ],
  PHARMACIST: [
    'dashboard:read', 'patients:read', 'doctors:read',
    'pharmacy:read', 'pharmacy:manage', 'pharmacy:dispense', 'staff:self',
    'reports:pharmacy',
  ],
  ACCOUNTANT: [
    'dashboard:read', 'patients:read', 'billing:read', 'billing:manage',
    'staff:self', 'reports:revenue',
  ],
  UNASSIGNED: [],
};

async function main() {
  const roleIds = new Map<string, string>();

  for (const role of ROLES) {
    const record = await prisma.role.upsert({
      where: { name: role.name },
      update: { description: role.description },
      create: { name: role.name, description: role.description },
    });
    roleIds.set(role.name, record.id);
  }

  const permissionIds = new Map<PermissionAction, string>();

  for (const [action, description] of Object.entries(PERMISSIONS) as [
    PermissionAction,
    string,
  ][]) {
    const record = await prisma.permission.upsert({
      where: { action },
      update: { description },
      create: { action, description },
    });
    permissionIds.set(action, record.id);
  }

  for (const [roleName, actions] of Object.entries(ROLE_PERMISSIONS)) {
    const roleId = roleIds.get(roleName);
    if (!roleId) throw new Error(`Missing role: ${roleName}`);

    await prisma.rolePermission.deleteMany({ where: { roleId } });

    if (actions.length > 0) {
      await prisma.rolePermission.createMany({
        data: actions.map((action) => ({
          roleId,
          permissionId: permissionIds.get(action)!,
        })),
        skipDuplicates: true,
      });
    }
  }

  const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? 'admin@hms.test')
    .trim()
    .toLowerCase();
  const existingAdmin = await prisma.user.findUnique({
    where: { email: adminEmail },
  });

  if (!existingAdmin) {
    const adminPassword = process.env.SEED_ADMIN_PASSWORD;

    if (!adminPassword || adminPassword.length < 8) {
      throw new Error(
        'Set SEED_ADMIN_PASSWORD (min 8 chars) in backend/.env to create the first admin.',
      );
    }

    const passwordHash = await argon2.hash(adminPassword, {
      type: argon2.argon2id,
    });

    await prisma.user.create({
      data: {
        email: adminEmail,
        passwordHash,
        status: 'ACTIVE',
        roleId: roleIds.get('ADMIN')!,
      },
    });

    console.log(`Created admin: ${adminEmail}`);
  } else {
    console.log(`Admin already exists, left unchanged: ${adminEmail}`);
  }

  const grantCount = Object.values(ROLE_PERMISSIONS).reduce(
    (total, actions) => total + actions.length,
    0,
  );

  console.log(
    `Seeded ${ROLES.length} roles, ${Object.keys(PERMISSIONS).length} permissions, ${grantCount} role grants.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });