# Megalodon native 3D mechanics

An interactive 3D companion to Torch job 27659146. The whole-tooth ParOSol solve used 967,429,317 porous CT-derived Q1 hexahedra and 2,947,655,649 total displacement components. The calculation used the registered A3 traction and bilateral support conditions. Its relative residual was 9.57×10⁻¹³. The source material parameters remain modelling assumptions pending measurements of this specimen.

## Open the local viewer

Run `python3 -m http.server 8765 --bind 127.0.0.1 --directory /path/to/native-3d`, then open `http://127.0.0.1:8765/`. The native voxel mask, geometry overview, palette and verified stress sections are stored locally. Selecting an original surface bundle fetches its public source bytes and verifies both SHA-256 digests before drawing it. The full tooth is visible on entry. All 75 original bundles can be streamed together (about 503 MB), or one exact bundle can be viewed alongside the overview. The full-resolution session can be released without reloading the page.

## Reading the layers

- **Von Mises stress** uses the gallery’s 0.5–500 MPa logarithmic Turbo scale. The browser streams palette indices assigned directly from the saved Q1 stress of all 967,429,317 material voxels. At native slice and crop resolution one index corresponds to one occupied 18 µm cell. Colors saturate at the scale endpoints. The complete lightweight surface uses the nearest occupied native voxel at each triangle centroid. The original numeric stress values remain in the Torch solution. The separately downloadable block reductions support overview statistics and the constraint/DOF layers.
- **Boundary conditions** uses separate symbols for fixed displacement and applied traction. The full Torch preview export supplies counted overview blocks, resultant load vectors and native corner records by slab. Exact crop statistics use the fixed and loaded components present at each corner.
- **Internal structures** uses the registered binary mineralized-material mask. Local views draw the exact material–void interfaces, with no smoothing. The full-specimen native CT census counted 930,788 enclosed six-connected components. The overlay includes all 3,541 published candidate traces. Its 41,936 registered sample positions were verified as void in the exact occupancy mask. Their shapes describe low-density regions in the segmented fossil.
- **Voxel tetrahedra** enumerates six conforming Freudenthal tetrahedra for each occupied native voxel and exports the selected crop as VTK. The 5,804,575,902 tetrahedra have implicit geometry. The accepted mechanical field was solved on Q1 hexahedra. Any separate P1 tetrahedral solve requires its own assembly and verification.
- **Surface triangles** loads original compressed gallery bundles with all 74,293,846 source faces represented by their original indexing. Archive colors can be selected directly. The separate Von Mises stress layer displays the registered native Q1 stress field. The release also contains the complete source 3MF.
- **Degrees of freedom** reports block counts for the registered solver lattice. A native crop derives its unique active corner nodes from the occupied cells. Loaded components are applied force entries, while fixed components are prescribed displacements. The accepted whole field has 2,932,400,325 free displacement components.

## Coordinates and sources

The viewer uses the Torch solver XYZ frame in millimetres from the lower corner of the first native voxel. The archived gallery mesh uses a different translation. Its first native sampled cell center is `[7.056, 1.368, 1.368]` mm in the gallery registration and corresponds to the solver's `[0.009, 0.009, 0.009]` mm. The original MHA also has a distinct patient-frame DICOM offset recorded in `data/mask-manifest.json`.

The local occupancy slabs preserve the original binary MHA named `Megalodon_FullCT_SpecimenMask_18um.mha`, SHA-256 `8a68259cc4c079eaef5ec604e60bea2de6bf8bf4ebb7d9499347651676e19bce`. They use little-bit-order x rows, with 16 z planes per slab. The whole CT context mesh is a geometric overview at 0.288 mm display spacing. The individual voxel and original surface views give access to native coordinates.

- Scan-derived geometry, gallery palette and registered study data by Eliguli Han. The gallery's model and data reuse terms are CC BY 4.0. The viewer adds geometry packing, Torch field reduction and visualization. [LiveOrca gallery and licence](https://liveorca.com/design/megalodon/gallery#model-licence)
- [Exact A3 Turbo lookup and scale](https://liveorca.com/design/megalodon/assets/a3-von-mises/manifest.json)
- [Original 18 µm mask](https://github.com/Eliguli712/Antiterrastrae/releases/download/megalodon-ct-18um/Megalodon_FullCT_SpecimenMask_18um.mha) and [original 74M 3MF archive](https://github.com/Eliguli712/Antiterrastrae/releases/download/megalodon-ct-18um/Megalodon_FullCT_Native_Internal_74M_18um.3mf)
- Three.js and OrbitControls r180 are included under their [MIT licence](vendor/LICENSE).

`export_torch.py` reads the verified `whole-production/solved.h5` on Torch, writes the coordinate-checked block reductions and supports optional exact stress and displacement tiles. `export_crop.py` can extract exact crop geometry and boundary conditions and optionally index the saved per-element stress. Neither script requires a full field copy on the laptop. Use `submit_export.sh` with the verified Torch run root and a new output directory.

## Accepted 3D export

Torch postprocessing job 27713154 completed in 5 minutes 4 seconds. It mapped every saved hexahedral element to the exact source occupancy and returned 35,922 populated blocks. The independent browser-package audit recovered the registered global counts, applied load resultant and maximum saved von Mises stress. The exact exposed voxel walls contain 75,129,696 triangles after splitting their square faces. The original 3MF isosurface contains 74,293,846 triangles and is separately addressable through its 75 source bundles.

The browser package embeds 181 occupancy slabs and all 109 exact boundary-record slabs. Its 18 µm occupancy slabs were decoded end to end and reproduce the accepted Torch binary mask SHA-256 `d8b630b35c365f861ccc46d625a28cad21395055271f9cc937d9a9211c02a543`. Original surface bundles download from the public archive when selected. The full 3D HDF5 solution stays on Torch. Run `export_voxel_stress.py` on Torch to rebuild the verified per-voxel color slabs and the sampled overview from the accepted solve.

[Published CT trace catalogue](https://liveorca.com/design/megalodon/assets/native-microtubes-graph.json) · [CT trace method and uncertainty](https://liveorca.com/design/megalodon/assets/native-microtubes-graph-audit.json)
