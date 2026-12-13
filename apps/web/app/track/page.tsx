'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiPublicGet } from '@/lib/api';

type Tracking = { trackingNumber: string; status: string; bookedAt: string; events: Array<{ status: string; occurredAt: string; city: string; country: string }> };
export default function PublicTrackingPage() {
  const [tracking, setTracking] = useState<Tracking | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [trackingNumber, setTrackingNumber] = useState('');
  useEffect(() => { setTrackingNumber(new URL(window.location.href).searchParams.get('trackingNumber') || ''); }, []);
  async function search(form: FormData) {
    setBusy(true); setMessage(''); setTracking(null);
    try { const code = String(form.get('trackingNumber') || '').trim(); const result = await apiPublicGet<{ tracking: Tracking }>(`/api/tracking/${encodeURIComponent(code)}`); setTracking(result.tracking); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Tracking number not found.'); }
    finally { setBusy(false); }
  }
  return <main className="min-h-screen p-6 sm:p-10"><header className="mx-auto max-w-4xl"><Link href="/" className="font-bold tracking-[.18em] text-[#173d31]">ZYRAVIQ</Link></header><section className="mx-auto mt-16 max-w-2xl"><p className="text-sm font-semibold uppercase tracking-[.14em] text-[#537364]">Parcel tracking</p><h1 className="mt-3 text-4xl font-semibold">Track a shipment</h1><p className="mt-3 text-[#627069]">Enter the tracking number provided by the sender.</p><form action={search} className="mt-7 flex flex-col gap-3 sm:flex-row"><label className="sr-only" htmlFor="trackingNumber">Tracking number</label><input id="trackingNumber" name="trackingNumber" value={trackingNumber} onChange={(event) => setTrackingNumber(event.target.value)} required autoComplete="off" placeholder="ZVQ-..." className="min-w-0 flex-1 rounded-xl border border-[#d4ddd7] bg-white px-4 py-3" /><button disabled={busy} className="rounded-xl bg-[#216747] px-6 py-3 font-semibold text-white disabled:opacity-50">{busy ? 'Searching...' : 'Track shipment'}</button></form>
    {message && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-4 text-sm text-red-800">{message}</p>}
    {tracking && <section aria-live="polite" className="mt-8 rounded-2xl border border-[#dce4de] bg-white p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm text-[#68756e]">Tracking number</p><p className="mt-1 font-semibold">{tracking.trackingNumber}</p></div><span className="rounded-full bg-[#e3eee7] px-3 py-1.5 text-sm font-semibold text-[#315744]">{tracking.status}</span></div><ol className="mt-7 space-y-5">{tracking.events.map((event, index) => <li key={`${event.occurredAt}-${index}`} className="border-l-2 border-[#bad2c2] pl-4"><p className="font-medium">{event.status}</p><p className="mt-1 text-sm text-[#68756e]">{new Date(event.occurredAt).toLocaleString('en')}{event.city ? ` · ${event.city}${event.country ? `, ${event.country}` : ''}` : ''}</p></li>)}</ol></section>}
    <p className="mt-8 text-xs leading-5 text-[#68756e]">Public tracking shows status and coarse event locations. Contact details and full addresses are available only to authorized users.</p>
  </section></main>;
}
