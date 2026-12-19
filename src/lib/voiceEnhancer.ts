export interface VoiceEnhancerNodes {
  input: AudioNode;
  output: AudioNode;
  updateStrength: (strength: number, enabled: boolean) => void;
  dispose: () => void;
}

/**
 * Builds the Studio Voice Enhancer mastering chain on any AudioContext:
 * High-pass (85Hz rumble cut) -> Presence EQ (+3.5dB @ 3.2kHz) -> Air shelf (+2dB @ 10kHz) -> DynamicsCompressorNode
 */
export function buildVoiceEnhancerChain(
  ctx: BaseAudioContext,
  initialStrength = 70,
  initialEnabled = false
): VoiceEnhancerNodes {
  const input = ctx.createGain();
  const dryGain = ctx.createGain();
  const wetGain = ctx.createGain();
  const output = ctx.createGain();

  const highpass = ctx.createBiquadFilter();
  highpass.type = "highpass";
  highpass.frequency.value = 85;
  highpass.Q.value = 0.707;

  const presence = ctx.createBiquadFilter();
  presence.type = "peaking";
  presence.frequency.value = 3200;
  presence.Q.value = 1.1;
  presence.gain.value = 3.5;

  const air = ctx.createBiquadFilter();
  air.type = "highshelf";
  air.frequency.value = 10000;
  air.gain.value = 2.0;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -20;
  compressor.knee.value = 16;
  compressor.ratio.value = 3.5;
  compressor.attack.value = 0.008;
  compressor.release.value = 0.14;

  const makeup = ctx.createGain();
  makeup.gain.value = 1.25;

  // Dry path
  input.connect(dryGain);
  dryGain.connect(output);

  // Wet mastered path
  input.connect(highpass);
  highpass.connect(presence);
  presence.connect(air);
  air.connect(compressor);
  compressor.connect(makeup);
  makeup.connect(wetGain);
  wetGain.connect(output);

  const updateStrength = (strength: number, enabled: boolean) => {
    const s = enabled ? Math.max(0, Math.min(1, strength / 100)) : 0;
    const now = ctx.currentTime;
    dryGain.gain.setTargetAtTime(1 - s * 0.85, now, 0.02);
    wetGain.gain.setTargetAtTime(s * 0.95, now, 0.02);
    presence.gain.setTargetAtTime(3.5 * Math.max(0.3, s), now, 0.02);
    air.gain.setTargetAtTime(2.0 * Math.max(0.3, s), now, 0.02);
    makeup.gain.setTargetAtTime(1 + 0.35 * s, now, 0.02);
  };

  updateStrength(initialStrength, initialEnabled);

  return {
    input,
    output,
    updateStrength,
    dispose: () => {
      try {
        input.disconnect();
        dryGain.disconnect();
        wetGain.disconnect();
        highpass.disconnect();
        presence.disconnect();
        air.disconnect();
        compressor.disconnect();
        makeup.disconnect();
        output.disconnect();
      } catch {
        // Ignore already-disconnected nodes
      }
    },
  };
}
