# Rapier 3D compat 0.21.0

- Package: `@dimforge/rapier3d-compat`, version `0.21.0`.
- Official repository: https://github.com/dimforge/rapier.js
- Official package: https://www.npmjs.com/package/@dimforge/rapier3d-compat
- Download: https://registry.npmjs.org/@dimforge/rapier3d-compat/-/rapier3d-compat-0.21.0.tgz
- Retrieved 2026-12-23. The archive SHA-512 was compared with npm's official `dist.integrity` metadata before extraction.
- License: Apache-2.0, included as `LICENSE`.
- `rapier.mjs` is the unmodified official compatibility module, containing its WebAssembly bytes. No separate `.wasm` download, package manager, CDN, or external request is needed at runtime. The optional source map is not shipped.

The exploration page uses dynamic rigid bodies for nearby loose stones and kinematic anchors for held stones. It is not a full soft-body simulation. Slot packing and the shared membrane surface determine the held stones' support positions.
