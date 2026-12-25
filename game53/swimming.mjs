// Three gameplay gaits. Normalized coefficients describe the controls,
// not fossil measurements. A full turn of phase always completes one stroke.
const rigs=[
 {name:'Orcinus',cadence:1,stroke:1,delay:0,bend:1,turn:1,steer:1,roll:1,pitch:1,thrust:1,accelerate:1},
 {name:'Zygophyseter',cadence:.76,stroke:1.14,delay:.79,bend:.78,turn:.79,steer:.71,roll:.82,pitch:.8,thrust:1.06,accelerate:.64},
 {name:'Pseudomacrosqualodelphis',cadence:1.25,stroke:.88,delay:-.52,bend:1.33,turn:1.26,steer:1.29,roll:1.18,pitch:1.26,thrust:.93,accelerate:1.35}
];
export const gait=s=>rigs[s.species]||rigs[0];
