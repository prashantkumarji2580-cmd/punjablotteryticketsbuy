export interface WebsiteSettings {
  helplineNumber: string;
  paymentQrImageUrl: string;
  updatedAt: string;
}

export interface AdminUser {
  username: string;
  email: string;
}

export interface AdminSession {
  token: string;
  admin: AdminUser;
}

export const DEFAULT_WEBSITE_SETTINGS: WebsiteSettings = {
  helplineNumber: '0000-000-000',
  paymentQrImageUrl: '/payment-qr-placeholder.svg',
  updatedAt: '',
};

const API_BASE_URL = (
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || ''
)
  .trim()
  .replace(/\/+$/, '');

function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalized}`;
}

async function parseErrorMessage(
  response: Response,
  fallback: string,
): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    if (data && typeof data.error === 'string' && data.error.trim()) {
      return data.error;
    }
  } catch {
    // Ignore JSON parse failures
  }
  return fallback;
}

export async function fetchWebsiteSettings(): Promise<WebsiteSettings> {
  const response = await fetch(apiUrl('/api/settings'), { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, 'Failed to load website settings.'),
    );
  }
  return (await response.json()) as WebsiteSettings;
}

export async function fetchAdminStatus(): Promise<{
  needsInitialSetup: boolean;
}> {
  const response = await fetch(apiUrl('/api/admin/status'), {
    cache: 'no-store',
    credentials: 'include',
  });
  if (!response.ok) {
    return { needsInitialSetup: false };
  }
  return (await response.json()) as { needsInitialSetup: boolean };
}

export async function setupInitialAdmin(payload: {
  username: string;
  email: string;
  password: string;
}): Promise<AdminSession> {
  const response = await fetch(apiUrl('/api/admin/setup'), {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(
        response,
        'Unable to initialize administrator account.',
      ),
    );
  }
  return (await response.json()) as AdminSession;
}

export async function loginAdmin(payload: {
  identifier: string;
  password: string;
}): Promise<AdminSession> {
  const response = await fetch(apiUrl('/api/admin/login'), {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, 'Invalid administrator credentials.'),
    );
  }
  return (await response.json()) as AdminSession;
}

export async function verifyAdminSession(
  token?: string,
): Promise<AdminSession | null> {
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const response = await fetch(apiUrl('/api/admin/session'), {
      headers,
      credentials: 'include',
      cache: 'no-store',
    });
    if (!response.ok) {
      return null;
    }
    const data = (await response.json()) as {
      token?: string;
      admin?: AdminUser;
    };
    if (!data.admin) {
      return null;
    }
    return {
      token: data.token || token || '',
      admin: data.admin,
    };
  } catch {
    return null;
  }
}

export async function logoutAdmin(token?: string): Promise<void> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  try {
    await fetch(apiUrl('/api/admin/logout'), {
      method: 'POST',
      credentials: 'include',
      headers,
    });
  } catch {
    // Clear client session even if network fails
  }
}

export async function saveHelplineNumber(
  token: string,
  helplineNumber: string,
): Promise<WebsiteSettings> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(apiUrl('/api/admin/settings/helpline'), {
    method: 'PUT',
    credentials: 'include',
    headers,
    body: JSON.stringify({ helplineNumber }),
  });
  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, 'Failed to update helpline number.'),
    );
  }
  return (await response.json()) as WebsiteSettings;
}

export async function uploadPaymentQrCode(
  token: string,
  file: File,
): Promise<WebsiteSettings> {
  const formData = new FormData();
  formData.append('qrImage', file);

  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(apiUrl('/api/admin/settings/payment-qr'), {
    method: 'POST',
    credentials: 'include',
    headers,
    body: formData,
  });
  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(
        response,
        'Failed to upload and save payment QR code.',
      ),
    );
  }
  return (await response.json()) as WebsiteSettings;
}
