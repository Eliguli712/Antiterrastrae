// The display filter leaves unfiltered ray accumulation intact.
export function installRayDenoiser(material) {
  const anchor = 'return linearToOutputTexel( res );';
  if (!material.fragmentShader.includes(anchor)) return undefined;

  material.uniforms.denoiseStrength = {value: 0.5};
  material.fragmentShader = material.fragmentShader
    .replace('uniform float opacity;', 'uniform float opacity;\nuniform float denoiseStrength;')
    .replace(anchor, `
      vec4 center = linearToOutputTexel( res );
      ivec2 last = textureSize( map, 0 ) - 1;
      vec4 total = center;
      float weights = 1.0;
      for ( int i = 0; i < 4; i++ ) {
        ivec2 offset = i < 2 ? ivec2( 2 * i - 1, 0 ) : ivec2( 0, 2 * i - 5 );
        vec4 sampleColour = texelFetch( map, clamp( px + offset, ivec2( 0 ), last ), lod );
        #if defined( TONE_MAPPING )
        sampleColour.rgb = toneMapping( sampleColour.rgb );
        #endif
        sampleColour = linearToOutputTexel( sampleColour );
        // Colour and coverage gates retain thin ribs and section silhouettes.
        vec3 edge = sampleColour.rgb - center.rgb;
        float weight = exp( -9.0 * dot( edge, edge ) )
          * smoothstep( 0.8, 1.0, 1.0 - abs( sampleColour.a - center.a ) );
        total += sampleColour * weight;
        weights += weight;
      }
      return vec4( mix( center.rgb, total.rgb / weights, denoiseStrength ), center.a );
    `);
  material.needsUpdate = true;
  return samples => {
    material.uniforms.denoiseStrength.value = Math.max(0.16, 0.58 - samples * 0.014);
  };
}
