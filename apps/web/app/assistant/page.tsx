'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiGet } from '@/lib/api';
type User = { name: string; role: string };

export default function AssistantPage() {
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    apiGet<{ user: User }>('/api/auth/me').then(({ user: current }) => setUser(current)).catch(() => window.location.assign('/login'));
  }, []);

  return <main className="min-h-screen p-5 sm:p-10"><header className="mx-auto flex max-w-5xl items-center justify-between"><Link href="/dashboard" className="font-bold tracking-[.18em] text-[#173d31]">ZYRAVIQ</Link><nav className="flex gap-4 text-sm font-medium text-[#216747]"><Link href="/shipments">Shipments</Link><Link href="/dashboard">Dashboard</Link></nav></header>
    <section className="mx-auto mt-12 max-w-3xl"><p className="text-sm font-semibold uppercase tracking-[.14em] text-[#537364]">Operations support</p><h1 className="mt-2 text-3xl font-semibold">Logistics assistant</h1><p className="mt-3 text-[#627069]">{user ? `Hello ${user.name}. ` : ''}The assistant is unavailable while its data handling configuration is reviewed.</p>
      <section aria-label="Assistant status" className="mt-7 rounded-2xl border border-[#dce4de] bg-white p-5 sm:p-7"><p className="font-semibold">Assistant not configured</p><p className="mt-2 text-sm leading-6 text-[#68756e]">No questions or company data are sent to an AI provider. The assistant will be enabled after the provider and the information it may receive are approved.</p></section>
    </section></main>;
}
