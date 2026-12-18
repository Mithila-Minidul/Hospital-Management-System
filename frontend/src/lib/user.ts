const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Administrator",
  DOCTOR: "Doctor",
  NURSE: "Nurse",
  RECEPTIONIST: "Receptionist",
  LAB: "Laboratory",
  PHARMACIST: "Pharmacist",
  ACCOUNTANT: "Accountant",
  UNASSIGNED: "Unassigned",
};

export function getRoleLabel(role: string): string {
  return (
    ROLE_LABELS[role] ??
    role
      .toLowerCase()
      .replaceAll("_", " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase())
  );
}

export function getInitials(email: string): string {
  const local = email.split("@")[0] ?? "";
  const parts = local.split(/[._-]+/).filter(Boolean);

  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }

  return local.slice(0, 2).toUpperCase();
}

export function getInitialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);

  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }

  return parts[0]?.slice(0, 2).toUpperCase() ?? "—";
}

export function getGreeting(date: Date): string {
  return `${timeOfDayGreeting(date)}.`;
}

function timeOfDayGreeting(date: Date): string {
  const hour = date.getHours();

  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function formatPersonName(email: string): string {
  const local = email.split("@")[0] ?? email;

  const formatted = local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

  return formatted || email;
}

export function getUserFullName(user: {
  firstName?: string | null;
  lastName?: string | null;
  email: string;
}): string {
  const name = [user.firstName, user.lastName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");

  return name || formatPersonName(user.email);
}

export function getHonorific(user: {
  role: string;
  gender?: string | null;
}): string {
  if (user.role === "DOCTOR") return "Dr.";
  if (user.gender === "FEMALE") return "Ms.";
  if (user.gender === "MALE") return "Mr.";
  return "";
}

export function getGreetingWithName(
  date: Date,
  user: {
    firstName?: string | null;
    lastName?: string | null;
    role: string;
    gender?: string | null;
    email: string;
  },
): string {
  const salutation = [getHonorific(user), getUserFullName(user)]
    .filter(Boolean)
    .join(" ");

  return salutation
    ? `${timeOfDayGreeting(date)}, ${salutation}.`
    : `${timeOfDayGreeting(date)}.`;
}

export function formatWorkspaceDate(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}
