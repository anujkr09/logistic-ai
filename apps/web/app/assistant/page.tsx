'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/lib/api';
type User = { name: string; role: string };
type Message = { role: 'user' | 'assistant'; content: string };

export default function AssistantPage() {
  const [user, setUser] = useState<User | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    apiGet<{ user: User }>('/api/auth/me').then(({ user: current }) => setUser(current)).catch(() => window.location.assign('/login'));
  }, []);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const current = question.trim();
    if (!current || busy) return;
    setQuestion(''); setError(''); setMessages((previous) => [...previous, { role: 'user', content: current }]); setBusy(true);
    try {
      const result = await apiPost<{ answer: string }>('/api/assistant/chat', { question: current });
      setMessages((previous) => [...previous, { role: 'assistant', content: result.answer }]);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'The assistant could not answer.'); }
    finally { setBusy(false); }
  }

  return <main className="min-h-screen p-5 sm:p-10"><header className="mx-auto flex max-w-5xl items-center justify-between"><Link href="/dashboard" className="font-bold tracking-[.18em] text-[#17324d]">ZYRAVIQ</Link><nav className="flex gap-4 text-sm font-medium text-[#4d148c]"><Link href="/shipments">Shipments</Link><Link href="/dashboard">Dashboard</Link></nav></header>
    <section className="mx-auto mt-12 max-w-3xl"><p className="text-sm font-semibold uppercase tracking-[.14em] text-[#0e8f87]">Operations support</p><h1 className="mt-2 text-3xl font-semibold">Logistics assistant</h1><p className="mt-3 text-[#64748b]">{user ? `Hello ${user.name}. ` : ''}Ask a question about shipment records available to your role.</p>
      <p className="mt-4 rounded-xl border border-[#e2d8f1] bg-white p-4 text-sm leading-6 text-[#64748b]">The assistant sends your question and limited role-scoped shipment facts to OpenAI. It does not send conversation history, contact details, addresses, notes, invoices, or proof documents.</p>
      {error && <p role="alert" className="mt-4 rounded-xl border border-[#ead5b7] bg-[#fffaf1] p-4 text-sm text-[#694b22]">{error}</p>}
      <section aria-label="Conversation" aria-live="polite" className="mt-5 min-h-64 space-y-4 rounded-2xl border border-[#e2d8f1] bg-white p-5 sm:p-7">{messages.length === 0 && <p className="text-sm text-[#64748b]">Your conversation is held only in this browser tab. Each request is handled independently.</p>}{messages.map((message, index) => <article key={`${index}-${message.role}`} className={`max-w-[90%] rounded-xl p-4 text-sm leading-6 ${message.role === 'user' ? 'ml-auto bg-[#eaf2ec]' : 'bg-[#fbf8ff]'}`}><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-[#0e8f87]">{message.role === 'user' ? 'You' : 'Assistant'}</p><p className="whitespace-pre-wrap">{message.content}</p></article>)}{busy && <p role="status" className="text-sm text-[#64748b]">Checking the available records...</p>}</section>
      <form onSubmit={send} className="mt-4 flex gap-3"><label htmlFor="question" className="sr-only">Your question</label><input id="question" value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={2000} placeholder="Ask about your shipments..." className="min-w-0 flex-1 rounded-xl border border-[#d6cdec] bg-white px-4 py-3"/><button disabled={busy || !question.trim()} className="rounded-xl bg-[#4d148c] px-5 py-3 font-semibold text-white disabled:opacity-50">Send</button></form>
    </section></main>;
}
