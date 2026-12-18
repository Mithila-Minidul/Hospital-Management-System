export type AuthenticatedUser = {
  id: string;
  email: string;
  role: string;
  status: string;
  permissions: string[];
  firstName: string | null;
  lastName: string | null;
  gender: string | null;
  avatarUrl: string | null;
};