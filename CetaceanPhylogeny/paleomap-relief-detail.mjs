const earthRadiusMetres = 6371008.8;
export const relativeReliefScale = exaggeration => exaggeration / earthRadiusMetres;

// This is pixel coverage for the display. A same-sign source footprint
// keeps a solid color, including the zero-elevation dry boundary.
export function dryPixelCoverage(height, derivative, low, high) {
 if (low >= 0 || high < 0 || derivative <= .00002) return Number(height >= 0);
 const coverage = Math.min(1, Math.max(0, .5 + height / derivative));
 return coverage * coverage * (3 - 2 * coverage);
}

export const reliefCoverageGLSL = `
float dryPixelCoverage(float height, float derivative, vec2 bounds) {
 if (bounds.x >= 0. || bounds.y < 0. || derivative <= .00002) return step(0.,height);
 return smoothstep(-.5*derivative,.5*derivative,height);
}
`;
