export const STAFF_EMPLOYEE_ROLES = [
  'NURSE',
  'RECEPTIONIST',
  'LAB',
  'PHARMACIST',
  'ACCOUNTANT',
] as const;

export type StaffEmployeeRole = (typeof STAFF_EMPLOYEE_ROLES)[number];

export const EMPLOYEE_STATUSES = ['PENDING', 'ACTIVE', 'SUSPENDED'] as const;

export const EMPLOYEE_SORT_FIELDS = ['name', 'role', 'department'] as const;

export type EmployeeSortField = (typeof EMPLOYEE_SORT_FIELDS)[number];

export const ATTENDANCE_STATUSES = [
  'PRESENT',
  'LATE',
  'ABSENT',
  'ON_LEAVE',
] as const;

export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const ATTENDANCE_STATUS_LABELS: Record<string, string> = {
  PRESENT: 'Present',
  LATE: 'Late',
  ABSENT: 'Absent',
  ON_LEAVE: 'On leave',
};

export const LEAVE_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;

export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

export const LEAVE_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
};
