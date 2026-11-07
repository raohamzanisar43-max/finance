/**
 * Finance Portal — API Service Layer
 * Single Django backend on port 8000, with JWT auth + automatic token refresh.
 */
const getApiBase = () => {
  if (import.meta.env.VITE_API_BASE) {
    let raw = import.meta.env.VITE_API_BASE.trim();
    if (!raw.startsWith('http://') && !raw.startsWith('https://') && !raw.startsWith('/')) {
      raw = `https://${raw}`;
    }
    raw = raw.replace(/\/+$/, '');
    if (!raw.endsWith('/api')) {
      raw = `${raw}/api`;
    }
    return raw;
  }
  return '/api';
};

const API_BASE = getApiBase();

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

// ─── Error Formatting ──────────────────────────────────────────────────────
// Turns DRF's { errors: { field: ['msg'] } } payloads into one readable line.
const formatErrors = (errors) => {
  if (!errors) return null;
  if (typeof errors === 'string') return errors;
  if (Array.isArray(errors)) return errors.map(formatErrors).filter(Boolean).join(' ');
  if (errors.detail) return formatErrors(errors.detail);
  return Object.entries(errors)
    .map(([field, msg]) => {
      const text = formatErrors(msg);
      if (field === 'non_field_errors') return text;
      return `${field.replace(/_/g, ' ')}: ${text}`;
    })
    .filter(Boolean)
    .join(' · ');
};

const forceLogout = () => {
  clearTokens();
  window.location.href = '/';
};

// ─── Core Fetch Wrapper ────────────────────────────────────────────────────
async function apiFetch(endpoint, options = {}) {
  const url   = `${API_BASE}/${endpoint}`.replace(/([^:])\/\//g, '$1/');
  const token = getAccessToken();

  // Multipart uploads must let the browser set the boundary-bearing Content-Type.
  const isForm = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers = {
    ...(isForm ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  let response = await fetch(url, { ...options, headers });

  // Auto-refresh JWT if 401 (never for the login call itself: a 401 there just
  // means the credentials were wrong and must be reported to the form).
  const isAuthAttempt = endpoint.startsWith('auth/login');
  if (response.status === 401 && !isAuthAttempt) {
    const refreshToken = getRefreshToken();
    if (refreshToken) {
      try {
        const refreshResponse = await fetch(`${API_BASE}/auth/token/refresh/`, {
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
          forceLogout();
          throw new Error('Your session has expired. Please sign in again.');
        }
      } catch (err) {
        if (err.message.startsWith('Your session')) throw err;
        forceLogout();
        throw new Error('Your session has expired. Please sign in again.');
      }
    } else {
      forceLogout();
      throw new Error('Your session has expired. Please sign in again.');
    }
  }

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    const message = formatErrors(errData?.errors) || formatErrors(errData?.detail) || `Request failed (HTTP ${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    error.data = errData;   // lets callers read structured details (e.g. import row errors)
    throw error;
  }

  // 204 No Content
  if (response.status === 204) return null;
  if (options.blob) return response.blob();
  return response.json();
}

// ─── Auth API ──────────────────────────────────────────────────────────────
export const authAPI = {
  login: (email, password) =>
    apiFetch('auth/login/', {
      method: 'POST',
      body:   JSON.stringify({ email, password }),
    }),

  logout: (refresh) =>
    apiFetch('auth/logout/', {
      method: 'POST',
      body:   JSON.stringify({ refresh }),
    }),

  me: () => apiFetch('auth/me/'),

  updateMe: (data) =>
    apiFetch('auth/me/', {
      method: 'PATCH',
      body:   JSON.stringify(data),
    }),

  changePassword: (oldPassword, newPassword) =>
    apiFetch('auth/change-password/', {
      method: 'POST',
      body:   JSON.stringify({ old_password: oldPassword, new_password: newPassword }),
    }),

  getUsers: () => apiFetch('auth/users/'),

  createUser: (data) =>
    apiFetch('auth/users/', {
      method: 'POST',
      body:   JSON.stringify(data),
    }),

  updateUser: (id, data) =>
    apiFetch(`auth/users/${id}/`, {
      method: 'PATCH',
      body:   JSON.stringify(data),
    }),

  deleteUser: (id) =>
    apiFetch(`auth/users/${id}/`, { method: 'DELETE' }),
};

// ─── Expenses API ──────────────────────────────────────────────────────────
export const expensesAPI = {
  list:    (params = '') => apiFetch(`expenses/?${params}`),
  get:     (id)          => apiFetch(`expenses/${id}/`),
  create:  (data)        => apiFetch('expenses/', { method: 'POST', body: JSON.stringify(data) }),
  update:  (id, data)    => apiFetch(`expenses/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
  remove:  (id)          => apiFetch(`expenses/${id}/`, { method: 'DELETE' }),
  approve: (id)          => apiFetch(`expenses/${id}/approve/`, { method: 'POST', body: JSON.stringify({}) }),
  reject:  (id)          => apiFetch(`expenses/${id}/reject/`,  { method: 'POST', body: JSON.stringify({}) }),
  summary: ()            => apiFetch('expenses/summary/'),

  reimbursements: {
    list:     (params = '') => apiFetch(`expenses/reimbursements/?${params}`),
    create:   (data)        => apiFetch('expenses/reimbursements/', { method: 'POST', body: JSON.stringify(data) }),
    approve:  (id)          => apiFetch(`expenses/reimbursements/${id}/approve/`, { method: 'POST', body: JSON.stringify({}) }),
    reject:   (id)          => apiFetch(`expenses/reimbursements/${id}/reject/`,  { method: 'POST', body: JSON.stringify({}) }),
    markPaid: (id, paidDate)=> apiFetch(`expenses/reimbursements/${id}/mark_paid/`, { method: 'POST', body: JSON.stringify({ paid_date: paidDate }) }),
  },
};

// ─── Procurement API ───────────────────────────────────────────────────────
export const procurementAPI = {
  list:             (params = '') => apiFetch(`procurement/?${params}`),
  create:           (data)        => apiFetch('procurement/', { method: 'POST', body: JSON.stringify(data) }),
  approve:          (id)          => apiFetch(`procurement/${id}/approve/`, { method: 'POST', body: JSON.stringify({}) }),
  reject:           (id)          => apiFetch(`procurement/${id}/reject/`,  { method: 'POST', body: JSON.stringify({}) }),
  updateFulfillment:(id, status)  => apiFetch(`procurement/${id}/update_fulfillment/`, { method: 'POST', body: JSON.stringify({ fulfillment_status: status }) }),

  vendorInvoices: {
    list:     (params = '') => apiFetch(`procurement/vendor-invoices/?${params}`),
    create:   (data)        => apiFetch('procurement/vendor-invoices/', { method: 'POST', body: JSON.stringify(data) }),
    markPaid: (id)          => apiFetch(`procurement/vendor-invoices/${id}/mark_paid/`, { method: 'POST', body: JSON.stringify({}) }),
  },
};

// ─── Payroll API ───────────────────────────────────────────────────────────
export const payrollAPI = {
  list:    (params = '') => apiFetch(`payroll/?${params}`),
  create:  (data)        => apiFetch('payroll/', { method: 'POST', body: JSON.stringify(data) }),
  update:  (id, data)    => apiFetch(`payroll/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
  remove:  (id)          => apiFetch(`payroll/${id}/`, { method: 'DELETE' }),
  summary: ()            => apiFetch('payroll/summary/'),
  markPaid: (payload)    => apiFetch('payroll/mark_paid/', { method: 'POST', body: JSON.stringify(payload) }),
};

// ─── Projects API ──────────────────────────────────────────────────────────
export const projectsAPI = {
  list:         (params = '') => apiFetch(`projects/?${params}`),
  create:       (data)        => apiFetch('projects/', { method: 'POST', body: JSON.stringify(data) }),
  updateStatus: (id, status)  => apiFetch(`projects/${id}/update_status/`, { method: 'POST', body: JSON.stringify({ status }) }),
  revenue:      ()            => apiFetch('projects/revenue-summary/'),

  clientInvoices: {
    list:   (params = '') => apiFetch(`projects/client-invoices/?${params}`),
    create: (data)        => apiFetch('projects/client-invoices/', { method: 'POST', body: JSON.stringify(data) }),
  },
};

// ─── Budgeting API ─────────────────────────────────────────────────────────
export const budgetingAPI = {
  list:         (params = '') => apiFetch(`budgeting/?${params}`),
  create:       (data)        => apiFetch('budgeting/', { method: 'POST', body: JSON.stringify(data) }),
  updateAmount: (id, amount)  => apiFetch(`budgeting/${id}/update_amount/`, { method: 'PATCH', body: JSON.stringify({ amount }) }),
};

// ─── Audit API ─────────────────────────────────────────────────────────────
export const auditAPI = {
  list:   (params = '') => apiFetch(`audit-logs/?${params}`),
};

// ─── Bulk Import API (CSV / Excel) ─────────────────────────────────────────
export const importAPI = {
  upload: (dataset, file, options = {}) => {
    const body = new FormData();
    body.append('file', file);
    Object.entries(options).forEach(([key, value]) => body.append(key, String(value)));
    return apiFetch(`import/${dataset}/`, { method: 'POST', body });
  },
  template: (dataset) => apiFetch(`import/${dataset}/template/`, { blob: true }),
  analyze: (dataset, file) => {
    const body = new FormData();
    body.append('file', file);
    return apiFetch(`import/${dataset}/analyze/`, { method: 'POST', body });
  },
};

// ─── Payment proofs & documents ────────────────────────────────────────────
export const attachmentsAPI = {
  list:   (recordType, recordId) => apiFetch(`attachments/?record_type=${recordType}&record_id=${recordId}`),
  counts: (recordType)           => apiFetch(`attachments/counts/?record_type=${recordType}`),
  file:   (id)                   => apiFetch(`attachments/${id}/file/`, { blob: true }),
  remove: (id)                   => apiFetch(`attachments/${id}/`, { method: 'DELETE' }),
  upload: ({ recordType, recordId, kind, reference, description, file }) => {
    const body = new FormData();
    body.append('record_type', recordType);
    body.append('record_id', recordId);
    body.append('kind', kind);
    if (reference) body.append('reference', reference);
    if (description) body.append('description', description);
    body.append('file', file);
    return apiFetch('attachments/', { method: 'POST', body });
  },
};

// ─── Custom sheet columns (Admin-defined) ──────────────────────────────────
export const customFieldsAPI = {
  list:   (dataset = '', all = false) =>
    apiFetch(`custom-fields/?${[dataset && `dataset=${dataset}`, all && 'all=1'].filter(Boolean).join('&')}`),
  create: (data)     => apiFetch('custom-fields/', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, data) => apiFetch(`custom-fields/${id}/`, { method: 'PATCH', body: JSON.stringify(data) }),
  remove: (id)       => apiFetch(`custom-fields/${id}/`, { method: 'DELETE' }),
};

// ─── Excel export ──────────────────────────────────────────────────────────
export const exportAPI = {
  download: (dataset, period = '') =>
    apiFetch(`export/${dataset}/${period ? `?period=${encodeURIComponent(period)}` : ''}`, { blob: true }),
};

// ─── Assistant API ─────────────────────────────────────────────────────────
export const assistantAPI = {
  chat:    (message) => apiFetch('assistant/chat/', { method: 'POST', body: JSON.stringify({ message }) }),
  history: ()        => apiFetch('assistant/history/'),
  clear:   ()        => apiFetch('assistant/history/', { method: 'DELETE' }),
};

// ─── Export token helpers ──────────────────────────────────────────────────
export { getAccessToken, getRefreshToken, setTokens, clearTokens };
