import type {
  AdminCollege, City, CollegeDetail, ImportResult, Role, SearchRequest, SearchResponse,
  ShortlistItem, ShortlistStatus, User, CollegeSummary, DirectoryStatus,
  Account, CodeSent, Preferences, VerificationRequest } from "./types";

const TOKEN_KEY = "campusmatch.token";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // storage unavailable (private mode): the session lasts until reload
  }
}

async function request<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let body = init.body;
  if (init.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(init.json);
  }
  let res: Response;
  try {
    res = await fetch(`/api${path}`, { ...init, headers, body });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check that the backend is running on port 8080.");
  }
  if (res.status === 401 && token) {
    setToken(null);
    window.dispatchEvent(new Event("campusmatch:signed-out"));
  }
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const problem = await res.json();
      if (problem.detail && problem.detail !== "Invalid request content.") message = problem.detail;
      else if (problem.title) message = `${problem.title}. Check the values you entered.`;
    } catch {
      // body was not JSON
    }
    throw new ApiError(res.status, message);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

interface AuthResponse {
  token: string;
  user: User;
}

export const api = {
  login: (email: string, password: string) =>
    request<AuthResponse>("/auth/login", { method: "POST", json: { email, password } }),
  register: (data: { fullName: string; email: string; password: string; companyName: string }) =>
    request<AuthResponse>("/auth/register", { method: "POST", json: data }),
  me: () => request<User>("/auth/me"),

  account: () => request<Account>("/account"),
  updateAccount: (changes: { fullName?: string; jobTitle?: string; phone?: string; companyName?: string; preferences?: Preferences }) =>
    request<Account>("/account", { method: "PATCH", json: changes }),
  sendCode: () => request<CodeSent>("/account/email/send", { method: "POST" }),
  verifyCode: (code: string) => request<Account>("/account/email/verify", { method: "POST", json: { code } }),
  requestCompany: (data: { companyWebsite: string; linkedinUrl?: string; jobTitle: string; note?: string }) =>
    request<Account>("/account/company", { method: "POST", json: data }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<void>("/account/password", { method: "POST", json: { currentPassword, newPassword } }),
  deleteAccount: (password: string) => request<void>("/account/delete", { method: "POST", json: { password } }),
  verifications: () => request<{ pending: VerificationRequest[]; recent: VerificationRequest[] }>("/admin/verifications"),
  decideVerification: (userId: number, approve: boolean, note?: string) =>
    request<VerificationRequest>(`/admin/verifications/${userId}`, { method: "POST", json: { approve, note } }),

  cities: () => request<City[]>("/meta/cities"),
  roles: () => request<Role[]>("/meta/roles"),
  explore: () => request<CollegeSummary[]>("/explore/colleges"),
  listed: () => request<[number, string, string, string, number, number, string | null, string | null][]>("/explore/listed"),
  directory: () => request<DirectoryStatus>("/meta/directory"),

  search: (req: SearchRequest) => request<SearchResponse>("/search", { method: "POST", json: req }),
  college: (id: number, roleCode?: string, openings?: number, offerLpa?: number) => {
    const q = new URLSearchParams();
    if (roleCode) q.set("roleCode", roleCode);
    if (openings) q.set("openings", String(openings));
    if (offerLpa) q.set("offerLpa", String(offerLpa));
    return request<CollegeDetail>(`/colleges/${id}?${q}`);
  },

  shortlist: () => request<ShortlistItem[]>("/shortlist"),
  addToShortlist: (collegeId: number, roleCode: string, openings: number, offerLpa: number) =>
    request<ShortlistItem>("/shortlist", { method: "POST", json: { collegeId, roleCode, openings, offerLpa } }),
  updateShortlist: (id: number, changes: { status?: ShortlistStatus; notes?: string; driveDate?: string }) =>
    request<ShortlistItem>(`/shortlist/${id}`, { method: "PATCH", json: changes }),
  removeFromShortlist: (id: number) => request<void>(`/shortlist/${id}`, { method: "DELETE" }),
  exportShortlist: async () => {
    const res = await fetch("/api/shortlist/export", { headers: { Authorization: `Bearer ${getToken()}` } });
    if (!res.ok) throw new ApiError(res.status, "Export failed");
    return res.blob();
  },

  adminColleges: () => request<AdminCollege[]>("/admin/colleges"),
  importCsv: (kind: "colleges" | "branch-stats", file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<ImportResult>(`/admin/import/${kind}`, { method: "POST", body: form });
  },
};
