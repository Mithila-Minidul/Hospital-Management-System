export function formatPersonName(email: string) {
  const local = email.split('@')[0] ?? email;

  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function formatDoctorName(
  firstName: string | null | undefined,
  lastName: string | null | undefined,
  email: string,
) {
  const name = [firstName, lastName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' ');

  return name || formatPersonName(email);
}
