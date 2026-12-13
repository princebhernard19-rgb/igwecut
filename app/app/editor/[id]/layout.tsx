import type { ReactNode } from 'react';

// The public local-mode build is a static export. It prerenders one editor
// shell and the host rewrites every /editor/<project-id> address to it; the
// page reads the real project id from the address bar.
export function generateStaticParams() {
  return [{ id: 'open' }];
}

export default function EditorLayout({ children }: { children: ReactNode }) {
  return children;
}
