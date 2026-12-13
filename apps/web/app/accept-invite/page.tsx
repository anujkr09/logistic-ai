'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { apiPost } from '@/lib/api';

function InviteForm() {
  const search = useSearchParams();
  const token = search.get('token') ?? '';
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(formData: FormData) {
    setBusy(true); setMessage('');
    try { await apiPost('/api/auth/invites/accept', { token, password: formData.get('password') }); window.location.assign('/dashboard'); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : 'The invitation could not be accepted.'); setBusy(false); }
  }
  return <main className="flex min-h-screen items-center justify-center p-6"><section className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm">
    <a href="/" className="text-lg font-bold tracking-[.18em] text-[#173d31]">ZYRAVIQ</a><h1 className="mt-8 text-2xl font-semibold">Join your team</h1><p className="mt-2 text-[#627069]">Create a password to accept your invitation. Use at least 12 characters.</p>
    <form action={submit} className="mt-6 space-y-4"><label className="block text-sm font-medium">New password<input name="password" type="password" minLength={12} autoComplete="new-password" required className="mt-2 block w-full rounded-xl border border-[#d4ddd7] px-4 py-3" /></label>
      {message && <p role="alert" className="text-sm text-red-800">{message}</p>}<button disabled={!token || busy} className="w-full rounded-xl bg-[#216747] px-4 py-3 font-semibold text-white disabled:opacity-50">{busy ? 'Accepting invitation…' : 'Accept invitation'}</button></form>
  </section></main>;
}

export default function AcceptInvitePage() { return <Suspense><InviteForm /></Suspense>; }
