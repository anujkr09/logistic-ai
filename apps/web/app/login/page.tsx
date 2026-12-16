'use client';

import { useState } from 'react';
import { apiPost } from '@/lib/api';

type LoginResult = { user: { role: string } };

function BrandMark() {
  return <span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 40 40" fill="none"><path d="M20 2.5 36 11v18L20 37.5 4 29V11L20 2.5Z" stroke="currentColor" strokeWidth="1.6"/><path d="m12 15 8-4 8 4-8 4-8-4Z" fill="currentColor"/><path d="M12 20.2 20 24l8-3.8M12 25.4 20 29l8-3.6" stroke="#58ded2" strokeWidth="1.5" strokeLinecap="round"/></svg></span>;
}

export default function LoginPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  async function submit(formData: FormData) {
    setBusy(true); setError('');
    try {
      const result = await apiPost<LoginResult>('/api/auth/login', {
        companyName: formData.get('companyName'), email: formData.get('email'), password: formData.get('password'),
      });
      window.location.assign(result.user.role === 'driver' ? '/driver' : '/dashboard');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Sign in failed.');
      setBusy(false);
    }
  }

  return <main className="login-shell">
    <section className="login-story" aria-label="ZYRAVIQ logistics platform">
      <div className="story-glow story-glow-one" /><div className="story-glow story-glow-two" />
      <a className="login-brand" href="/"><BrandMark /><span><strong>ZYRAVIQ</strong><small>LOGISTICS PLATFORM</small></span></a>
      <div className="story-copy"><p className="story-eyebrow"><span className="eyebrow-pulse" /> DELIVERY OPERATIONS, IN SYNC</p><h1>Every delivery has a story.<em> Make yours move.</em></h1><p className="story-description">One clear view for the people who book, move, and deliver every parcel.</p></div>
      <div className="route-card" aria-hidden="true">
        <div className="route-card-top"><span>THE DELIVERY FLOW</span><span className="route-live"><i /> WORKFLOW OVERVIEW</span></div>
        <svg className="route-map" viewBox="0 0 560 188" fill="none" preserveAspectRatio="none"><path className="route-line-base" d="M24 134C91 134 83 54 169 54s84 85 164 85 91-72 203-72"/><path className="route-line-glow" d="M24 134C91 134 83 54 169 54s84 85 164 85 91-72 203-72"/><circle cx="24" cy="134" r="6" className="route-node route-node-start"/><circle cx="169" cy="54" r="7" className="route-node route-node-mid"/><circle cx="333" cy="139" r="7" className="route-node route-node-mid"/><circle cx="536" cy="67" r="8" className="route-node route-node-end"/><g className="route-parcel" transform="translate(246 18)"><rect width="42" height="42" rx="13" fill="#fff" fillOpacity=".11" stroke="#fff" strokeOpacity=".18"/><path d="m21 10 10 5.5v11L21 32l-10-5.5v-11L21 10Z" stroke="#fff" strokeWidth="1.5"/><path d="m11 15.5 10 6 10-6M21 21.5V32" stroke="#67e4d7" strokeWidth="1.5"/></g></svg>
        <div className="route-card-foot"><span><b>01</b> BOOK</span><span><b>02</b> MOVE</span><span><b>03</b> DELIVER</span></div>
      </div>
      <div className="story-footer"><span>BUILT FOR YOUR TEAM</span><span className="footer-dot" /><span>SECURE WORKSPACE ACCESS</span></div>
    </section>

    <section className="login-content">
      <div className="login-mobile-brand"><a className="login-brand" href="/"><BrandMark /><span><strong>ZYRAVIQ</strong><small>LOGISTICS PLATFORM</small></span></a></div>
      <div className="login-card">
        <div className="login-card-heading"><div className="login-mini-icon"><svg viewBox="0 0 24 24" fill="none"><path d="M12 3 19 6v5.5c0 4.5-3 7.7-7 9.5-4-1.8-7-5-7-9.5V6l7-3Z" stroke="currentColor" strokeWidth="1.6"/><path d="m9 12 2 2 4-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg></div><span className="login-kicker">TEAM PORTAL</span></div>
        <h2>Welcome back<span>.</span></h2><p className="login-intro">Sign in to keep your deliveries moving.</p>
        <form action={submit} className="login-form">
          <label htmlFor="companyName">Company name</label><div className="login-input-wrap"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 20V7l8-4 8 4v13M2 20h20M8 9h1m6 0h1M8 13h1m6 0h1M10 20v-4h4v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg><input id="companyName" name="companyName" autoComplete="organization" placeholder="Your company" required /></div>
          <label htmlFor="email">Work email</label><div className="login-input-wrap"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3" stroke="currentColor" strokeWidth="1.6"/><path d="m4 7 8 6 8-6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg><input id="email" name="email" type="email" autoComplete="username" placeholder="you@company.com" required /></div>
          <div className="password-label"><label htmlFor="password">Password</label><span>Protected sign in</span></div><div className="login-input-wrap"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2.5" stroke="currentColor" strokeWidth="1.6"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg><input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password" required /><button className="password-toggle" type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? 'HIDE' : 'SHOW'}</button></div>
          {error && <p role="alert" className="login-error"><span>!</span>{error}</p>}
          <button disabled={busy} className="login-submit">{busy ? <><span className="button-spinner" /> Signing in</> : <>Sign in <span aria-hidden="true">↗</span></>}</button>
        </form>
        <div className="login-security"><span className="security-check"><svg viewBox="0 0 20 20" fill="none"><path d="m5 10 3.1 3L15 6.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg></span><span>Encrypted session <b>·</b> Team access by invitation</span></div>
        <a className="setup-link" href="/setup-admin">Set up the first administrator</a>
      </div>
      <footer className="login-bottom"><span>© ZYRAVIQ</span><span className="login-bottom-dot" /><span>MOVE WITH CLARITY</span></footer>
    </section>
  </main>;
}
