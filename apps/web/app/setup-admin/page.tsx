'use client';

import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/lib/api';

type SetupState = 'checking' | 'available' | 'closed' | 'locked';

export default function InitialAdminSetupPage() {
  const [state, setState] = useState<SetupState>('checking');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    apiGet<{ available: boolean; locked: boolean }>('/api/auth/setup-status')
      .then(({ available, locked }) => setState(locked ? 'locked' : available ? 'available' : 'closed'))
      .catch(() => setState('closed'));
  }, []);

  async function submit(formData: FormData) {
    setBusy(true);
    setError('');
    try {
      await apiPost('/api/auth/setup-admin', {
        setupCode: formData.get('setupCode'),
        companyName: formData.get('companyName'),
        name: formData.get('adminName'),
        email: formData.get('adminEmail'),
        password: formData.get('adminPassphrase'),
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

      {complete ? <div className="setup-state"><h1>Administrator created<span>.</span></h1><p>Your one-time setup is complete. Remove the setup code from the API environment, then sign in.</p><a className="setup-submit" href="/login">Continue to sign in <span aria-hidden="true">↗</span></a></div>
        : state === 'checking' ? <div className="setup-state"><h1>Checking setup<span>.</span></h1><p>Confirming whether the initial administrator can be created.</p></div>
          : state === 'locked' ? <div className="setup-state"><h1>Setup is locked<span>.</span></h1><p>Too many incorrect codes were entered. Set a new six-digit code in the API environment and redeploy to try again.</p><a className="setup-secondary" href="/login">Go to sign in</a></div>
            : state === 'closed' ? <div className="setup-state"><h1>Setup is closed<span>.</span></h1><p>The first administrator is already configured, or the one-time setup code has not been enabled.</p><a className="setup-secondary" href="/login">Go to sign in</a></div>
            : <>
              <h1>Create your administrator account<span>.</span></h1>
              <p className="setup-intro">This one-time setup creates the first company and administrator. It closes after the account is created.</p>
              <form action={submit} autoComplete="off" className="setup-form">
                <label htmlFor="setupCode">One-time setup code</label><input id="setupCode" name="setupCode" type="text" inputMode="numeric" pattern="[0-9]{6}" autoComplete="off" minLength={6} maxLength={6} aria-describedby="setup-code-help" required /><span id="setup-code-help" className="setup-field-help">Enter the 6-digit code from your API environment.</span>
                <label htmlFor="companyName">Company name</label><input id="companyName" name="companyName" autoComplete="organization" defaultValue="ZYRAVIQ" maxLength={120} required />
                <label htmlFor="adminName">Administrator name</label><input id="adminName" name="adminName" autoComplete="off" maxLength={120} required />
                <label htmlFor="adminEmail">Work email</label><input id="adminEmail" name="adminEmail" type="email" autoComplete="off" autoCapitalize="none" spellCheck={false} data-lpignore="true" data-1p-ignore="true" maxLength={254} required />
                <label htmlFor="adminPassphrase">Password <span>12 characters or more</span></label><input id="adminPassphrase" name="adminPassphrase" type="password" autoComplete="new-password" data-lpignore="true" data-1p-ignore="true" minLength={12} maxLength={200} required />
                {error && <p role="alert" className="login-error"><span>!</span>{error}</p>}
                <button className="setup-submit" disabled={busy}>{busy ? <><span className="button-spinner" /> Creating account</> : <>Create administrator <span aria-hidden="true">↗</span></>}</button>
              </form>
              <p className="setup-note">Keep the setup code private. Team accounts are added later through administrator invitations.</p>
            </>}
    </section>
    <footer className="login-bottom"><span>© ZYRAVIQ</span><span className="login-bottom-dot" /><span>SECURE FIRST-TIME SETUP</span></footer>
  </main>;
}
