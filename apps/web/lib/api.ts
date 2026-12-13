const apiOrigin = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export async function csrfToken() {
  const response = await fetch(`${apiOrigin}/api/auth/csrf`, { credentials: 'include', cache: 'no-store' });
  if (!response.ok) throw new Error('Could not start a secure session. Try again.');
  const body = await response.json() as { csrfToken: string };
  return body.csrfToken;
}

export async function apiPost<T>(path: string, payload: unknown): Promise<T> {
  const csrf = await csrfToken();
  const response = await fetch(`${apiOrigin}${path}`, {
    method: 'POST', credentials: 'include', cache: 'no-store',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify(payload),
  });
  const data = response.status === 204 ? undefined : await response.json().catch(() => undefined);
  if (!response.ok) throw new Error(data?.message ?? 'The request could not be completed.');
  return data as T;
}

export async function apiGet<T>(path: string): Promise<T> {
  const response = await fetch(`${apiOrigin}${path}`, { credentials: 'include', cache: 'no-store' });
  const data = await response.json().catch(() => undefined);
  if (!response.ok) throw new Error(data?.message ?? 'The request could not be completed.');
  return data as T;
}

export async function apiPublicGet<T>(path: string): Promise<T> {
  const response = await fetch(`${apiOrigin}${path}`, { credentials: 'omit', cache: 'no-store' });
  const data = await response.json().catch(() => undefined);
  if (!response.ok) throw new Error(data?.message ?? 'The request could not be completed.');
  return data as T;
}

export async function apiUpload<T>(path: string, file: File, recipientName: string): Promise<T> {
  const csrf = await csrfToken();
  const response = await fetch(`${apiOrigin}${path}`, {
    method: 'POST', credentials: 'include', cache: 'no-store',
    headers: { 'Content-Type': file.type, 'X-CSRF-Token': csrf, 'X-Recipient-Name': encodeURIComponent(recipientName) },
    body: file,
  });
  const data = await response.json().catch(() => undefined);
  if (!response.ok) throw new Error(data?.message ?? 'The proof image could not be uploaded.');
  return data as T;
}

export async function apiDownload(path: string): Promise<Blob> {
  const response = await fetch(`${apiOrigin}${path}`, { credentials: 'include', cache: 'no-store' });
  if (!response.ok) {
    const data = await response.json().catch(() => undefined);
    throw new Error(data?.message ?? 'The file could not be downloaded.');
  }
  return response.blob();
}
