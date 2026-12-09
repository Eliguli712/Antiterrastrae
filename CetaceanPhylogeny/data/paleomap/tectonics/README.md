# Cenozoic plate topology snapshots

Müller et al. (2019), *A Global Plate Model Including Lithospheric Deformation Along Major Rifts and Orogens Since the Triassic*. [Tectonics, DOI 10.1029/2018TC005462](https://doi.org/10.1029/2018TC005462). The [EarthByte GPlates data page](https://www.earthbyte.org/gplates-2-3-software-and-data-sets/) carries its data attribution and CC BY 3.0 notice.

The GPlates Web Service publishes [boundary](https://gwsdoc.gplates.org/topology/topological-plate-boundaries/) and [closed-polygon](https://gwsdoc.gplates.org/topology/topological-plate-polygons/) results for the model key `Muller2019`. This cache samples 0 to 55 Ma at 5 Ma intervals. The display groups line features by source type, rounds coordinates to four decimal places, and derives named plate label positions from selected closed polygons. Label grouping by predominantly continental or oceanic crust is a display aid. The original published model and topology endpoints provide the underlying features.

The topological reconstruction is independent of the PALEOMAP terrain and fossil coordinate reconstruction. The viewer uses the closest published plate snapshot without interpolating across topology changes.

To regenerate from the service, run `python3 CetaceanPhylogeny/scripts/build-paleomap-tectonics.py` from the project root.
