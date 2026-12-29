// Ada's voice — ElevenLabs text-to-speech.
//
// The voice is "Sade" (female · West African · soft, calm), the canonical voice
// across the Agodi portfolio. Her voice ID is NOT hard-coded here: ElevenLabs
// voice ids are account-specific, so it comes from the environment. Without
// both variables the voice is simply off — nothing is faked and no other voice
// is silently substituted.
//
//   ELEVENLABS_API_KEY   from elevenlabs.io → Profile → API key
//   ELEVENLABS_VOICE_ID  from the Voice Library entry for Sade
//
export const VOICE = {
  name: 'Sade',
  description: 'Female · West African · soft, calm',
  /** Locked portfolio settings — the same across every Agodi product. */
  settings: {
    stability: 0.6,
    similarity_boost: 0.75,
    style: 0.25,
    use_speaker_boost: true,
  },
} as const;

/** Multilingual so she can speak all five SchoolID locales in one voice. */
export const VOICE_MODEL = process.env.ELEVENLABS_MODEL_ID || 'eleven_multilingual_v2';

export function isVoiceConfigured(): boolean {
  return Boolean(process.env.ELEVENLABS_API_KEY && process.env.ELEVENLABS_VOICE_ID);
}

/** Which half of the configuration is missing — for a useful error message. */
export function voiceConfigGap(): string | null {
  const missing: string[] = [];
  if (!process.env.ELEVENLABS_API_KEY) missing.push('ELEVENLABS_API_KEY');
  if (!process.env.ELEVENLABS_VOICE_ID) missing.push('ELEVENLABS_VOICE_ID');
  return missing.length ? missing.join(' and ') : null;
}
