// One lighting rig shared by direct illumination, reflections and mist.
// Scene-space sun altitude ~26 degrees produces long woodland shadows.
export const FOREST_LIGHT=Object.freeze({
  sun:Object.freeze({x:24,y:14,z:-16}),
  sunColour:'#fff0db',sunIntensity:3.4,rainIntensity:1.35,
  skyColour:'#dce1ed',groundColour:'#53505a',hemisphere:.92,fill:.34,exposure:1.10,
  fogColour:'#73717f',rainFog:'#69737f',dryFog:'#807780',
  fogDensity:.059,rainDensity:.085,dryDensity:.053,
  shadowWidth:36,shadowFar:85,
  shaftStrength:.16,rainShaftStrength:.035,dryShaftStrength:.19,
});
