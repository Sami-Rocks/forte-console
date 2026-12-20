import { useState } from 'react';

export function SignIn({ onSuccess, error: initialError }) {
  const [error, setError] = useState(initialError || '');
  const [pending, setPending] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setPending(true); setError('');
    try {
      const result = await fetch('/api/auth/login', {
        method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username: fields.get('username'), password: fields.get('password') }),
      });
      const body = await result.json();
      if (!result.ok || !body.authenticated) throw new Error(body.error || 'Sign-in failed');
      form.reset(); onSuccess();
    } catch (err) { setError(err.message || 'Could not sign in'); }
    finally { setPending(false); }
  }
  return <div className="sign-in-screen"><section className="panel sign-in-panel">
    <div className="wordmark">Forte<span className="period" aria-hidden="true" /></div>
    <h1>Sign in to Console</h1>
    <form className="sign-in-form" onSubmit={submit}>
      <label>Username<input name="username" autoComplete="username" required autoFocus /></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
      {error && <p role="alert" className="sign-in-error">{error}</p>}
      <button type="submit" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</button>
    </form>
  </section></div>;
}
