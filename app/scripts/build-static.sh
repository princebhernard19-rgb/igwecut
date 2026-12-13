#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# The public local-mode build has no server: projects and media stay in each
# visitor's browser, so the API routes, auth callback and middleware (which
# only serve the optional Supabase backend) are left out of this build.
mkdir -p .static-excluded
restore() {
  [ -d .static-excluded/api ] && mv .static-excluded/api app/api
  [ -d .static-excluded/auth ] && mv .static-excluded/auth app/auth
  [ -f .static-excluded/middleware.ts ] && mv .static-excluded/middleware.ts middleware.ts
  rmdir .static-excluded 2>/dev/null || true
}
trap restore EXIT
mv app/api .static-excluded/api
mv app/auth .static-excluded/auth
mv middleware.ts .static-excluded/middleware.ts
IGWECUT_STATIC_EXPORT=1 NEXT_DIST_DIR=.next-static npx next build
