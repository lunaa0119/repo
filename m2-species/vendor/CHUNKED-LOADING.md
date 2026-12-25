# Browser delivery of retained Three.js r180

The official core and rendering module are retained in `three.core.source.js`
and `three.module.source.js`, with the original MIT licence. The small public
entry files re-export the same namespace. Node reads the retained files directly.
Browsers fetch five core gzip parts and two rendering-module gzip parts, at most
64 KiB each, then decompress and evaluate the same program. The rendering
module's declared core imports are resolved to the equivalent absolute URL
before object-URL evaluation. Core identity and every exported object are tested.

`chunked-module.mjs` uses up to three requests per manifest, 45-second timeouts,
three attempts, byte-length checks and native `DecompressionStream('gzip')`.
It revokes object URLs after evaluation. Original sources, SHA-256 reconstruction
and truncated transfer failures are covered by `m3-creature/vendor-chunks.test.mjs`.
Legacy uncompressed manifests/parts remain available for cached older wrappers.

This addresses observed HTTP/2 stream failures without changing render or physics
algorithms. It is not a security boundary. Modern Compression Streams support is
required: https://developer.mozilla.org/en-US/docs/Web/API/DecompressionStream

Regenerate with `node m3-creature/prepare-vendor-chunks.mjs` after updating retained
sources. Sources remain in the repository; Pages serves wrappers, helper, parts,
metadata and original licences.
