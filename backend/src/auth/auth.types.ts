export type AuthenticatedUser = {
  id: string;
  email: string;
  role: string;
  status: string;
  permissions: string[];
};