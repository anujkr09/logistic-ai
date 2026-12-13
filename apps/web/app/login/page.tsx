'use client';

import { useState } from 'react';
import { apiPost } from '@/lib/api';

type LoginResult = { user: { role: string } };

export default function LoginPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(formData: FormData) {
    setBusy(true); setError('');
    try {
      const result = await apiPost<LoginResult>('/api/auth/login', {
        companyName: formData.get('companyName'), email: formData.get('email'), password: formData.get('password'),
      });
      window.location.assign(result.user.role === 'driver' ? '/driver' : '/dashboard');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Sign in failed.'); setBusy(false); }
  }

  return <main className="grid min-h-screen lg:grid-cols-[1.1fr_.9fr]">
    <section className="hidden flex-col justify-between bg-[#173d31] p-12 text-white lg:flex">
      <a className="text-2xl font-bold tracking-[.18em]" href="/">ZYRAVIQ</a>
      <div className="max-w-xl"><p className="mb-4 text-sm font-semibold uppercase tracking-[.2em] text-[#a8c7a8]">Delivery operations</p><h1 className="text-5xl font-semibold leading-tight">Every parcel, handled with care.</h1><p className="mt-5 max-w-md text-lg leading-8 text-[#d4e1d9]">A clear workspace for the people who move each delivery forward.</p></div>
      <p className="text-sm text-[#d4e1d9]">Secure access for your ZYRAVIQ team.</p>
    </section>
    <section className="flex items-center justify-center p-6 sm:p-12">
      <div className="w-full max-w-md">
        <a className="text-xl font-bold tracking-[.18em] text-[#173d31] lg:hidden" href="/">ZYRAVIQ</a>
        <p className="mb-2 mt-10 text-sm font-semibold uppercase tracking-[.16em] text-[#537364] lg:mt-0">Team portal</p>
        <h2 className="text-3xl font-semibold">Sign in to your workspace</h2>
        <p className="mt-2 text-[#627069]">Use the company name and account details provided by your administrator.</p>
        <form action={submit} className="mt-8 space-y-5">
          <label className="block text-sm font-medium">Company name<input name="companyName" autoComplete="organization" required className="mt-2 block w-full rounded-xl border border-[#d4ddd7] bg-white px-4 py-3 outline-none focus:border-[#287653] focus:ring-2 focus:ring-[#287653]/20" /></label>
          <label className="block text-sm font-medium">Work email<input name="email" type="email" autoComplete="username" required className="mt-2 block w-full rounded-xl border border-[#d4ddd7] bg-white px-4 py-3 outline-none focus:border-[#287653] focus:ring-2 focus:ring-[#287653]/20" /></label>
          <label className="block text-sm font-medium">Password<input name="password" type="password" autoComplete="current-password" required className="mt-2 block w-full rounded-xl border border-[#d4ddd7] bg-white px-4 py-3 outline-none focus:border-[#287653] focus:ring-2 focus:ring-[#287653]/20" /></label>
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          <button disabled={busy} className="w-full rounded-xl bg-[#216747] px-4 py-3.5 font-semibold text-white transition hover:bg-[#174c34] disabled:opacity-60">{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
        <p className="mt-6 text-sm text-[#68756e]">Team members need an invitation from an administrator.</p>
      </div>
    </section>
  </main>;
}
