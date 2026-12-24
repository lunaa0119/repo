// 音效是觀察者的聽覺呈現，不改變物種的感振設定。
export const SOUND_LEVELS = Object.freeze({ rain: 0.20, stone: 0.17, crawl: 0.25 });
export function pulseAudio(pulse,agent,yaw) {
  const dx=pulse.x-agent.x,dz=pulse.z-agent.z,distance=Math.hypot(dx,dz);
  return {pan:Math.sin(Math.atan2(dz,dx)-yaw),gainScale:Math.min(1,pulse.strength??1)/(1+distance*.18)};
}
const urls = {
  // 官方完整串流；不把 Mixkit 原音檔隨原始碼重新散布。
  rain: new URL('https://assets.mixkit.co/active_storage/sfx/1247/1247-preview.mp3'),
  stone: new URL('./assets/audio/stone-dropping-6843.mp3', import.meta.url),
  crawl: new URL('./assets/audio/gravel-93504.mp3', import.meta.url),
};

// 依實際觸手接觸／放石落地時間觸發，每次動作只記一次。
export function createContactTracker() {
  const seen = new WeakSet();
  return world => {
    let count = 0;
    for (const stone of world.stones) {
      const action = stone.grab ?? stone.drop;
      if (!action || seen.has(action)) continue;
      const contactTime = stone.grab ? action.duration * (action.contactFraction??0.42) : action.landTime;
      if (action.age >= contactTime) { seen.add(action); count++; }
    }
    return count;
  };
}

export function soundActivity(world, { paused = false, hidden = false, recording = false } = {}) {
  const blocked = paused || hidden || recording;
  return { blocked, rain: !blocked && world.settings.rain,
    crawl: !blocked && world.agents.some(a => a.phase === 'active' && a.speed > 0) };
}

export function createSoundscape({ onStatus = () => {}, surfaceResponse = false } = {}) {
  const levels = { ...SOUND_LEVELS }, loops = {};
  const contacts = createContactTracker();
  const pulseSeen=new WeakSet();
  let context, stoneBuffer, loading, enabled = false, tap = null, surfaceWetness = 0, surfaceFilter;
  let activity = { blocked: false, rain: false, crawl: false }, previous = '';

  function fail() {
    enabled = false; silence();
    onStatus('音檔載入或播放失敗，請按「開啟聲音」重試。', false);
  }
  function init() {
    if (context) return;
    const AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!AudioContext) throw new Error('此瀏覽器不支援音效');
    context = new AudioContext();
    for (const name of ['rain', 'crawl']) {
      const media = new Audio();
      media.crossOrigin = 'anonymous'; media.src = urls[name].href;
      media.loop = true; media.preload = 'none'; media.volume = 1;
      const gain = context.createGain(); gain.gain.value = 0;
      const source = context.createMediaElementSource(media);
      if (name === 'crawl' && surfaceResponse && context.createBiquadFilter) {
        surfaceFilter = context.createBiquadFilter(); surfaceFilter.type = 'lowpass'; surfaceFilter.Q.value = 0.45;
        surfaceFilter.frequency.value = 6200 - surfaceWetness * 4200;
        source.connect(surfaceFilter).connect(gain).connect(context.destination);
      } else source.connect(gain).connect(context.destination);
      media.addEventListener('error', fail);
      loops[name] = { media, gain };
    }
  }
  function stopTap() {
    if (!tap) return;
    tap.source.stop(); tap = null;
  }
  function silence() {
    previous = '';
    for (const { media, gain } of Object.values(loops)) {
      gain.gain.cancelScheduledValues(context.currentTime);
      gain.gain.setValueAtTime(0, context.currentTime); media.pause();
    }
    stopTap();
  }
  function apply() {
    if (!context) return;
    const key = JSON.stringify([enabled, activity, levels]);
    if (key === previous) return;
    if (!enabled || activity.blocked) { silence(); previous = key; return; }
    previous = key;
    const playing = [];
    for (const [name, { media, gain }] of Object.entries(loops)) {
      // 一個聲道只保留一份循環；個體變多時不疊加音量。
      const target = activity[name] ? levels[name] : 0;
      gain.gain.cancelScheduledValues(context.currentTime);
      gain.gain.setTargetAtTime(target, context.currentTime, name === 'rain' ? 0.25 : 0.08);
      if (media.paused) playing.push(media.play().catch(error => {
        // 載入中切到背景或按靜音造成的中止，不是素材失敗。
        if (enabled && !activity.blocked && error.name !== 'AbortError') fail();
      }));
    }
    return Promise.all(playing);
  }
  return {
    async setEnabled(value) {
      if (!value) { enabled = false; silence(); onStatus('聲音已關閉。', false); return; }
      try {
        init(); enabled = true;
        for (const { media } of Object.values(loops)) if (media.error) media.load();
        // 必須在按鈕點擊內立即恢復，不能等下載完成才建立播放權限。
        const resumed = context.resume();
        const playing = apply();
        onStatus('正在載入聲音…', true);
        loading ??= fetch(urls.stone).then(response => {
          if (!response.ok) throw new Error('敲石音檔載入失敗');
          return response.arrayBuffer();
        }).then(bytes => context.decodeAudioData(bytes)).then(buffer => { stoneBuffer = buffer; })
          .catch(error => { loading = null; throw error; });
        await Promise.all([resumed, loading, playing]);
        if (enabled) onStatus('聲音已開啟；會隨降雨、爬行及取放石頭播放。', true);
      } catch { fail(); }
    },
    setLevel(name, value) {
      if (!(name in levels)) return;
      levels[name] = Math.max(0, Math.min(1, Number(value) || 0));
      if (name === 'stone' && tap) tap.gain.gain.setValueAtTime(levels.stone*tap.gainScale, context.currentTime);
      apply();
    },
    setSurfaceWetness(value) {
      const next = Math.max(0, Math.min(1, Number(value) || 0));
      if (Math.abs(next - surfaceWetness) < 0.015) return;
      surfaceWetness = next;
      surfaceFilter?.frequency.setTargetAtTime(6200 - next * 4200, context.currentTime, 0.3);
    },
    update(world, flags) { activity = soundActivity(world, flags); apply(); },
    step(world) { if (contacts(world)) this.knock(); },
    vibrations(pulses,agent,yaw,time) {
      for(const pulse of pulses) {
        if(pulseSeen.has(pulse)||!['stone','fall'].includes(pulse.kind)) continue;
        pulseSeen.add(pulse);
        if(time-pulse.born<.15) this.knock(pulseAudio(pulse,agent,yaw));
      }
    },
    knock({pan=0,gainScale=1}={}) {
      if (!enabled || activity.blocked || !stoneBuffer || tap || !levels.stone || context.state !== 'running') return;
      const source = context.createBufferSource(), gain = context.createGain();
      source.buffer = stoneBuffer; gain.gain.value = levels.stone*gainScale;
      const panner=context.createStereoPanner?.();
      source.connect(gain);
      if(panner) {panner.pan.value=Math.max(-1,Math.min(1,pan));gain.connect(panner).connect(context.destination);}
      else gain.connect(context.destination);
      const voice = { source, gain, gainScale }; tap = voice;
      source.onended = () => { source.disconnect(); gain.disconnect();panner?.disconnect(); if (tap === voice) tap = null; };
      source.start();
    },
    reset() { stopTap(); },
    dispose() { enabled = false; silence(); context?.close(); },
  };
}
