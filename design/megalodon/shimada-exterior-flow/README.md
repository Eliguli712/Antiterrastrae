# Exterior flow around the Shimada body reconstruction

The case uses the complete Notebook OBJ `bodymesh` at an assumed 21.4 m length, with X pointing from the snout to the tail. The importer excludes the other OBJ objects, including people and separate mouth geometry. The case requires a single closed shark exterior, with the interior excluded from the fluid mesh.

The reference case uses a 0.8 m/s uniform inflow, a zero-gauge pressure outlet, a stationary no-slip shark surface and distant symmetry boundaries. The OpenFOAM v2412 model uses steady incompressible k–ω SST. The assumed seawater is 20 °C at 35.16504 g/kg absolute salinity, with density 1,024.8 kg/m³ and dynamic viscosity 1.077 mPa·s. These are modern reference properties. The requested 1.76 Ga date predates megalodon.

OpenFOAM writes velocity `U` in m/s and kinematic pressure `p` in m²/s². Multiply `p` by 1,024.8 kg/m³ to obtain gauge pressure relative to the outlet. This case omits hydrostatic head. Use the coarse run to inspect mesh quality, wall y+, drag histories and residuals. A publishable field requires sensitivity checks for grid refinement, domain size and near-wall resolution.

## Certified exterior

Autorefinement in CGAL splits intersecting facets. A winding test retains the solid boundary, and the four inverted enclosed cavity shells are omitted. The result is one closed and consistently oriented body with 82,282 exterior triangles, including 79,158 unchanged faces from the source. Eight vertices at four coincident tail links were shifted by up to approximately 9.27 µm per vertex on the 21.4 m model. The source bounding coordinates are preserved.

On Torch, OpenFOAM independently passed both closure and self-intersection checks for this surface. Gmsh retained it exactly in a 301,777-tetrahedron exterior grid. That grid failed OpenFOAM volume-quality checks despite having positive tetrahedra, so the mesh and solver convergence are checked separately from the surface repair. The audit identifies the precise shell submitted to Torch.

- [Full-resolution exterior audit](native-exterior-audit.json)
- [Exact-wall tetrahedral grid audit](shimada-native-coarse.json)
- [CGAL intersection code](resolve_shark_exterior.cpp) and [surface audit driver](certify_exterior.py)
- [Gmsh exterior meshing script](build_exterior_tets.py)

## Earlier geometry diagnostics

The source has 82,328 triangles, 20 open edges and 12 nonmanifold edges. A local repair closed the surface, with 1,257 triangles still participating in proper self-intersections. A broader repair retained 77,773 original triangles, produced a watertight 78,536-triangle shell with no proper self-intersections in MeshFix, and reduced surface area by 1.37%. This version is suitable for the coarse workflow diagnostic. Confirm independent closure and intersection results with OpenFOAM’s `surfaceCheck`.

Torch job 27788590 staged the pinned OpenFOAM image. Job 27789302 tests the coarser workflow with the repaired shell. The requested full-resolution field requires a valid native-resolution exterior. See `repair-audit.json` for the geometry counts and source checksum.

```sh
python make_case.py cfd-coarse
python prepare_surface.py --exploratory-repair \
  --surface cfd-coarse/constant/triSurface/shark.obj \
  --audit cfd-coarse/geometry-audit.json
sbatch --account="$SLURM_ACCOUNT" --partition=cs --qos=cpu48 \
  torch_run_cfd.sbatch cfd-coarse "$SCRATCH/shimada-cfd/openfoam-2412.sif"
```

`prepare_surface.py` requires NumPy, SciPy, trimesh and pymeshfix 0.18.1. Omit `--exploratory-repair` for the stricter native-resolution gate. The submitted job retains the OpenFOAM fields and diagnostic logs on Torch.

- [Shimada et al. body proportions and swimming estimates](https://doi.org/10.26879/1502)
- [TEOS-10 seawater density](https://www.teos-10.org/pubs/gsw/html/gsw_rho.html)
- [Seawater thermophysical properties](https://web.mit.edu/seawater/)
- [OpenFOAM v2412 surfaceCheck](https://api.openfoam.com/2412/surfaceCheck_8C_source.html)
