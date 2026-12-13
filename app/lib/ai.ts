/**
 * Free, in-browser AI for auto captions and text to speech.
 *
 * Both models run on the visitor's own device through Transformers.js, so
 * IgweCut needs no API key, no credits and no server for these features.
 * The model weights download from Hugging Face the first time each tool
 * is used, then the browser caches them.
 */

export type AiProgress = (message: string) => void;

interface CaptionChunk {
  text: string;
  startMs: number;
  endMs: number;
}

type PipelineFn = (input: unknown, options?: Record<string, unknown>) => Promise<unknown>;

let transcriberPromise: Promise<PipelineFn> | null = null;
let synthesizerPromise: Promise<PipelineFn> | null = null;

async function loadTransformers() {
  // Dynamic import: this code (and the ONNX runtime) only downloads when
  // someone first opens an AI tool, not with the editor itself.
  return import('@huggingface/transformers') as unknown as Promise<{
    pipeline: (task: string, model: string, options?: Record<string, unknown>) => Promise<PipelineFn>;
    env: { allowLocalModels: boolean; useBrowserCache: boolean };
  }>;
}

function progressReporter(onProgress: AiProgress, label: string) {
  let last = -1;
  return (event: { status?: string; progress?: number; file?: string }) => {
    if (event.status === 'progress' && typeof event.progress === 'number') {
      const pct = Math.round(event.progress);
      if (pct !== last && pct % 5 === 0) {
        last = pct;
        onProgress(`${label} model downloading… ${pct}% (first time only)`);
      }
    } else if (event.status === 'ready') {
      onProgress(`${label} model ready.`);
    }
  };
}

async function getTranscriber(onProgress: AiProgress): Promise<PipelineFn> {
  if (!transcriberPromise) {
    transcriberPromise = (async () => {
      const { pipeline, env } = await loadTransformers();
      env.allowLocalModels = false;
      env.useBrowserCache = true;
      onProgress('Loading the captions model…');
      return pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny.en', {
        dtype: 'q8',
        progress_callback: progressReporter(onProgress, 'Captions'),
      });
    })().catch((error) => {
      transcriberPromise = null;
      throw error;
    });
  }
  return transcriberPromise;
}

async function getSynthesizer(onProgress: AiProgress): Promise<PipelineFn> {
  if (!synthesizerPromise) {
    synthesizerPromise = (async () => {
      const { pipeline, env } = await loadTransformers();
      env.allowLocalModels = false;
      env.useBrowserCache = true;
      onProgress('Loading the speech model…');
      return pipeline('text-to-speech', 'Xenova/speecht5_tts', {
        // q4f16 keeps the first download near 110 MB; the 8-bit build garbles speech.
        dtype: 'q4f16',
        progress_callback: progressReporter(onProgress, 'Speech'),
      });
    })().catch((error) => {
      synthesizerPromise = null;
      throw error;
    });
  }
  return synthesizerPromise;
}

/** Decode any audio/video file to 16 kHz mono samples, optionally trimmed. */
export async function decodeMono16k(blob: Blob, startMs = 0, endMs?: number): Promise<Float32Array> {
  const bytes = await blob.arrayBuffer();
  const decodeContext = new AudioContext();
  let decoded: AudioBuffer;
  try {
    decoded = await decodeContext.decodeAudioData(bytes);
  } catch {
    throw new Error('The speech in this file could not be read. Try an MP4, WebM, MP3 or WAV file.');
  } finally {
    void decodeContext.close().catch(() => undefined);
  }

  const startSec = Math.max(0, startMs / 1000);
  const endSec = Math.min(decoded.duration, endMs === undefined ? decoded.duration : endMs / 1000);
  if (endSec - startSec < 0.25) throw new Error('That clip is too short to caption.');

  const frames = Math.ceil((endSec - startSec) * 16000);
  const offline = new OfflineAudioContext(1, frames, 16000);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start(0, startSec, endSec - startSec);
  const rendered = await offline.startRendering();
  return rendered.getChannelData(0).slice();
}

/**
 * Transcribe one clip's speech into timed caption chunks.
 * Times are relative to the start of the trimmed clip audio.
 */
export async function transcribeClip(
  blob: Blob,
  clip: { inMs: number; outMs: number },
  onProgress: AiProgress,
): Promise<CaptionChunk[]> {
  onProgress('Reading the clip audio…');
  const samples = await decodeMono16k(blob, clip.inMs, clip.outMs);
  const transcriber = await getTranscriber(onProgress);
  onProgress('Listening and writing captions… this can take a little while on a long clip.');
  const output = (await transcriber(samples, {
    return_timestamps: true,
    chunk_length_s: 30,
    stride_length_s: 5,
  })) as { text?: string; chunks?: { text: string; timestamp: [number, number | null] }[] };

  const durationMs = clip.outMs - clip.inMs;
  const chunks = (output.chunks ?? [])
    .map((chunk) => ({
      text: chunk.text.trim(),
      startMs: Math.max(0, Math.round((chunk.timestamp[0] ?? 0) * 1000)),
      endMs: Math.min(durationMs, Math.round((chunk.timestamp[1] ?? durationMs / 1000) * 1000)),
    }))
    .filter((chunk) => chunk.text.length > 0 && chunk.endMs > chunk.startMs);

  if (chunks.length === 0 && output.text?.trim()) {
    return [{ text: output.text.trim(), startMs: 0, endMs: durationMs }];
  }
  return splitLongCaptions(chunks);
}

/** Keep each caption short enough to read at a glance. */
function splitLongCaptions(chunks: CaptionChunk[]): CaptionChunk[] {
  const result: CaptionChunk[] = [];
  for (const chunk of chunks) {
    const words = chunk.text.split(/\s+/).filter(Boolean);
    if (words.length <= 9) {
      result.push(chunk);
      continue;
    }
    const groups: string[][] = [];
    for (let i = 0; i < words.length; i += 7) groups.push(words.slice(i, i + 7));
    const span = chunk.endMs - chunk.startMs;
    groups.forEach((group, index) => {
      result.push({
        text: group.join(' '),
        startMs: Math.round(chunk.startMs + (span * index) / groups.length),
        endMs: Math.round(chunk.startMs + (span * (index + 1)) / groups.length),
      });
    });
  }
  return result;
}

const SPEAKER_EMBEDDINGS =
  'https://huggingface.co/datasets/Xenova/transformers.js-docs/resolve/main/speaker_embeddings.bin';

/** Turn typed words into a WAV file the editor can place on the timeline. */
export async function synthesizeSpeech(text: string, onProgress: AiProgress): Promise<File> {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (!clean) throw new Error('Type the words first.');
  if (clean.length > 1200) throw new Error('Keep it under 1,200 characters, or split it into two pieces.');

  const synthesizer = await getSynthesizer(onProgress);
  // SpeechT5 sounds best on a sentence or two at a time.
  const sentences = clean.match(/[^.!?]+[.!?]+|[^.!?]+$/g)?.map((s) => s.trim()).filter(Boolean) ?? [clean];
  const pieces: string[] = [];
  for (const sentence of sentences) {
    if (sentence.length <= 220) pieces.push(sentence);
    else {
      const words = sentence.split(' ');
      let piece = '';
      for (const word of words) {
        if ((piece + ' ' + word).trim().length > 220 && piece) {
          pieces.push(piece);
          piece = word;
        } else piece = (piece + ' ' + word).trim();
      }
      if (piece) pieces.push(piece);
    }
  }

  const waves: Float32Array[] = [];
  let sampleRate = 16000;
  for (let i = 0; i < pieces.length; i += 1) {
    onProgress(pieces.length > 1 ? `Speaking part ${i + 1} of ${pieces.length}…` : 'Speaking your words…');
    const output = (await synthesizer(pieces[i], { speaker_embeddings: SPEAKER_EMBEDDINGS })) as {
      audio: Float32Array;
      sampling_rate: number;
    };
    sampleRate = output.sampling_rate || 16000;
    waves.push(output.audio);
    if (i < pieces.length - 1) waves.push(new Float32Array(Math.round(sampleRate * 0.22)));
  }

  const total = waves.reduce((sum, wave) => sum + wave.length, 0);
  const joined = new Float32Array(total);
  let offset = 0;
  for (const wave of waves) {
    joined.set(wave, offset);
    offset += wave.length;
  }
  const wav = encodeWav(joined, sampleRate);
  const name = `Speech - ${clean.slice(0, 36).replace(/[^\w ]+/g, '').trim() || 'voice'}.wav`;
  return new File([wav], name, { type: 'audio/wav' });
}

/** Encode mono float samples as a 16-bit PCM WAV blob. */
export function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeText = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeText(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeText(8, 'WAVE');
  writeText(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeText(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i += 1) {
    const sample = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}
