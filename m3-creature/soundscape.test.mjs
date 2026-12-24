import test from 'node:test';
import assert from 'node:assert/strict';
import { createContactTracker, soundActivity, createSoundscape,pulseAudio } from './soundscape.mjs';
import { createWorld, createScenario, stepWorld } from './ecosystem.mjs';

test('觸手首次接觸與落地各響一次，完成取石時不重播', () => {
  const track = createContactTracker();
  const stone = { grab: { age: 0, duration: 1.65 } }, world = { stones: [stone] };
  assert.equal(track(world), 0);
  stone.grab.age = 0.7;
  assert.equal(track(world), 1);
  assert.equal(track(world), 0);
  stone.grab.age = 1.64;
  assert.equal(track(world), 0);
  stone.grab = null;
  stone.drop = { age: 1.14, landTime: 1.15 };
  assert.equal(track(world), 0);
  stone.drop.age = 1.16;
  assert.equal(track(world), 1);
  assert.equal(track(world), 0);
});

test('休眠停止爬行聲，降雨可獨立播放；暫停、隱藏、錄影全部靜音', () => {
  const world = createScenario('dry');
  assert.deepEqual(soundActivity(world), { blocked: false, rain: false, crawl: false });
  world.settings.rain = true;
  assert.deepEqual(soundActivity(world), { blocked: false, rain: true, crawl: false });
  for (const flag of ['paused', 'hidden', 'recording']) {
    assert.deepEqual(soundActivity(world, { [flag]: true }), { blocked: true, rain: false, crawl: false });
  }
  const active = createWorld(); stepWorld(active, 1 / 60);
  assert.equal(soundActivity(active).crawl, true);
});

test('真實模擬會產生取放石聲，重建世界不會補播舊事件', () => {
  const world = createWorld(), track = createContactTracker();
  let contacts = 0;
  for (let i = 0; i < 60 * 80; i++) { stepWorld(world, 1 / 60); contacts += track(world); }
  assert.ok(contacts > 0);
  assert.equal(track(createWorld()), 0);
});

test('實際聲道預設增益、靜音與防止敲擊疊音', async () => {
  const originals = { Audio: globalThis.Audio, AudioContext: globalThis.AudioContext, fetch: globalThis.fetch };
  const gains = [], media = [], sources = [], filters = [],panners=[];
  function node() { return { connect() { return this; }, disconnect() {} }; }
  class Context {
    state = 'running'; currentTime = 0; destination = {};
    createGain() {
      const result = { ...node(), gain: { value: 0, cancelScheduledValues() {},
        setValueAtTime(v) { this.value = v; }, setTargetAtTime(v) { this.value = v; } } };
      gains.push(result); return result;
    }
    createMediaElementSource() { return node(); }
    createStereoPanner() {const result={...node(),pan:{value:0}};panners.push(result);return result;}
    createBiquadFilter() {
      const result = { ...node(), Q: { value: 0 }, frequency: { value: 0,
        setTargetAtTime(v) { this.value = v; } } };
      filters.push(result); return result;
    }
    createBufferSource() {
      const result = { ...node(), start() {}, stop() { this.onended?.(); } }; sources.push(result); return result;
    }
    resume() { return Promise.resolve(); }
    decodeAudioData() { return Promise.resolve({}); }
    close() {}
  }
  globalThis.AudioContext = Context;
  globalThis.Audio = class {
    paused = true;
    constructor() { media.push(this); }
    addEventListener() {}
    play() { this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; }
  };
  globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) });
  const sound = createSoundscape({ surfaceResponse: true });
  try {
    const world = createWorld(); world.settings.rain = true; stepWorld(world, 1 / 60);
    sound.update(world);
    assert.equal(gains.length, 0); // 未按開啟前不建立播放器。
    await sound.setEnabled(true);
    assert.equal(gains[0].gain.value, 0.20);
    assert.equal(gains[1].gain.value, 0.25);
    assert.equal(filters.length, 1); assert.equal(filters[0].frequency.value, 6200);
    sound.setSurfaceWetness(1);
    assert.equal(filters[0].frequency.value, 2000); assert.equal(gains[1].gain.value, 0.25);
    sound.knock(); sound.knock();
    assert.equal(sources.length, 1);
    assert.equal(gains[2].gain.value, 0.17);
    assert.equal(panners[0].pan.value,0);sources[0].onended();
    sound.knock({pan:-.8,gainScale:.5});assert.equal(panners[1].pan.value,-.8);assert.equal(gains[3].gain.value,.085);
    sound.update(world, { hidden: true });
    assert.ok(media.every(m => m.paused));
    assert.equal(gains[0].gain.value, 0);
    assert.equal(gains[1].gain.value, 0);
    sound.knock(); assert.equal(sources.length, 2);
    sound.update(world); assert.ok(media.every(m => !m.paused));
    await sound.setEnabled(false);
    assert.ok(media.every(m => m.paused));
  } finally { sound.dispose(); Object.assign(globalThis, originals); }
});

test('事件聲道與來源左右一致，遠處較輕且不超過敲石預設音量',()=>{
  const a={x:0,z:0},left=pulseAudio({x:0,z:-2,strength:.8},a,0),right=pulseAudio({x:0,z:2,strength:.8},a,0);
  assert.equal(left.pan,-1);assert.equal(right.pan,1);
  assert.ok(pulseAudio({x:0,z:8,strength:.8},a,0).gainScale<right.gainScale);
  assert.ok(right.gainScale<=1);
});
