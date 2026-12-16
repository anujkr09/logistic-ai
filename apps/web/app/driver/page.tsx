'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiGet } from '@/lib/api';

type Job = { id: string; trackingNumber: string; status: string; recipient?: { contactName: string; addressLine: string; city: string; country: string; phone: string }; parcel: { weightKg: number; packageCount: number } };

export default function DriverHomePage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [message, setMessage] = useState('Loading assigned deliveries...');
  useEffect(() => {
    void (async () => {
      try {
        const account = await apiGet<{ user: { role: string } }>('/api/auth/me');
        if (account.user.role !== 'driver') { window.location.assign('/dashboard'); return; }
        const result = await apiGet<{ shipments: Job[] }>('/api/shipments');
        setJobs(result.shipments); setMessage('');
      } catch { window.location.assign('/login'); }
    })();
  }, []);

  return <main className="min-h-screen bg-[#fbf8ff] px-4 py-5 sm:px-8 sm:py-8"><header className="mx-auto flex max-w-3xl items-center justify-between"><Link href="/dashboard" className="font-bold tracking-[.18em] text-[#17324d]">ZYRAVIQ</Link><span className="rounded-full bg-[#e5faf7] px-3 py-1.5 text-sm font-medium text-[#17324d]">Driver workspace</span></header><section className="mx-auto mt-8 max-w-3xl"><h1 className="text-3xl font-semibold">Assigned deliveries</h1><p className="mt-2 text-[#64748b]">Open a delivery to update its status or record proof of delivery.</p>
    {message && <p role="status" className="mt-5 rounded-xl bg-white p-4 text-sm">{message}</p>}
    <div className="mt-6 space-y-4">{jobs.map((job) => <Link key={job.id} href={`/shipments/${job.id}`} className="block rounded-2xl border border-[#e2d8f1] bg-white p-5 shadow-sm transition hover:border-[#9ab9a5]"><div className="flex items-start justify-between gap-3"><div><p className="font-semibold text-[#4d148c]">{job.trackingNumber}</p><p className="mt-1 text-sm text-[#64748b]">{job.status}</p></div><span className="text-sm text-[#64748b]">{job.parcel.weightKg} kg</span></div>{job.recipient && <><p className="mt-4 font-medium">{job.recipient.contactName}</p><p className="mt-1 text-sm leading-6 text-[#64748b]">{job.recipient.addressLine}<br />{job.recipient.city}, {job.recipient.country}</p><p className="mt-2 text-sm text-[#4d148c]">{job.recipient.phone}</p></>}<p className="mt-4 text-sm font-semibold text-[#4d148c]">Open delivery</p></Link>)}{!message && jobs.length === 0 && <p className="rounded-xl bg-white p-6 text-sm text-[#64748b]">There are no deliveries assigned to you.</p>}</div>
  </section></main>;
}
