const buffers = new Map();
let context;
let beadBuffer;

async function runningContext() {
  context ??= new (window.AudioContext || window.webkitAudioContext)();
  if (context.state !== 'running') await context.resume();
  return context;
}

export async function playBeadTap(level = 1) {
  if (level <= 0) return;
  const audio = await runningContext();
  if (!beadBuffer) {
    beadBuffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * .065), audio.sampleRate);
    const samples = beadBuffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) {
      const t = i / audio.sampleRate;
      const tone = Math.sin(2 * Math.PI * (720 * t - 3300 * t * t));
      const grain = (Math.random() * 2 - 1) * Math.exp(-t * 270);
      samples[i] = (tone * .07 * Math.exp(-t * 105) + grain * .025) * Math.min(t / .002, 1);
    }
  }
  const tap = audio.createBufferSource();
  tap.buffer = beadBuffer;
  const volume = audio.createGain();
  volume.gain.value = level;
  tap.connect(volume).connect(audio.destination);
  tap.onended = () => {
    tap.disconnect();
    volume.disconnect();
  };
  tap.start();
}

export async function prepareSound(name) {
  await runningContext();
  if (!buffers.has(name)) {
    const loading = fetch('/tu-tap/am-thanh/' + name + '-v1.mp3').then(response => {
      if (!response.ok) throw new Error('Audio unavailable');
      return response.arrayBuffer();
    }).then(bytes => context.decodeAudioData(bytes)).catch(error => {
      buffers.delete(name);
      throw error;
    });
    buffers.set(name, loading);
  }
  return buffers.get(name);
}

export async function playSound(name, signal) {
  return playPreparedSound(await prepareSound(name), signal);
}

export function playPreparedSound(buffer, signal) {
  if (signal?.aborted) return Promise.resolve(false);
  const audio = context.createBufferSource();
  audio.buffer = buffer;
  const volume = context.createGain();
  volume.gain.value = .52;
  audio.connect(volume).connect(context.destination);
  const abort = () => audio.stop();
  const cleanup = () => {
    signal?.removeEventListener('abort', abort);
    audio.disconnect();
    volume.disconnect();
  };
  try { audio.start(); }
  catch (error) {
    cleanup();
    throw error;
  }
  signal?.addEventListener('abort', abort, { once: true });
  return new Promise(resolve => {
    audio.onended = () => {
      cleanup();
      resolve(!signal?.aborted);
    };
  });
}
