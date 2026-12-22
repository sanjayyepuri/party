# Lantern Alley

Deploy the Next.js app normally. The public viewer loads its versioned files directly from Vercel Blob. No model build, write token or source directory is required at runtime.

To test a new H export locally, run these commands from `app/bouncer` with the trusted private source directory available.

```sh
node scripts/pack-gallery.mjs /path/to/Splat-H
NEXT_PUBLIC_GALLERY_ASSETS=/lantern-local npm run dev -- --hostname 127.0.0.1
```

For a new release, upload only `full.bin`, `full-sh.bin`, `mobile.bin`, `mobile-sh.bin` and the eight named fallback WebPs to a fresh public prefix. Update the default in `viewer.ts` or set `NEXT_PUBLIC_GALLERY_ASSETS` to that prefix without a trailing slash before building. Keep the master PLY, original print, training set and Blender sources offline.
