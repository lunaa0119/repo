import {INTRO_SAMPLE_SECONDS} from './intro-timeline.mjs?v=20261224-release1';
export const WORLD_ENTRY='./exploration.html?mode=practice&from=intro';
export function experienceFrame(seconds,journey=false) {
  const duration=INTRO_SAMPLE_SECONDS+(journey?4:0),time=Math.max(0,Math.min(duration,Number.isFinite(seconds)?seconds:0));
  const t=Math.max(0,Math.min(1,(time-INTRO_SAMPLE_SECONDS)/1.2));
  return {duration,time,timeCard:journey?t*t*(3-2*t):0,complete:time>=duration};
}
