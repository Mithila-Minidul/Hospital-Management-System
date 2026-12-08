export function hasAnyPermission(
  granted: string[] | undefined,
  required: string[],
): boolean {
  if (required.length === 0) return true;

  const available = new Set(granted ?? []);
  return required.some((permission) => available.has(permission));
}
