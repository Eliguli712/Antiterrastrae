# Cynthiacetus ray-traced material display

The on-page display uses WebGL2 progressive path tracing with indexed, mesh-derived BVH intersections. A horizontal section keeps either half of the scene through analytic ray clipping. Sections are open, with every primary and secondary ray clipped at the selected plane. The reference use is material visualization. Keep the downloadable source CAD model for manufacturing dimensions.

## Rebuild

Run these commands in this source directory with Node.js and npm. The dependency lock file pins the versions used in the published bundle.

    npm ci
    npx --no-install esbuild ray-engine.mjs --bundle --format=esm --target=es2022 --minify --legal-comments=inline --outfile=../ray-engine.js
    npx --no-install esbuild node_modules/three-mesh-bvh/src/workers/generateMeshBVH.worker.js --bundle --format=esm --target=es2022 --minify --legal-comments=inline --outfile=../generateMeshBVH.worker.js
    node --max-old-space-size=3500 prepare-v4-ray.mjs /path/to/Cynthiacetus_v4_assembly.glb

The GLB conversion checks the SHA-256 of the supplied, unaltered V4 assembly. It removes animations from the ray display and simplifies each component mesh independently. All 401 original assembly parts, all original node transforms, and the original material assignments survive. The original exact geometry and its two animations are available in the original assembly viewer.

The optional full native path-tracing mode loads the verified original GLB in its resting pose and builds the BVH in a Web Worker. The reduced GLB remains available for devices with lower GPU limits.

Third-party library terms are in the adjacent ray-licenses.txt.
