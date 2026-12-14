// Display anchors in the Merdith et al. plate model (anchor plate 0).
// The paper describes basin margins in §6.1.2 and shows regional context in
// Figures 14 and 18. These positions label the open side of those margins.
// Mirovoi follows the reconstructed centroid of the model's plate 98043.
// Adamastor starts at the paper's ~650 Ma Damara subduction constraint.
// The other stations use the reconstructed neighbouring cratons and source
// topology features, including "Mozambique Belt", "Mawson sea transform",
// "Australia-Laurentia spreading", and "Damara-Lufilian-Zambezi SZ?".
// Source: https://doi.org/10.1016/j.earscirev.2020.103477
// Plate geometry and rotations: https://doi.org/10.5281/zenodo.13382092
// Positions are [Ma, longitude, latitude] in geographic degrees.
export const cryogenianBasins = [
  {name: 0, older: 690, younger: 635, positions: [
    [635, 150, 23], [640, 151, 25], [650, 149, 28],
    [660, 147, 29], [675, 136, 28], [690, 125, 25],
  ]},
  {name: 2, older: 690, younger: 635, positions: [
    [635, -32.1, -16.7], [640, -34.1, -17.3], [650, -37.8, -18.7],
    [660, -34.4, -16.6], [675, -39.4, -18.2], [690, -45.9, -21.8],
  ]},
  {name: 3, older: 690, younger: 635, positions: [
    [635, 57, -3], [640, 54, -1], [650, 51, 0],
    [660, 48, 3], [675, 42, 4], [690, 37, 5],
  ]},
  {name: 4, older: 650, younger: 635, positions: [
    [635, 86, -46], [640, 84, -45], [650, 80, -43],
  ]},
  {name: 6, older: 690, younger: 635, positions: [
    [635, 87, 15], [640, 85, 16], [650, 86, 18],
    [660, 85, 19], [675, 70, 19], [680, 67, 17],
    [685, 64, 15], [690, 60, 15],
  ]},
];
