# three-mesh-bvh 0.10.1

Source: https://github.com/gkjohnson/three-mesh-bvh
Official npm archive: https://registry.npmjs.org/three-mesh-bvh/-/three-mesh-bvh-0.10.1.tgz
License: MIT (LICENSE). Retrieved 2026-12-25.
Archive SHA-512 verified against official npm metadata.
Changes to the module: bare three import points to the existing local Three.js r180 vendor, for browser and Node interoperability. The unused source map link is removed; no source map is bundled.
Purpose: accelerate static ruin/tree ray queries; not a new renderer or physics engine.

The retained modified module is `index.source.mjs`. `index.mjs` re-exports the
same namespace via the shared local gzip delivery helper: one 64,090-byte part
decompresses to 297,029 bytes. Its declared Three import resolves to the same
absolute core/module identity before object-URL evaluation. Node reads the
retained source directly. MIT licence and exact exported API are preserved;
`m3-creature/vendor-chunks.test.mjs` checks reconstruction and namespace identity.
