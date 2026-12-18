const sound = (() => {
  'use strict';
  let ctx, felt, bass, brush, band, bells, timer;
  let requested = false, soloing = false, step = 0, next = 0;
  const eighth = 30 / 78;
  const scale = [60,62,64,67,69,72,74,76,79,81,84,86];
  const harmony = [
    [41,57,60,64,67], [43,55,59,62,64], [40,55,59,62,67], [45,55,59,60,64],
    [38,53,57,60,64], [43,53,57,59,64], [36,55,59,62,64], [40,55,59,62,67],
    [41,57,60,64,67], [43,57,60,62,65], [40,55,59,62,67], [45,55,60,64,71],
    [38,53,57,60,64], [43,53,57,59,64], [36,55,59,62,64], [36,55,57,62,64]
  ];
  // Each pair marks an eighth-note pickup and its pitch.
  const melody = [
    [1,72, 3,76, 6,74], [0,71, 5,67], [2,67, 3,71, 5,74], [0,72, 6,69],
    [1,64, 4,69, 5,72], [2,74, 5,76, 7,74], [0,67], [4,71, 6,74, 7,76],
    [0,79, 4,76, 7,72], [1,74, 4,69], [1,71, 3,67, 6,74], [0,76, 3,72, 5,69],
    [2,72, 4,69, 7,64], [1,67, 4,69, 6,74], [0,72, 5,67], [2,64]
  ];
  const pitch = n => 440 * 2 ** ((n-69)/12);
  function ready() {
    try {
      if (!ctx || ctx.state === 'closed') {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return false;
        ctx = new Audio();
        const wave = a => ctx.createPeriodicWave(new Float32Array(a.length), Float32Array.from(a));
        felt = wave([0,1,.17,.095,.028,.022,.009]);
        bass = wave([0,1,.32,.11,.034]);
        brush = ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.2),ctx.sampleRate);
        const samples = brush.getChannelData(0);
        for (let i=0; i<samples.length; i++) samples[i] = Math.random()*2-1;
      }
      if (ctx.state !== 'running') ctx.resume().catch(()=>{});
      return true;
    } catch { return false; }
  }
  function channel(fadeTime) {
    const input = ctx.createGain(), out = ctx.createGain(), t = ctx.currentTime;
    input.connect(out);
    for (const [lag, level, side] of [[.172,.095,-.55],[eighth*1.5,.075,.55]]) {
      const delay = ctx.createDelay(), echo = ctx.createGain();
      delay.delayTime.value = lag;
      echo.gain.value = level;
      input.connect(delay).connect(echo);
      if (ctx.createStereoPanner) {
        const pan = ctx.createStereoPanner();
        pan.pan.value = side;
        echo.connect(pan).connect(out);
      } else echo.connect(out);
    }
    out.gain.setValueAtTime(fadeTime ? 0 : 1,t);
    if (fadeTime) out.gain.linearRampToValueAtTime(1,t+fadeTime);
    out.connect(ctx.destination);
    return {input,out,started:t,fadeTime};
  }
  function dim(bus, duration) {
    if (!bus) return;
    const t = ctx.currentTime, gain = bus.out.gain;
    const level = bus.fadeTime ? Math.min(1,(t-bus.started)/bus.fadeTime) : 1;
    gain.cancelScheduledValues(t);
    gain.setValueAtTime(level,t);
    gain.linearRampToValueAtTime(0,t+duration);
    setTimeout(()=>bus.out.disconnect(),duration*1000+100);
  }
  function tone(bus,t,hz,level,decay,wave,attack=.009,bend=0) {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    if (wave) osc.setPeriodicWave(wave);
    osc.frequency.setValueAtTime(hz,t);
    if (bend) osc.frequency.exponentialRampToValueAtTime(bend,t+.095);
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(level,t+attack);
    gain.gain.exponentialRampToValueAtTime(level*.32,t+decay*.24);
    gain.gain.exponentialRampToValueAtTime(.00001,t+decay);
    gain.gain.linearRampToValueAtTime(0,t+decay+.01);
    osc.connect(gain).connect(bus.input);
    osc.start(t);
    osc.stop(t+decay+.02);
  }
  function keys(bus,t,n,v,length,bright=false) {
    const hz = pitch(n);
    tone(bus,t,hz,v,length,felt,bright?.005:.012);
    tone(bus,t,hz*2.004,v*(bright?.26:.1),length*.42);
    if (bright) tone(bus,t,hz*3.013,v*.095,.28);
  }
  function drum(t,hat) {
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = brush;
    filter.type = 'bandpass';
    filter.frequency.value = hat ? 6100 : 1460;
    filter.Q.value = .68;
    const d = hat ? .075 : .18;
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(hat?.008:.019,t+.006);
    gain.gain.exponentialRampToValueAtTime(.00001,t+d);
    src.connect(filter).connect(gain).connect(band.input);
    src.start(t);
    src.stop(t+d);
  }
  function play(i,t) {
    const bar = Math.floor(i/8), beat = i%8, notes = harmony[bar], tune = melody[bar];
    if (!beat || beat === (bar%2 ? 5 : 3)) {
      for (let j=1; j<notes.length; j++) {
        if (!beat || j>=2) keys(band,t+j*.016,notes[j],beat?.017:.03,beat?1.62:3.36);
      }
    }
    if (!beat || beat===4) {
      const n = notes[0]+(beat && bar%3===1 ? 7 : 0);
      tone(band,t,pitch(n),beat?.049:.079,beat?1.35:2.25,bass,.023);
      if (!beat || bar%2) tone(band,t,103,.052,.35,null,.005,48);
    }
    if (bar!==15) {
      if (beat===2 || beat===6) drum(t+.014,false);
      if (beat===1 || beat===5 || (beat===7 && bar%2)) drum(t,true);
    }
    for (let j=0; j<tune.length; j+=2) {
      if (tune[j]===beat) keys(band,t+.028,tune[j+1],beat%2?.043:.052,tune[j+2]===beat+1?.92:2.16);
    }
  }
  function schedule() {
    if (!band) return;
    const t = ctx.currentTime;
    if (next<t) next=t+.024;
    while (next<t+.14) {
      play(step,next+(step%2?.031:0));
      next+=eighth;
      step=(step+1)%(harmony.length*8);
    }
  }
  function begin() {
    if (band || !requested || soloing) return;
    band=channel(.18);
    next=ctx.currentTime+.024;
    schedule();
    timer=setInterval(schedule,60);
  }
  function pause(duration) {
    clearInterval(timer);
    dim(band,duration);
    band=null;
  }
  return {
    start() {
      if (!ready()) return false;
      requested=true;
      begin();
      return true;
    },
    stop() {
      requested=false;
      pause(.046);
      dim(bells,.037);
      bells=null;
    },
    solo(on) {
      soloing=!!on;
      if (soloing) pause(.185);
      else if (requested && ready()) begin();
    },
    chime(index=0) {
      if (!band) return;
      keys(band,ctx.currentTime+.007,scale[5+Math.abs(index|0)%5],.048,1.05,true);
    },
    note(index=0) {
      if (!ready()) return false;
      if (!bells) bells=channel(0);
      const n=scale[Math.max(0,Math.min(11,index|0))];
      keys(bells,ctx.currentTime+.008,n,.114-.002*(n-60),1.95,true);
      return true;
    }
  };
})();
