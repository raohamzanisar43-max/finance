/**
 * Finance Portal — API Service Layer
 * Axios instance with JWT auth interceptors + per-service base URLs
 */

const API_URLS = {
  auth:        'http://localhost:8000/api',
  expenses:    'http://localhost:8001/api',
  procurement: 'http://localhost:8002/api',
  payroll:     'http://localhost:8003/api',
  projects:    'http://localhost:8004/api',
  budgeting:   'http://localhost:8005/api',
  audit:       'http://localhost:8006/api',
};

// ─── Token Management ──────────────────────────────────────────────────────
const getAccessToken  = () => localStorage.getItem('fp_access_token');
const getRefreshToken = () => localStorage.getItem('fp_refresh_token');
const setTokens       = (access, refresh) => {
  localStorage.setItem('fp_access_token',  access);
  if (refresh) localStorage.setItem('fp_refresh_token', refresh);
};
const clearTokens = () => {
  localStorage.removeItem('fp_access_token');
  localStorage.removeItem('fp_refresh_token');
  localStorage.removeItem('fp_user');
};

// ─── Core Fetch Wrapper ────────────────────────────────────────────────────
async function apiFetch(service, endpoint, options = {}) {
  const baseUrl = API_URLS[service];
  if (!baseUrl) throw new Error(`Unknown service: ${service}`);

  const url     = `${baseUrl}/${endpoint}`.replace(/([^:])\/\//g, '$1/');
  const token   = getAccessToken();

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  let response = await fetch(url, { ...options, headers });

  // Auto-refresh JWT if 401
  if (response.status === 401) {
    const refreshToken = getRefreshToken();
    if (refreshToken) {
      try {
        const refreshResponse = await fetch(`${API_URLS.auth}/auth/token/refresh/`, {
          method:  'POST',
          headers: { 'Content-Type': 'application/json' },
          body:    JSON.stringify({ refresh: refreshToken }),
        });
        if (refreshResponse.ok) {
          const data = await refreshResponse.json();
          setTokens(data.access, data.refresh);
          // Retry original request with new token
          const retryHeaders = { ...headers, Authorization: `Bearer ${data.access}` };
          response = await fetch(url, { ...options, headers: retryHeaders });
        } else {
          clearTokens();
          window.location.href = '/';
          return;
        }
      } catch {
        clearTokens();
        window.location.href = '/';
        return;
      }
    } else {
      clearTokens();
      window.location.href = '/';
      return;
    }
  }

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    const message = errData?.errors?.detail || errData?.detail || `HTTP ${response.status}`;
    throw new Error(message);
  }

  // 204 No Content
  if (response.status === 204) return null;
  return response.json();
}

// ─── Auth API ──────────────────────────────────────────────────────────────
export const authAPI = {
  login: (email, password) =>
    apiFetch('auth', 'auth/login/', {
      method: 'POST',
      body:   JSON.stringify({ email, password }),
    }),

  logout: (refresh) =>
    apiFetch('auth', 'auth/logout/', {
      method: 'POST',
      body:   JSON.stringify({ refresh }),
    }),

  me: () => apiFetch('auth', 'auth/me/'),

  updateMe: (data) =>
    apiFetch('auth', 'auth/me/', {
      method: 'PATCH',
      body:   JSON.stringify(data),
    }),

  changePassword: (oldPassword, newPassword) =>
    apiFetch('auth', 'auth/change-password/', {
      method: 'POST',
      body:   JSON.stringify({ old_password: oldPassword, new_password: newPassword }),
    }),

  getUsers: () => apiFetch('auth', 'auth/users/'),

  createUser: (data) =>
    apiFetch('auth', 'auth/users/', {
      method: 'POST',
      body:   JSON.stringify(data),
    }),

  deleteUser: (id) =>
    apiFetch('auth', `auth/users/${id}/`, { method: 'DELETE' }),
};

// ─── Expenses API ──────────────────────────────────────────────────────────
export const expensesAPI = {
  list:    (params = '') => apiFetch('expenses', `expenses/?${params}`),
  get:     (id)          => apiFetch('expenses', `expenses/${id}/`),
  create:  (data)        => apiFetch('expenses', 'expenses/', { method: 'POST', body: JSON.stringify(data) }),
  approve: (id)          => apiFetch('expenses', `expenses/${id}/approve/`, { method: 'POST', body: JSON.stringify({}) }),
  reject:  (id)          => apiFetch('expenses', `expenses/${id}/reject/`,  { method: 'POST', body: JSON.stringify({}) }),
  summary: ()            => apiFetch('expenses', 'expenses/summary/'),

  reimbursements: {
    list:     (params = '') => apiFetch('expenses', `expenses/reimbursements/?${params}`),
    create:   (data)        => apiFetch('expenses', 'expenses/reimbursements/', { method: 'POST', body: JSON.stringify(data) }),
    approve:  (id)          => apiFetch('expenses', `expenses/reimbursements/${id}/approve/`, { method: 'POST', body: JSON.stringify({}) }),
    markPaid: (id, paidDate)=> apiFetch('expenses', `expenses/reimbursements/${id}/mark_paid/`, { method: 'POST', body: JSON.stringify({ paid_date: paidDate }) }),
  },
};

// ─── Procurement API ───────────────────────────────────────────────────────
export const procurementAPI = {
  list:             (params = '') => apiFetch('procurement', `procurement/?${params}`),
  create:           (data)        => apiFetch('procurement', 'procurement/', { method: 'POST', body: JSON.stringify(data) }),
  approve:          (id)          => apiFetch('procurement', `procurement/${id}/approve/`, { method: 'POST', body: JSON.stringify({}) }),
  updateFulfillment:(id, status)  => apiFetch('procurement', `procurement/${id}/update_fulfillment/`, { method: 'POST', body: JSON.stringify({ fulfillment_status: status }) }),

  vendorInvoices: {
    list:     (params = '') => apiFetch('procurement', `procurement/vendor-invoices/?${params}`),
    create:   (data)        => apiFetch('procurement', 'procurement/vendor-invoices/', { method: 'POST', body: JSON.stringify(data) }),
    markPaid: (id)          => apiFetch('procurement', `procurement/vendor-invoices/${id}/mark_paid/`, { method: 'POST', body: JSON.stringify({}) }),
  },
};

// ─── Payroll API ───────────────────────────────────────────────────────────
export const payrollAPI = {
  list:    (params = '') => apiFetch('payroll', `payroll/?${params}`),
  create:  (data)        => apiFetch('payroll', 'payroll/', { method: 'POST', body: JSON.stringify(data) }),
  summary: ()            => apiFetch('payroll', 'payroll/summary/'),
};

// ─── Projects API ──────────────────────────────────────────────────────────
export const projectsAPI = {
  list:         (params = '') => apiFetch('projects', `projects/?${params}`),
  create:       (data)        => apiFetch('projects', 'projects/', { method: 'POST', body: JSON.stringify(data) }),
  updateStatus: (id, status)  => apiFetch('projects', `projects/${id}/update_status/`, { method: 'POST', body: JSON.stringify({ status }) }),
  revenue:      ()            => apiFetch('projects', 'projects/revenue-summary/'),

  clientInvoices: {
    list:   (params = '') => apiFetch('projects', `projects/client-invoices/?${params}`),
    create: (data)        => apiFetch('projects', 'projects/client-invoices/', { method: 'POST', body: JSON.stringify(data) }),
  },
};

// ─── Budgeting API ─────────────────────────────────────────────────────────
export const budgetingAPI = {
  list:         (params = '') => apiFetch('budgeting', `budgeting/?${params}`),
  create:       (data)        => apiFetch('budgeting', 'budgeting/', { method: 'POST', body: JSON.stringify(data) }),
  updateAmount: (id, amount)  => apiFetch('budgeting', `budgeting/${id}/update_amount/`, { method: 'PATCH', body: JSON.stringify({ amount }) }),
};

// ─── Audit API ─────────────────────────────────────────────────────────────
export const auditAPI = {
  list:   (params = '') => apiFetch('audit', `audit-logs/?${params}`),
  create: (data)        => apiFetch('audit', 'audit-logs/create/', { method: 'POST', body: JSON.stringify(data) }),
};

// ─── Export token helpers ──────────────────────────────────────────────────
export { getAccessToken, getRefreshToken, setTokens, clearTokens };
