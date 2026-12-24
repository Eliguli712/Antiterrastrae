#!/usr/bin/env python3
"""Write an OpenFOAM v2412 exterior-flow case in SI units."""
import argparse
import json
import math
from pathlib import Path

LENGTH = 21.4
DENSITY = 1024.8
VISCOSITY = 1.077e-3
NU = VISCOSITY / DENSITY


def write(case, relative, content, kind="dictionary"):
    path = case / relative
    path.parent.mkdir(exist_ok=True, parents=True)
    header = f"FoamFile {{ version 2.0; format ascii; class {kind}; object {path.name}; }}\n"
    path.write_text(header + content.strip() + "\n", encoding="ascii")


def fields(case, speed):
    k = 1.5 * (0.02 * speed) ** 2
    omega = math.sqrt(k) / (0.09 ** 0.25 * 0.07 * LENGTH)
    data = {
        "U": ("volVectorField", "[0 1 -1 0 0 0 0]", f"({speed} 0 0)",
              "type pressureInletOutletVelocity; value uniform (0 0 0);", "type noSlip;"),
        "p": ("volScalarField", "[0 2 -2 0 0 0 0]", "0",
              "type fixedValue; value uniform 0;", "type zeroGradient;"),
        "k": ("volScalarField", "[0 2 -2 0 0 0 0]", f"{k:.12g}",
              f"type inletOutlet; inletValue uniform {k:.12g}; value uniform {k:.12g};",
              "type kqRWallFunction; value uniform 0;"),
        "omega": ("volScalarField", "[0 0 -1 0 0 0 0]", f"{omega:.12g}",
                  f"type inletOutlet; inletValue uniform {omega:.12g}; value uniform {omega:.12g};",
                  "type omegaWallFunction; value uniform 1;"),
        "nut": ("volScalarField", "[0 2 -1 0 0 0 0]", "0",
                "type calculated; value uniform 0;", "type nutkWallFunction; value uniform 0;"),
    }
    for name, (kind, dims, value, outlet, wall) in data.items():
        inlet = {"p": "type zeroGradient;", "nut": "type calculated; value uniform 0;"}.get(
            name, f"type fixedValue; value uniform {value};"
        )
        write(case, f"0/{name}", f"""
dimensions {dims};
internalField uniform {value};
boundaryField
{{
  inlet {{ {inlet} }}
  outlet {{ {outlet} }}
  farfield {{ type symmetry; }}
  shark {{ {wall} }}
}}""", kind)


def mesh(case, refined):
    lo, hi, side = -2.5 * LENGTH, 5.5 * LENGTH, 2.5 * LENGTH
    shape = "144 90 90" if refined else "72 42 42"
    levels = "4 5" if refined else "2 3"
    write(case, "system/blockMeshDict", f"""
scale 1;
vertices
(
  ({lo} {-side} {-side}) ({hi} {-side} {-side}) ({hi} {side} {-side}) ({lo} {side} {-side})
  ({lo} {-side} {side}) ({hi} {-side} {side}) ({hi} {side} {side}) ({lo} {side} {side})
);
blocks (hex (0 1 2 3 4 5 6 7) ({shape}) simpleGrading (1 1 1));
edges ();
boundary
(
  inlet {{ type patch; faces ((0 4 7 3)); }}
  outlet {{ type patch; faces ((1 2 6 5)); }}
  farfield {{ type symmetry; faces ((0 1 5 4) (3 7 6 2) (0 3 2 1) (4 5 6 7)); }}
);
mergePatchPairs ();""")
    write(case, "system/snappyHexMeshDict", f"""
castellatedMesh true;
snap true;
addLayers false;
geometry
{{
  shark.obj {{ type triSurfaceMesh; name shark; }}
  wake {{ type searchableBox; min (-18.19 -9.63 -9.63); max (47.08 9.63 9.63); }}
}}
castellatedMeshControls
{{
  maxLocalCells 5000000;
  maxGlobalCells 22000000;
  minRefinementCells 0;
  nCellsBetweenLevels 3;
  features ();
  refinementSurfaces {{ shark {{ level ({levels}); patchInfo {{ type wall; }} }} }}
  resolveFeatureAngle 40;
  refinementRegions {{ wake {{ mode inside; levels ((1e15 {3 if refined else 1})); }} }}
  locationInMesh (-36 17 17);
  allowFreeStandingZoneFaces false;
}}
snapControls
{{
  nSmoothPatch 5;
  tolerance 2;
  nSolveIter 45;
  nRelaxIter 8;
  nFeatureSnapIter 10;
  implicitFeatureSnap true;
  explicitFeatureSnap false;
  multiRegionFeatureSnap false;
}}
addLayersControls
{{
  relativeSizes true;
  layers {{}}
  expansionRatio 1.15;
  finalLayerThickness 0.35;
  minThickness 0.12;
  nGrow 0;
  featureAngle 60;
  nRelaxIter 5;
  nSmoothSurfaceNormals 1;
  nSmoothNormals 3;
  nSmoothThickness 10;
  maxFaceThicknessRatio 0.5;
  maxThicknessToMedialRatio 0.3;
  minMedialAxisAngle 90;
  nBufferCellsNoExtrude 0;
  nLayerIter 30;
}}
meshQualityControls
{{
  maxNonOrtho 65;
  maxBoundarySkewness 8;
  maxInternalSkewness 4;
  maxConcave 80;
  minVol 1e-15;
  minTetQuality 1e-12;
  minArea -1;
  minTwist 0.02;
  minDeterminant 0.001;
  minFaceWeight 0.05;
  minVolRatio 0.01;
  minTriangleTwist -1;
  nSmoothScale 4;
  errorReduction 0.75;
}}
debug 0;
mergeTolerance 1e-7;""")


def solver(case, refined, ranks):
    write(case, "constant/transportProperties", f"transportModel Newtonian;\nnu [0 2 -1 0 0 0 0] {NU:.14g};")
    write(case, "constant/turbulenceProperties", """
simulationType RAS;
RAS { RASModel kOmegaSST; turbulence on; printCoeffs on; }""")
    write(case, "system/controlDict", f"""
application simpleFoam;
startFrom startTime;
startTime 0;
stopAt endTime;
endTime {2200 if refined else 200};
deltaT 1;
writeControl timeStep;
writeInterval 100;
purgeWrite 2;
writeFormat binary;
writePrecision 8;
writeCompression off;
timeFormat general;
timePrecision 8;
runTimeModifiable false;
functions
{{
  sharkLoads
  {{
    type forces;
    libs ("libforces.so");
    patches (shark);
    rho rhoInf;
    rhoInf {DENSITY};
    CofR (0 0 0);
    writeControl timeStep;
    writeInterval 1;
  }}
  wallYPlus
  {{
    type yPlus;
    libs ("libfieldFunctionObjects.so");
    writeControl writeTime;
  }}
}}""")
    write(case, "system/fvSchemes", """
ddtSchemes { default steadyState; }
gradSchemes { default Gauss linear; grad(U) cellLimited Gauss linear 1; }
divSchemes
{
  default none;
  div(phi,U) bounded Gauss linearUpwind grad(U);
  div(phi,k) bounded Gauss upwind;
  div(phi,omega) bounded Gauss upwind;
  div((nuEff*dev2(T(grad(U))))) Gauss linear;
}
laplacianSchemes { default Gauss linear corrected; }
interpolationSchemes { default linear; }
snGradSchemes { default corrected; }
wallDist { method meshWave; }""")
    write(case, "system/fvSolution", """
solvers
{
  p { solver GAMG; smoother GaussSeidel; tolerance 1e-8; relTol 0.05; }
  pFinal { $p; relTol 0; }
  "(U|k|omega)" { solver smoothSolver; smoother symGaussSeidel; tolerance 1e-8; relTol 0.05; }
}
SIMPLE { nNonOrthogonalCorrectors 1; consistent yes; }
relaxationFactors { fields { p 0.35; } equations { U 0.70; k 0.50; omega 0.50; } }""")
    write(case, "system/decomposeParDict", f"numberOfSubdomains {ranks};\nmethod scotch;")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("case", type=Path)
    parser.add_argument("--speed", type=float, default=0.8)
    parser.add_argument("--refined", action="store_true")
    parser.add_argument("--ranks", type=int, default=1)
    args = parser.parse_args()
    if not math.isfinite(args.speed) or args.speed <= 0 or args.ranks < 1:
        parser.error("Positive speed and rank count are required")
    args.case.mkdir(parents=True)
    mesh(args.case, args.refined)
    fields(args.case, args.speed)
    solver(args.case, args.refined, args.ranks)
    reference = {
        "evidence_status": "exploratory until convergence and mesh independence are demonstrated",
        "length_m": LENGTH,
        "reference_seawater_temperature_deg_C": 20,
        "reference_salinity_g_kg": 35.16504,
        "density_kg_m3": DENSITY,
        "dynamic_viscosity_Pa_s": VISCOSITY,
        "kinematic_viscosity_m2_s": NU,
        "speed_m_s": args.speed,
        "reynolds_number_based_on_length": args.speed * LENGTH / NU,
        "pressure_field": "Multiply p in m^2/s^2 by density for gauge Pa relative to outlet, without hydrostatic head",
        "velocity_field": "Fluid velocity U in m/s in the body-fixed frame",
        "material_basis": "Modern reference saltwater sensitivity case. No geologic or geographic density is inferred",
        "body_model_doi": "https://doi.org/10.26879/1502",
        "density_reference": "https://www.teos-10.org/pubs/gsw/html/gsw_rho.html",
        "viscosity_reference": "https://web.mit.edu/seawater/",
    }
    (args.case / "reference.json").write_text(json.dumps(reference, indent=2) + "\n", encoding="ascii")


if __name__ == "__main__":
    main()
