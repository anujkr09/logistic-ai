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
