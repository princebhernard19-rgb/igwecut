'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MailCheck } from 'lucide-react';
import { Button, Field, inputClass } from '@/components/ui';
import { isRemote, sendSignInLink } from '@/lib/db';

export default function SignIn() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('error') === 'link') setError('That sign in link has expired or was already used. Request a new one.');
  }, []);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Enter a valid email address.');
    setBusy(true);
    setError('');
    try {
      const result = await sendSignInLink(email.trim());
      if (result === 'signed-in') return router.replace('/');
      setSentTo(email.trim());
      setWait(60);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-lg border border-border bg-surface p-8 shadow-card" noValidate>
        <h1 className="mb-1 flex items-center gap-2 text-xl">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/icon.svg" alt="" width={26} height={26} className="rounded-md" /> IgweCut</h1>
        {sentTo ? (
          <div role="status" className="mb-4">
            <p className="mb-2 mt-4 flex items-center gap-2 text-lg"><MailCheck size={20} aria-hidden /> Check your email</p>
            <p className="text-text-muted">We sent a sign in link to {sentTo}. Open it on this device to continue.</p>
          </div>
        ) : (
          <p className="mb-6 text-text-muted">{isRemote ? 'We will email you a link to sign in. No password needed.' : 'Sign in to open your projects.'}</p>
        )}
        <Field label="Email" error={error}>
          <input className={inputClass} type="email" autoComplete="email" value={email} aria-invalid={!!error} onChange={(e) => { setEmail(e.target.value); setError(''); }} />
        </Field>
        <Button type="submit" variant="primary" size="lg" className="mt-5 w-full" loading={busy} disabled={wait > 0}>
          {wait > 0 ? `Send again in ${wait}s` : sentTo ? 'Send a new link' : isRemote ? 'Email me a link' : 'Continue'}
        </Button>
        {!isRemote && <p className="mt-4 text-sm text-text-muted">Local preview mode: nothing leaves your browser until the real backend is connected.</p>}
      </form>
    </main>
  );
}
