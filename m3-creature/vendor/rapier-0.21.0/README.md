# Rapier 3D compat 0.21.0

- Package: `@dimforge/rapier3d-compat`, version `0.21.0`.
- Official repository: https://github.com/dimforge/rapier.js
- Official package: https://www.npmjs.com/package/@dimforge/rapier3d-compat
- Download: https://registry.npmjs.org/@dimforge/rapier3d-compat/-/rapier3d-compat-0.21.0.tgz
- Retrieved 2026-12-23. The archive SHA-512 was compared with npm's official `dist.integrity` metadata before extraction.
- License: Apache-2.0, included as `LICENSE`.
- `rapier.source.mjs` retains the byte-identical official compatibility module and embedded WebAssembly. `rapier.mjs` re-exports the same namespace: Node loads the retained source; browsers reassemble 26 gzip parts (at most 64 KiB each) then decompress them before evaluating the same module. Each part has bounded retries. This addresses observed HTTP/2 download interruptions; it changes delivery only. No package manager or external CDN is required at runtime. The optional source map is not shipped.
- Source SHA-256: `02dc6a4e2fffc013bab08fbb44fa68f501d8303615e9afe4c7d89ad4eedda0d0`. Exact reassembly and namespace identity are checked in `m3-creature/vendor-chunks.test.mjs`. Rebuild using `node m3-creature/prepare-vendor-chunks.mjs`.

The exploration page uses dynamic rigid bodies for nearby loose stones and kinematic anchors for held stones. It is not a full soft-body simulation. Slot packing and the shared membrane surface determine the held stones' support positions.
