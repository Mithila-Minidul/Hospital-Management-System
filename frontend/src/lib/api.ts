import { clearToken, getToken, saveToken } from "./auth";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000/api";

export type AuthUser = {
  id: string;
  email: string;
  role: string;
  status: string;
  permissions?: string[];
};

export type LoginResult = {
  accessToken: string;
  user: AuthUser;
};

export type RegisterResult = {
  id: string;
  email: string;
  status: string;
  message: string;
};

export type DashboardChartPoint = {
  date: string;
  label: string;
  value: number;
};

export type DashboardRevenuePoint = {
  date: string;
  label: string;
  collected: number;
  billed: number;
};

export type DashboardData = {
  generatedAt: string;
  patients: {
    total: number;
    thisMonth: number;
    registrations: DashboardChartPoint[];
    recent: {
      id: string;
      name: string;
      phone: string;
      gender: string;
      registeredAt: string;
    }[];
  } | null;
  appointments: {
    today: number;
    completedToday: number;
    upcomingToday: number;
    visits: DashboardChartPoint[];
    breakdown: {
      status: string;
      label: string;
      count: number;
    }[];
    schedule: {
      id: string;
      time: string;
      patientName: string;
      doctorName: string;
      department: string;
      status: string;
      statusLabel: string;
      reason: string | null;
    }[];
  } | null;
  revenue: {
    today: number;
    month: number;
    outstanding: number;
    trend: DashboardRevenuePoint[];
  } | null;
  laboratory: {
    pending: number;
    inProgress: number;
    completedToday: number;
    queue: {
      id: string;
      testName: string;
      patientName: string;
      status: string;
      statusLabel: string;
      requestedAt: string;
    }[];
  } | null;
  pharmacy: {
    alertCount: number;
    lowStock: number;
    expiringSoon: number;
    items: {
      id: string;
      name: string;
      stock: number;
      expiryDate: string;
      severity: "expired" | "out-of-stock" | "critical" | "expiring" | "low";
      severityLabel: string;
    }[];
  } | null;
};

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function errorMessage(data: unknown): string {
  if (data && typeof data === "object" && "message" in data) {
    const message = (data as { message?: unknown }).message;
    if (typeof message === "string") return message;
    if (Array.isArray(message)) return message.join(", ");
  }
  return "Something went wrong. Please try again.";
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    cache: "no-store",
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
  });

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(response.status, errorMessage(data));
  }

  return data as T;
}

let refreshPromise: Promise<LoginResult> | null = null;

function refreshSession(): Promise<LoginResult> {
  if (!refreshPromise) {
    refreshPromise = apiFetch<LoginResult>("/auth/refresh", {
      method: "POST",
    })
      .then((result) => {
        saveToken(result.accessToken);
        return result;
      })
      .catch((error) => {
        clearToken();
        throw error;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

async function authorizedFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  let token = getToken();

  if (!token) {
    const session = await refreshSession();
    token = session.accessToken;
  }

  try {
    return await apiFetch<T>(path, {
      ...options,
      headers: {
        ...(options.headers ?? {}),
        Authorization: `Bearer ${token}`,
      },
    });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) {
      throw error;
    }

    const session = await refreshSession();

    return apiFetch<T>(path, {
      ...options,
      headers: {
        ...(options.headers ?? {}),
        Authorization: `Bearer ${session.accessToken}`,
      },
    });
  }
}

export function registerRequest(email: string, password: string) {
  return apiFetch<RegisterResult>("/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function loginRequest(email: string, password: string) {
  return apiFetch<LoginResult>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function meRequest() {
  return authorizedFetch<AuthUser>("/auth/me");
}

export function dashboardRequest() {
  return authorizedFetch<DashboardData>("/dashboard");
}

export function logoutRequest() {
  return apiFetch<{ success: boolean }>("/auth/logout", {
    method: "POST",
  });
}

export function changePasswordRequest(
  currentPassword: string,
  newPassword: string,
) {
  return authorizedFetch<{ message: string }>("/auth/change-password", {
    method: "POST",
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}
