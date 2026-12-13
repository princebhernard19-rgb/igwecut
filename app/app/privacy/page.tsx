import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Privacy: IgweCut', description: 'What IgweCut stores and who handles it.' };

export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12 text-text">
      <Link href="/welcome" className="text-sm text-text-muted underline">Back</Link>
      <h1 className="mb-4 mt-4 text-3xl font-bold">Privacy</h1>
      <p className="mb-6 text-text-muted">IgweCut is a small personal project, run by one person. Last updated 13 December 2026.</p>

      <h2 className="mb-2 mt-6 text-xl font-semibold">What we store</h2>
      <ul className="list-disc space-y-1 pl-5 text-text-muted">
        <li>Your email address, to sign you in with a link.</li>
        <li>Your projects: names, timelines, text, and settings.</li>
        <li>The videos, pictures and audio you upload.</li>
      </ul>

      <h2 className="mb-2 mt-6 text-xl font-semibold">Who handles it</h2>
      <ul className="list-disc space-y-1 pl-5 text-text-muted">
        <li>Supabase: sign in, and the database that holds your email and projects.</li>
        <li>Cloudflare R2: storage for your uploaded media files.</li>
        <li>The web host that serves this site, which keeps ordinary server logs.</li>
        <li>Public model CDNs (Hugging Face, jsDelivr): the auto captions, text to speech and background removal models download from there on first use. Your media itself is processed in your browser and is not sent to them.</li>
      </ul>

      <h2 className="mb-2 mt-6 text-xl font-semibold">What we do not do</h2>
      <ul className="list-disc space-y-1 pl-5 text-text-muted">
        <li>No advertising, no tracking cookies, no selling or sharing of your data.</li>
        <li>No payment details. IgweCut is free.</li>
        <li>Your media is not used to train AI.</li>
      </ul>

      <h2 className="mb-2 mt-6 text-xl font-semibold">Deleting your data</h2>
      <p className="text-text-muted">On the home screen, choose Delete my account. It removes your projects, your files and your sign in record. This cannot be undone.</p>

      <h2 className="mb-2 mt-6 text-xl font-semibold">Using it</h2>
      <p className="text-text-muted">IgweCut is offered as it is, with no promise that it will always be available. Only upload things you have the right to use. Keep your own copy of anything important.</p>
    </main>
  );
}
