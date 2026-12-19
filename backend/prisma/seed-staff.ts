import 'dotenv/config';
import * as argon2 from 'argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

const DEMO_PREFIX = 'demo-';
const DEMO_PASSWORD = '123456789';

type StaffRole = 'NURSE' | 'RECEPTIONIST' | 'LAB' | 'PHARMACIST' | 'ACCOUNTANT';

const STAFF = [
  {
    key: 'sachini',
    email: 'sachini.gunawardena@medicore.test',
    firstName: 'Sachini',
    lastName: 'Gunawardena',
    gender: 'FEMALE',
    role: 'NURSE',
    department: 'General Medicine',
    designation: 'Senior Staff Nurse',
  },
  {
    key: 'tharushi',
    email: 'tharushi.alwis@medicore.test',
    firstName: 'Tharushi',
    lastName: 'Alwis',
    gender: 'FEMALE',
    role: 'NURSE',
    department: 'Paediatrics',
    designation: 'Staff Nurse',
  },
  {
    key: 'chamika',
    email: 'chamika.herath@medicore.test',
    firstName: 'Chamika',
    lastName: 'Herath',
    gender: 'MALE',
    role: 'NURSE',
    department: 'Cardiology',
    designation: 'Staff Nurse',
  },
  {
    key: 'nimali',
    email: 'nimali.jayawardena@medicore.test',
    firstName: 'Nimali',
    lastName: 'Jayawardena',
    gender: 'FEMALE',
    role: 'RECEPTIONIST',
    department: 'General Medicine',
    designation: 'Front Desk Coordinator',
  },
  {
    key: 'ishani',
    email: 'ishani.weerasinghe@medicore.test',
    firstName: 'Ishani',
    lastName: 'Weerasinghe',
    gender: 'FEMALE',
    role: 'RECEPTIONIST',
    department: 'Dermatology',
    designation: 'Patient Services Officer',
  },
  {
    key: 'kasun',
    email: 'kasun.ekanayake@medicore.test',
    firstName: 'Kasun',
    lastName: 'Ekanayake',
    gender: 'MALE',
    role: 'LAB',
    department: 'General Medicine',
    designation: 'Senior Medical Laboratory Technologist',
  },
  {
    key: 'nuwan',
    email: 'nuwan.karunaratne@medicore.test',
    firstName: 'Nuwan',
    lastName: 'Karunaratne',
    gender: 'MALE',
    role: 'LAB',
    department: 'General Medicine',
    designation: 'Medical Laboratory Technologist',
  },
  {
    key: 'dilini',
    email: 'dilini.rajapaksa@medicore.test',
    firstName: 'Dilini',
    lastName: 'Rajapaksa',
    gender: 'FEMALE',
    role: 'PHARMACIST',
    department: 'General Medicine',
    designation: 'Senior Pharmacist',
  },
  {
    key: 'piumi',
    email: 'piumi.dissanayake@medicore.test',
    firstName: 'Piumi',
    lastName: 'Dissanayake',
    gender: 'FEMALE',
    role: 'PHARMACIST',
    department: 'General Medicine',
    designation: 'Clinical Pharmacist',
  },
  {
    key: 'lahiru',
    email: 'lahiru.bandaranayake@medicore.test',
    firstName: 'Lahiru',
    lastName: 'Bandaranayake',
    gender: 'MALE',
    role: 'ACCOUNTANT',
    department: 'General Medicine',
    designation: 'Accounts Officer',
  },
] as const satisfies ReadonlyArray<{
  key: string;
  email: string;
  firstName: string;
  lastName: string;
  gender: string;
  role: StaffRole;
  department: string;
  designation: string;
}>;

const LEAVE_PLANS = [
  {
    key: 'sachini',
    startOffset: 4,
    endOffset: 6,
    reason: 'Annual leave for a family trip',
    status: 'APPROVED',
  },
  {
    key: 'tharushi',
    startOffset: -9,
    endOffset: -8,
    reason: 'Fever - medical rest advised',
    status: 'APPROVED',
  },
  {
    key: 'chamika',
    startOffset: 10,
    endOffset: 12,
    reason: 'Personal leave for family matters',
    status: 'PENDING',
  },
  {
    key: 'nimali',
    startOffset: 2,
    endOffset: 2,
    reason: 'Medical appointment',
    status: 'APPROVED',
  },
  {
    key: 'ishani',
    startOffset: -5,
    endOffset: -4,
    reason: 'Leave request during clinic peak',
    status: 'REJECTED',
  },
  {
    key: 'kasun',
    startOffset: -16,
    endOffset: -15,
    reason: 'Annual leave',
    status: 'APPROVED',
  },
  {
    key: 'nuwan',
    startOffset: 5,
    endOffset: 7,
    reason: 'Study leave for certification exam',
    status: 'PENDING',
  },
  {
    key: 'dilini',
    startOffset: 7,
    endOffset: 9,
    reason: 'Annual leave',
    status: 'APPROVED',
  },
  {
    key: 'piumi',
    startOffset: 1,
    endOffset: 2,
    reason: 'Coverage unavailable during stock audit',
    status: 'REJECTED',
  },
  {
    key: 'lahiru',
    startOffset: 14,
    endOffset: 15,
    reason: 'Personal leave',
    status: 'PENDING',
  },
] as const;

function portraitUrl(gender: string, index: number) {
  const set = gender.trim().toLowerCase().startsWith('f') ? 'women' : 'men';
  const number = (index % 90) + 1;
  return `https://randomuser.me/api/portraits/${set}/${number}.jpg`;
}

function startOfDay(date: Date) {
  const value = new Date(date);
  value.setHours(0, 0, 0, 0);
  return value;
}

function addDays(date: Date, amount: number) {
  const value = new Date(date);
  value.setDate(value.getDate() + amount);
  return value;
}

function atLocalTime(date: Date, hour: number, minute = 0) {
  const value = new Date(date);
  value.setHours(hour, minute, 0, 0);
  return value;
}

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function utcDateOnly(date: Date) {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
}

export async function seedStaffDemo(prisma: PrismaClient) {
  const [roles, departments] = await Promise.all([
    prisma.role.findMany({
      where: { name: { in: ['NURSE', 'RECEPTIONIST', 'LAB', 'PHARMACIST', 'ACCOUNTANT'] } },
      select: { id: true, name: true },
    }),
    prisma.department.findMany({ select: { id: true, name: true } }),
  ]);

  const roleIds = new Map(roles.map((role) => [role.name, role.id]));
  const departmentIds = new Map(
    departments.map((department) => [department.name, department.id]),
  );

  for (const staff of STAFF) {
    if (!roleIds.has(staff.role)) {
      throw new Error(`The ${staff.role} role is missing. Run \`npm run seed\` first.`);
    }
    if (!departmentIds.has(staff.department)) {
      throw new Error(
        `The ${staff.department} department is missing. Run \`npm run seed:demo\` first.`,
      );
    }
  }

  const passwordHash = await argon2.hash(DEMO_PASSWORD, {
    type: argon2.argon2id,
  });

  const employeeIds = new Map<string, string>();

  for (const [index, staff] of STAFF.entries()) {
    const user = await prisma.user.upsert({
      where: { email: staff.email },
      update: {
        passwordHash,
        status: 'ACTIVE',
        roleId: roleIds.get(staff.role)!,
        firstName: staff.firstName,
        lastName: staff.lastName,
        gender: staff.gender,
      },
      create: {
        email: staff.email,
        passwordHash,
        status: 'ACTIVE',
        roleId: roleIds.get(staff.role)!,
        firstName: staff.firstName,
        lastName: staff.lastName,
        gender: staff.gender,
        avatarUrl: portraitUrl(staff.gender, index + 10),
      },
    });

    const employee = await prisma.employee.upsert({
      where: { userId: user.id },
      update: {
        departmentId: departmentIds.get(staff.department)!,
        designation: staff.designation,
      },
      create: {
        id: `${DEMO_PREFIX}emp-${staff.key}`,
        userId: user.id,
        departmentId: departmentIds.get(staff.department)!,
        designation: staff.designation,
      },
      select: { id: true },
    });

    employeeIds.set(staff.key, employee.id);
  }

  const today = startOfDay(new Date());

  await prisma.leaveRecord.deleteMany({
    where: { id: { startsWith: `${DEMO_PREFIX}leave-` } },
  });

  await prisma.leaveRecord.createMany({
    data: LEAVE_PLANS.map((plan) => ({
      id: `${DEMO_PREFIX}leave-${plan.key}`,
      employeeId: employeeIds.get(plan.key)!,
      startDate: utcDateOnly(addDays(today, plan.startOffset)),
      endDate: utcDateOnly(addDays(today, plan.endOffset)),
      reason: plan.reason,
      status: plan.status,
    })),
  });

  const leaveDaysByEmployee = new Map<string, Set<string>>();
  for (const plan of LEAVE_PLANS) {
    if (plan.status !== 'APPROVED') continue;
    const days = leaveDaysByEmployee.get(plan.key) ?? new Set<string>();
    for (let offset = plan.startOffset; offset <= plan.endOffset; offset += 1) {
      days.add(dateKey(addDays(today, offset)));
    }
    leaveDaysByEmployee.set(plan.key, days);
  }

  const attendance: {
    id: string;
    employeeId: string;
    date: Date;
    clockIn: Date;
    clockOut: Date | null;
    status: string;
  }[] = [];

  for (let dayOffset = 14; dayOffset >= 0; dayOffset -= 1) {
    const day = addDays(today, -dayOffset);
    const weekday = day.getDay();
    if (dayOffset !== 0 && (weekday === 0 || weekday === 6)) continue;

    const key = dateKey(day);
    const date = utcDateOnly(day);

    for (const [index, staff] of STAFF.entries()) {
      const employeeId = employeeIds.get(staff.key)!;
      let status: string;
      let clockIn: Date;
      let clockOut: Date | null;

      if (dayOffset === 0) {
        status =
          index === 5 ? 'ABSENT' : index === 2 || index === 7 ? 'LATE' : 'PRESENT';
        if (status === 'ABSENT') {
          clockIn = atLocalTime(day, 9, 0);
          clockOut = atLocalTime(day, 9, 5);
        } else if (status === 'LATE') {
          clockIn = atLocalTime(day, 9, 38 + (index === 7 ? 8 : 0));
          clockOut = null;
        } else {
          clockIn = atLocalTime(day, 8, 50 + ((index * 2) % 8));
          clockOut = index === 0 || index === 8 ? atLocalTime(day, 13, 5) : null;
        }
      } else if (leaveDaysByEmployee.get(staff.key)?.has(key)) {
        status = 'ON_LEAVE';
        clockIn = atLocalTime(day, 8, 50);
        clockOut = atLocalTime(day, 17, 0);
      } else {
        const roll = (index * 5 + dayOffset) % 23;
        if (roll === 0) {
          status = 'ABSENT';
          clockIn = atLocalTime(day, 9, 0);
          clockOut = atLocalTime(day, 9, 5);
        } else if (roll <= 2) {
          status = 'LATE';
          clockIn = atLocalTime(day, 9, 35 + ((index * 2 + dayOffset) % 15));
          clockOut = atLocalTime(day, 17, 10 + ((index + dayOffset) % 10));
        } else {
          status = 'PRESENT';
          clockIn = atLocalTime(day, 8, 47 + ((index * 3 + dayOffset) % 10));
          clockOut = atLocalTime(day, 17, 4 + ((index * 2 + dayOffset) % 16));
        }
      }

      attendance.push({
        id: `${DEMO_PREFIX}att-${staff.key}-${key}`,
        employeeId,
        date,
        clockIn,
        clockOut,
        status,
      });
    }
  }

  await prisma.attendance.deleteMany({
    where: { id: { startsWith: `${DEMO_PREFIX}att-` } },
  });
  await prisma.attendance.createMany({ data: attendance });

  return {
    staff: STAFF.length,
    leaves: LEAVE_PLANS.length,
    attendance: attendance.length,
  };
}

async function main() {
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });

  try {
    const summary = await seedStaffDemo(prisma);
    console.log(
      `Demo staff seeded: ${summary.staff} staff accounts, ${summary.attendance} attendance records, ${summary.leaves} leave records (password ${DEMO_PASSWORD}).`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
