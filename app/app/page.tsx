'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Film, Plus, Trash2 } from 'lucide-react';
import { Button, IconButton } from '@/components/ui';
import { createProject, deleteAccount, deleteProject, getUser, listProjects, signOut } from '@/lib/db';
import type { Project } from '@/lib/types';
import { clipEnd } from '@/lib/timeline';

export default function Home() {
  const router = useRouter();
  const [projects, setProjects] = useState<Project[] | null>(null);

  const [error, setError] = useState('');

  useEffect(() => {
    getUser().then((user) => {
      if (!user) return router.replace('/signin');
      listProjects().then(setProjects).catch((e) => { setProjects([]); setError(e instanceof Error ? e.message : 'Could not load your projects.'); });
    });
  }, [router]);

  async function newProject() {
    try {
      const p = await createProject();
      router.push(`/editor/${p.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the project.');
    }
  }

  async function removeAccount() {
    const answer = prompt('This permanently deletes your account, projects and uploaded files. Type DELETE to confirm.');
    if (answer !== 'DELETE') return;
    try {
      await deleteAccount();
      router.replace('/signin');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete the account.');
    }
  }

  async function remove(id: string) {
    if (!confirm('Delete this project? Your uploaded files stay in your library.')) return;
    await deleteProject(id);
    setProjects((ps) => (ps ?? []).filter((p) => p.id !== id));
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-xl">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/icon.svg" alt="" width={26} height={26} className="rounded-md" /> IgweCut</h1>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={async () => { await signOut(); router.replace('/signin'); }}>Sign out</Button>
          <Button variant="primary" onClick={newProject}><Plus size={16} aria-hidden /> New video</Button>
        </div>
      </header>

      {error && <p role="alert" className="mb-4 rounded-md border border-danger px-4 py-3 text-danger">{error}</p>}
      <h2 className="mb-4 text-lg">Your projects</h2>
      {projects === null ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4" aria-label="Loading projects">
          {[0, 1, 2, 3].map((i) => <div key={i} className="aspect-[3/4] animate-pulse rounded-lg bg-surface" />)}
        </div>
      ) : projects.length === 0 ? (
        <div className="grid place-items-center rounded-lg border border-dashed border-border-input bg-surface px-6 py-16 text-center">
          <p className="mb-1 text-lg">No projects yet</p>
          <p className="mb-5 text-text-muted">Start with a new video and add clips from your phone or computer.</p>
          <Button variant="primary" onClick={newProject}><Plus size={16} aria-hidden /> New video</Button>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {projects.map((p) => {
            const secs = Math.round(p.clips.reduce((m, c) => Math.max(m, clipEnd(c)), 0) / 1000);
            return (
              <li key={p.id} className="group relative rounded-lg bg-surface shadow-card">
                <a href={`/editor/${p.id}`} className="block rounded-lg p-4">
                  <div className="mb-3 grid aspect-[4/3] place-items-center rounded-md bg-surface-raised text-text-muted"><Film aria-hidden /></div>
                  <p className="truncate font-semibold">{p.name}</p>
                  <p className="text-sm text-text-muted">{p.ratio} · {secs}s · {new Date(p.updatedAt).toLocaleDateString()}</p>
                </a>
                <IconButton label={`Delete ${p.name}`} className="absolute right-2 top-2 focus-visible:opacity-100 lg:opacity-0 lg:group-hover:opacity-100" onClick={() => remove(p.id)}>
                  <Trash2 size={16} />
                </IconButton>
              </li>
            );
          })}
        </ul>
      )}
      <footer className="mt-16 border-t border-border pt-6">
        <Button variant="ghost" size="sm" onClick={removeAccount}>Delete my account</Button>
      </footer>
    </main>
  );
}
