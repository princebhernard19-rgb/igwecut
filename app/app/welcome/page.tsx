import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'IgweCut: Edit like Royalty. Made for Creators. Free for everyone.',
  description: 'Cut, trim, add captions, voiceover, speech, stickers, templates, chroma key and background removal, then export. No watermark, no credits, no card.',
};

const steps = [
  ['Add your clips', 'Add videos, pictures and music from your phone or computer.'],
  ['Cut it together', 'Split, trim, move clips between layers, add text, stickers, templates, fades, filters and wipe transitions.'],
  ['Export', 'Download the finished video as MP4 or WebM. No watermark.'],
];

const features = [
  ['Nothing is locked', 'Every tool is open from the first minute. There is no Pro tier to trip over at export.'],
  ['No credits, no card', 'IgweCut never asks for payment details, so there is nothing to cancel and nothing to be charged for.'],
  ['No length cap', 'IgweCut does not limit export length. Export runs in real time, so a long video takes as long to export as it does to watch.'],
  ['Layers and fades', 'Stack up to four video layers and four audio lanes. Fade any clip in or out.'],
  ['Six filters', 'Mono, Warm, Cool, Vivid, Faded and Soft, on the preview and in the export.'],
  ['Auto captions, free', 'Turn a clip\'s speech into timed captions in your browser. No credits, and you can fix any word.'],
  ['Voiceover and text to speech', 'Record your own voice at the playhead, or type words and let IgweCut speak them into the timeline.'],
  ['Stickers and wipes', 'Drop in emoji stickers and badges, and wipe between clips in four directions.'],
  ['Background removal and chroma key', 'Cut a person out of their background automatically, or key out a green screen with similarity and smoothness controls.'],
  ['Templates', 'Reel intro, product promo, quote, business ad, birthday, before/after and podcast layouts in one click — then make them yours.'],
  ['Adjust and transform', 'Brightness, contrast, saturation, scale, position, opacity and rotation on every clip, plus fade and pop text animation.'],
  ['Undo that works', 'Step back and forward through every edit. Your project saves as you go.'],
];

const faq = [
  ['Is it really free?', 'Yes. There is no paid plan and no trial.'],
  ['Which browsers work?', 'Chrome on Android or a computer gives the most reliable editing and export. Other browsers may edit fine but export differently.'],
  ['How fast is export?', 'It plays your video in real time while recording, so a 30 second video takes about 30 seconds. Keep the tab open and in front.'],
  ['Can I use it on my phone?', 'Yes. The editor is built for phones too: preview on top, timeline below, tools in a bottom bar. Chrome on Android is the safest bet for export; on iPhone, Safari export can be limited depending on the iOS version, so test a short export first.'],
  ['What are the current limits?', 'IgweCut is in beta and projects stay in your browser for now; accounts and cloud sync will be integrated upon successful beta testing. Keyframes are on the roadmap. Background removal works best when a person is clearly in frame, auto captions work best with clear English speech, and the AI tools download their models once — use Wi-Fi on a phone.'],
];

export default function Welcome() {
  return (
    <div className="min-h-screen bg-bg text-text">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
        <span className="flex items-center gap-2 text-lg font-semibold">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/icon.svg" alt="" width={28} height={28} className="rounded-md" />IgweCut</span>
        <Link href="/signin" className="rounded-md border border-border-input px-4 py-2 text-sm hover:bg-surface-raised">Sign in</Link>
      </header>

      <main>
        <section className="mx-auto max-w-5xl px-4 py-8 text-center sm:py-12">
          <h1 className="mx-auto max-w-3xl text-[2rem] font-bold leading-tight sm:text-5xl">Edit like Royalty. Made for Creators. Free for everyone.</h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-text-muted">Cut, add captions, voiceover, speech, stickers, templates, chroma key and background removal, then export. No watermark, no credits, no card.</p>
          <Link href="/signin" className="mt-8 inline-flex h-12 items-center rounded-md bg-accent px-6 font-semibold text-on-accent hover:bg-accent-hover">Start editing</Link>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/preview.png" alt="The IgweCut editor with two clips on the timeline and a preview above" width={1440} height={900} className="mx-auto mt-10 w-full max-w-4xl rounded-lg border border-border" />
        </section>

        <section aria-labelledby="problem" className="mx-auto max-w-5xl px-4 py-10">
          <h2 id="problem" className="mb-4 text-2xl font-semibold">Free editors that stop being free</h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            <li className="rounded-lg border border-border bg-surface p-5">You start editing, and only at export you find out a feature or the watermark-free file needs a paid plan.</li>
            <li className="rounded-lg border border-border bg-surface p-5">You cancel a trial and the charges keep coming, or you buy credits that run out on failed results.</li>
          </ul>
        </section>

        <section aria-labelledby="how" className="mx-auto max-w-5xl px-4 py-10">
          <h2 id="how" className="mb-4 text-2xl font-semibold">How it works</h2>
          <ol className="grid gap-4 sm:grid-cols-3">
            {steps.map(([t, d], i) => (
              <li key={t} className="rounded-lg border border-border bg-surface p-5">
                <p className="mb-1 font-mono text-sm text-text-muted">Step {i + 1}</p>
                <h3 className="mb-1 text-lg font-semibold">{t}</h3>
                <p className="text-text-muted">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="features" className="mx-auto max-w-5xl px-4 py-10">
          <h2 id="features" className="mb-4 text-2xl font-semibold">What you get</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(([t, d]) => (
              <li key={t} className="rounded-lg border border-border bg-surface p-5">
                <h3 className="mb-1 text-lg font-semibold">{t}</h3>
                <p className="text-text-muted">{d}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="faq" className="mx-auto max-w-3xl px-4 py-10">
          <h2 id="faq" className="mb-4 text-2xl font-semibold">Questions</h2>
          <dl className="space-y-4">
            {faq.map(([q, a]) => (
              <div key={q}><dt className="font-semibold">{q}</dt><dd className="text-text-muted">{a}</dd></div>
            ))}
          </dl>
        </section>

        <section className="mx-auto max-w-5xl px-4 py-14 text-center">
          <h2 className="mb-4 text-2xl font-semibold">Ready to cut something?</h2>
          <Link href="/signin" className="inline-flex h-12 items-center rounded-md bg-accent px-6 font-semibold text-on-accent hover:bg-accent-hover">Start editing</Link>
        </section>
      </main>

      <footer className="border-t border-border px-4 py-6 text-center text-sm text-text-muted">IgweCut by Prince Bernard Igwe — Lightning Prince. <Link href="/privacy" className="underline">Privacy</Link></footer>
    </div>
  );
}
