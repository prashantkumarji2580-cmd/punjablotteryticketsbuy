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
  const response = await fetch('/api/settings', { cache: 'no-store' });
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
  const response = await fetch('/api/admin/status', { cache: 'no-store' });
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
  const response = await fetch('/api/admin/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
  const response = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
  token: string,
): Promise<AdminUser | null> {
  const response = await fetch('/api/admin/session', {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!response.ok) {
    return null;
  }
  const data = (await response.json()) as { admin?: AdminUser };
  return data.admin ?? null;
}

export async function logoutAdmin(token: string): Promise<void> {
  try {
    await fetch('/api/admin/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Clear client session even if network fails
  }
}

export async function saveHelplineNumber(
  token: string,
  helplineNumber: string,
): Promise<WebsiteSettings> {
  const response = await fetch('/api/admin/settings/helpline', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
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

  const response = await fetch('/api/admin/settings/payment-qr', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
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
