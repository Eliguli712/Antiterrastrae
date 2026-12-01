CetaceanPhylogeny public atlas data and matrices
Snapshot commit: e5ee463f370b99508decfc2260c5c896dafc2f14
Atlas: https://liveorca.com/CetaceanPhylogeny/atlas
GitHub: https://github.com/Eliguli712/Antiterrastrae/tree/main/CetaceanPhylogeny

The JSON and Newick files are exact copies from the atlas snapshot. JSON sources,
taxon coverage, phylogeny definitions, and attributions remain attached. The
original cetacean trees use the Lloyd & Slater metatree and Dryad files:
https://doi.org/10.1093/sysbio/syab002
https://doi.org/10.5061/dryad.vq83bk3qf
Occurrence profiles use the Paleobiology Database where specified in source metadata:
https://paleobiodb.org/

Pearson CSV: each row in the companion inputs is one fossil species with two
numeric source-occurrence age bounds and a positive database occurrence count.
There are 520 complete cases in every matrix cell. Ages are Ma.
The span is oldest minus youngest and is mathematically dependent on those
two fields. The covered bounds are not biological origination or extinction.
This is a descriptive calculation on published atlas records, not a causal,
sampling-corrected or phylogenetically corrected estimate.

JC69 CSV: d = 0.10 expected substitutions per site, equal stationary frequencies
and equal substitution rates. Rows are starting bases and columns are ending
bases. Off-diagonal P = (1 - exp(-4d/3))/4; diagonal P = 1 - 3 off-diagonal.
The model has no estimated whale DNA or conversion from geological Ma to d.
