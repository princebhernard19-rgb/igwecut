import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Privacy: IgweCut', description: 'What IgweCut stores and who handles it.' };

export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12 text-text">
      <Link href="/welcome" className="text-sm text-text-muted underline">Back</Link>
      <h1 className="mb-4 mt-4 text-3xl font-bold">Privacy</h1>
      <p className="mb-6 text-text-muted">IgweCut is created by Prince Bernard Igwe. Last updated 13 December 2026.</p>

      <h2 className="mb-2 mt-6 text-xl font-semibold">During the beta</h2>
      <p className="text-text-muted">IgweCut is in public beta and runs in local mode. Your projects and the videos, pictures and audio you add stay in your own browser on your device. They are not uploaded to IgweCut, and no account is required.</p>

      <h2 className="mb-2 mt-6 text-xl font-semibold">AI features</h2>
      <p className="text-text-muted">Auto captions, text to speech and background removal run in your browser. Their models download once from public model CDNs (Hugging Face and jsDelivr) and are then cached. Your media is processed on your device and is not sent to those services.</p>

      <h2 className="mb-2 mt-6 text-xl font-semibold">When accounts arrive</h2>
      <p className="text-text-muted">Accounts and cloud sync will be integrated upon successful beta testing. At that point, sign-in and project data will be handled by Supabase and uploaded media will be stored in Cloudflare R2, so projects can follow you across devices. This page will be updated before that change takes effect.</p>

      <h2 className="mb-2 mt-6 text-xl font-semibold">What we do not do</h2>
      <ul className="list-disc space-y-1 pl-5 text-text-muted">
        <li>No advertising, no tracking cookies, no selling or sharing of your data.</li>
        <li>No payment details. IgweCut is free.</li>
        <li>Your media is not used to train AI.</li>
      </ul>

      <h2 className="mb-2 mt-6 text-xl font-semibold">Deleting your data</h2>
      <p className="text-text-muted">During the beta, deleting a project in IgweCut or clearing your browser site data removes it from your device. When accounts are integrated, account deletion will remove your projects, files and sign-in record.</p>

      <h2 className="mb-2 mt-6 text-xl font-semibold">Using it</h2>
      <p className="text-text-muted">IgweCut is offered as it is, with no promise that it will always be available. Only upload things you have the right to use. Keep your own copy of anything important.</p>
    </main>
  );
}
