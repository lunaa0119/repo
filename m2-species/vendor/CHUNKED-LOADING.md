# Browser delivery of retained Three.js r180

`three.core.source.js` preserves the previous official `three.core.js` bytes and
MIT licence; `three.core.js` now re-exports that exact namespace. Node imports the
retained source directly. Browsers fetch eight parts, at most 192 KiB each, then
evaluate the byte-identical standalone module through an object URL. Relative
imports and `import.meta` are absent from the retained core. `three.module.js`
and OrbitControls use the same core/module identity, with a cache revision.

The shared `chunked-module.mjs` downloads at most three parts concurrently per
manifest, checks lengths, retries each part up to three times with a 15-second
timeout, and revokes the object URL after evaluation. This is transport recovery
for observed `ERR_HTTP2_PROTOCOL_ERROR`, not an algorithm, quality or API change.
It is not a security boundary. Manifest hashes and exact reconstruction are
checked by `m3-creature/vendor-chunks.test.mjs`.

Regenerate after replacing official sources with:
`node m3-creature/prepare-vendor-chunks.mjs`.
The full retained sources stay in the repository for Node/testing and attribution;
Pages includes the wrappers, helper, manifests, parts and original licences.
