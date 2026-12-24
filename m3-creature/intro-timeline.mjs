export const INTRO_SAMPLE_SECONDS=14;
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>{const p=clamp(t);return p*p*(3-2*p);};
export function introFrame(seconds,reducedMotion=false) {
  const t=Math.max(0,Math.min(INTRO_SAMPLE_SECONDS,Number.isFinite(seconds)?seconds:0));
  const lookUp=ease((t-2)/1.3),walk=1-ease((t-1.8)/1),approach=clamp((t-2.4)/3),travel=approach*approach;
  const dust=ease((t-7)/.45),surge=ease((t-7)/2.2),fall=ease((t-10.1)/1.5),black=ease((t-11.2)/1.6);
  const shake=surge*(1-fall)*(1-black),flash=ease((t-5.45)/.12)*(1-ease((t-5.57)/.6))*.72;
  return {time:t,meteor:ease(approach/.18)*(1-ease((t-5.3)/.3)),glow:ease(approach)*.4*(1-dust),
    stage:t<2.4?'walk':t<5.45?'meteor':t<7?'impact':t<10.1?'wave':t<12.8?'fall':'black',
    dust,flash,black,rotation:reducedMotion?0:-18*fall,
    scale:reducedMotion?1.04:1.04+.04*ease(t/3)+lookUp*.025+.07*surge+.55*fall,
    x:reducedMotion?0:Math.sin(t*2.3)*.15*walk+Math.sin(t*23)*.48*shake,
    y:reducedMotion?0:Math.sin(t*4.6)*.18*walk+lookUp*2.4-8*fall+Math.cos(t*29)*.3*shake,
    meteorScale:reducedMotion?.72:.28+.44*travel,
    meteorX:reducedMotion?-4:18-22*travel,
    meteorY:reducedMotion?-12:-28+16*travel};
}
