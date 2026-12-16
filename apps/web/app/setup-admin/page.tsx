'use client';

import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/lib/api';

type SetupState = 'checking' | 'available' | 'closed';

export default function InitialAdminSetupPage() {
  const [state, setState] = useState<SetupState>('checking');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    apiGet<{ available: boolean }>('/api/auth/setup-status')
      .then(({ available }) => setState(available ? 'available' : 'closed'))
      .catch(() => setState('closed'));
  }, []);

  async function submit(formData: FormData) {
    setBusy(true);
    setError('');
    try {
      await apiPost('/api/auth/setup-admin', {
        setupToken: formData.get('setupToken'),
        companyName: formData.get('companyName'),
        name: formData.get('name'),
        email: formData.get('email'),
        password: formData.get('password'),
      });
      setComplete(true);
      setState('closed');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Administrator setup failed.');
      setBusy(false);
    }
  }

  return <main className="setup-shell">
    <section className="setup-card">
      <a className="setup-brand" href="/" aria-label="ZYRAVIQ home"><span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 40 40" fill="none"><path d="M20 2.5 36 11v18L20 37.5 4 29V11L20 2.5Z" stroke="currentColor" strokeWidth="1.6"/><path d="m12 15 8-4 8 4-8 4-8-4Z" fill="currentColor"/><path d="M12 20.2 20 24l8-3.8M12 25.4 20 29l8-3.6" stroke="#58ded2" strokeWidth="1.5" strokeLinecap="round"/></svg></span><span><strong>ZYRAVIQ</strong><small>LOGISTICS PLATFORM</small></span></a>
      <div className="setup-heading"><span className="login-mini-icon" aria-hidden="true">✦</span><span className="login-kicker">INITIAL COMPANY SETUP</span></div>

      {complete ? <div className="setup-state"><h1>Administrator created<span>.</span></h1><p>Your one-time setup is complete. Remove the setup token from the API environment, then sign in.</p><a className="setup-submit" href="/login">Continue to sign in <span aria-hidden="true">↗</span></a></div>
        : state === 'checking' ? <div className="setup-state"><h1>Checking setup<span>.</span></h1><p>Confirming whether the initial administrator can be created.</p></div>
          : state === 'closed' ? <div className="setup-state"><h1>Setup is closed<span>.</span></h1><p>The first administrator is already configured, or the one-time setup token has not been enabled.</p><a className="setup-secondary" href="/login">Go to sign in</a></div>
            : <>
              <h1>Create your administrator account<span>.</span></h1>
              <p className="setup-intro">This one-time setup creates the first company and administrator. It closes after the account is created.</p>
              <form action={submit} className="setup-form">
                <label htmlFor="setupToken">One-time setup code</label><input id="setupToken" name="setupToken" type="password" autoComplete="one-time-code" minLength={32} maxLength={200} required />
                <label htmlFor="companyName">Company name</label><input id="companyName" name="companyName" autoComplete="organization" defaultValue="ZYRAVIQ" maxLength={120} required />
                <label htmlFor="name">Administrator name</label><input id="name" name="name" autoComplete="name" maxLength={120} required />
                <label htmlFor="email">Work email</label><input id="email" name="email" type="email" autoComplete="email" maxLength={254} required />
                <label htmlFor="password">Password <span>16 characters or more</span></label><input id="password" name="password" type="password" autoComplete="new-password" minLength={16} maxLength={200} required />
                {error && <p role="alert" className="login-error"><span>!</span>{error}</p>}
                <button className="setup-submit" disabled={busy}>{busy ? <><span className="button-spinner" /> Creating account</> : <>Create administrator <span aria-hidden="true">↗</span></>}</button>
              </form>
              <p className="setup-note">Keep the setup code private. Team accounts are added later through administrator invitations.</p>
            </>}
    </section>
    <footer className="login-bottom"><span>© ZYRAVIQ</span><span className="login-bottom-dot" /><span>SECURE FIRST-TIME SETUP</span></footer>
  </main>;
}
