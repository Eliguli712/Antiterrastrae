# CetaceanPhylogeny

A source-grounded evolutionary atlas of fossil and living cetaceans by Eliguli Han. Interface and curated taxon profiles are available in English, German and Greek.

## Explore

- Radial and rectangular layouts of the same published topology.
- Continuous cursor-anchored scroll/pinch zoom, drag-to-pan, keyboard navigation and reset.
- Click or hold a terminal/branch to inspect membership, model age, fossil occurrence, citations and nearby source-tree taxa.
- Nine independent source-tree views; 795 distinct source labels; 26 curated species/revision profiles.
- Dated median trees, original polytomies, separate fossil occurrence ranges and source-specific 2026 updates.
- Search, lineage filters, branch focus, shareable views, Newick/CSV/SVG export, and source PDF downloads.

## Data integrity

The Lloyd & Slater (2021) source trees are preserved independently at Safe, Risky and maximum-coverage levels. The artificial `allzero` rooting terminal is omitted from interactive biological tip counts and retained in the downloadable original Newick. The broad median time tree has 719 terminals; the broad strict consensus has 766 biological labels.

Marx et al. (2026) basilosaurid comparisons retain 33 OTUs and separate full-morphology (101 characters; 8 MPTs) and cranial (78 characters; 6 MPTs) consensuses. The Kimura & Hasegawa (2026) physeteroid comparison has 39 OTUs and 59 characters; its strict consensus was recomputed from 154,092 supplied MPTs. Multifurcations remain visible.

Species descriptions added after a source snapshot are cited in the catalogue. Their presence in a catalogue does not create a new branch in an older published tree. Fossil ranges are occurrence intervals, not divergence confidence intervals. Source-tree labels can include specimens, higher taxa, indeterminate identifications and historical combinations.

The supplied 24-page Lloyd & Slater supplement is included unchanged. A copy of the source ProjectBlackFish license is included with the downloads. Scientific data and supplemental materials retain their original rights; generated interface code is MIT licensed.

## Run and verify

The app is static: serve `dist/` with an ordinary HTTP server. No build, server secrets, account or external JavaScript dependency is required. `atlas.html` preserves relative asset scope on hosts that strip trailing slashes.

```sh
npm test
```

The data builder accepts the retained reconstruction kit, the curated research JSON, and the source supplement as explicit paths:

```sh
python scripts/build-data.py --inputs /path/to/Cetacean_Tree_Reconstruction --research content/taxon-research.json --supplement /path/to/supplement.pdf
```

Tests cover terminal counts, source hashes, layout membership, dating monotonicity, proximity, preserved polytomies, focused exports, localization and source assets.

## Principal sources

- Lloyd & Slater 2021: https://doi.org/10.1093/sysbio/syab002 ; data https://doi.org/10.5061/dryad.vq83bk3qf
- Marx et al. 2026: https://doi.org/10.1080/02724634.2026.2701156
- Kimura & Hasegawa 2026: https://doi.org/10.1080/02724634.2026.2702084
- Antar et al. 2023: https://doi.org/10.1038/s42003-023-04986-w
- Martínez-Cáceres et al. 2017: https://doi.org/10.5252/g2017n1a1
- Lambert et al. 2017: https://doi.org/10.1111/zoj.12456
- Benites-Palomino et al. 2026: https://doi.org/10.1038/s42003-026-11074-2

Individual catalogue entries retain their own primary-paper DOI and dating provenance.

## Evolution playback and relationships (December 2026)

Both layouts support root-to-tip playback, Birth and Birth + extinction modes, pause, restart, scrubbing and speed control. Radial playback optionally follows recent branches by a shortest-path rotation. Living-crown lighting is off by default. Rank labels, flash events, progressive fading, sampled diversity counts, global ICS chronostratigraphy and regional fossil-bearing collection intervals are available.

The 802-name profile layer links 701 names to PBDB taxonomy and 507 to formation-bearing occurrence records. Database classifications remain distinct from the selected published topology; collection-age envelopes are not formation-duration estimates. Locality details retain collection identifiers and primary references. Unknown fields stay explicit. Source-tree historical names and counts are retained.

Single-reference and pairwise tools display source-tree nearest taxa, MRCA, path distance and polytomies. Distances on dated trees are path durations, not genetic distances. Undated source trees animate topological steps and provide no fabricated Ma calibration. User-defined positions are local, dashed hypotheses anchored to an observed source node; they preserve the published topology and can be exported as JSON.

Extinction categories distinguish independently cited evidence (explicit), last occurrences/source endpoints (implicit), and uncertain endpoints. Biological extinction dates are not inferred directly from last fossil occurrences. A 2026 SMM status note flags the possibly extinct baiji. Fourteen referenced scientific image plates provide illustrated examples.

Data sources: https://paleobiodb.org/data1.2/ ; https://stratigraphy.org/chart/ ; https://github.com/i-c-stratigraphy/chart/blob/main/chart.ttl ; https://marinemammalscience.org/science-and-publications/list-marine-mammal-species-subspecies/ . Snapshot 2026-12-01; source calibration and copyrights are retained.
