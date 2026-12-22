import type { PlaybookEntry } from '../types/playbook';

// Contract seed — Task 14 (ow-deepseek) replaces this file with all 8 researched beginner Playbooks.
export const PLAYBOOKS: PlaybookEntry[] = [
  {
    slug: 'offline-meeting-transcripts',
    title: 'Transcribe Meetings & Voice Memos Offline',
    shortTitle: 'Transcribe Audio',
    hook: 'Turn any meeting, lecture, or voice memo into accurate text on airplane mode.',
    replacesTools: ['Otter.ai', 'Rev', 'Descript'],
    monthlySavings: '$17–$20/mo',
    runsOnAlmostAnything: true,
    hardwareFloorLabel: 'Almost any laptop (~2 GB RAM)',
    setupMinutes: 3,
    difficulty: 'Beginner',
    icon: 'mic',
    primaryModelSlug: 'whisper-large-v3-turbo',
    fallbackModelSlug: 'whisper-large-v3-turbo',
    bestGuiApp: {
      name: 'MacWhisper / Vibe',
      url: 'https://thewh1teagle.github.io/vibe/',
      platforms: 'macOS, Windows, Linux',
      note: 'Drag and drop any MP3, M4A, or MP4 file — zero terminal required.',
    },
    quickCli: {
      label: 'faster-whisper CLI',
      installCmd: 'pip install faster-whisper',
      runCmd: 'python3 -c "from faster_whisper import WhisperModel; m = WhisperModel(\'large-v3-turbo\'); print(\' \'.join(s.text for s in m.transcribe(\'meeting.mp3\')[0]))"',
    },
    steps: [
      {
        title: 'Install MacWhisper (Mac) or Vibe (Windows/Linux)',
        detail: 'Both are free desktop apps powered by open-weights Whisper.',
      },
      {
        title: 'Pick "Large v3 Turbo" inside the app',
        detail: 'Downloads once (~1.5 GB) and runs completely offline forever.',
      },
      {
        title: 'Drop in your recording',
        detail: 'Get a clean, timestamped transcript in minutes — nothing leaves your laptop.',
      },
    ],
    realWorldExamples: [
      'Transcribe a 1-hour lecture or client call privately on a flight',
      'Turn messy iPhone voice memos into searchable notes',
      'Generate SRT subtitles for YouTube videos in 99 languages',
    ],
    relatedGuideSlug: 'choosing-a-runtime',
    tags: ['whisper', 'transcript', 'transcription', 'meeting', 'audio', 'voice memo', 'otter', 'subtitles', 'lecture', 'podcast'],
  },
  {
    slug: 'natural-local-audiobooks',
    title: 'Turn Articles & Books into Natural Audio',
    shortTitle: 'Natural Voice & TTS',
    hook: 'Read any article, PDF, or ebook aloud with a studio-quality human voice for $0.',
    replacesTools: ['ElevenLabs', 'Speechify'],
    monthlySavings: '$11–$22/mo',
    runsOnAlmostAnything: true,
    hardwareFloorLabel: 'Literally any computer (~350 MB)',
    setupMinutes: 3,
    difficulty: 'Beginner',
    icon: 'volume',
    primaryModelSlug: 'kokoro-82m',
    fallbackModelSlug: 'kokoro-82m',
    bestGuiApp: {
      name: 'Audiblez / Kokoro-FastAPI',
      url: 'https://github.com/santinic/audiblez',
      platforms: 'macOS, Windows, Linux',
      note: 'Convert entire .epub books into .m4b audiobooks locally with Kokoro-82M.',
    },
    quickCli: {
      label: 'Kokoro Python',
      installCmd: 'pip install kokoro soundfile',
      runCmd: 'python3 -c "from kokoro import KPipeline; import soundfile as sf; p = KPipeline(lang_code=\'a\'); [sf.write(f\'out_{i}.wav\', a, 24000) for i, (_, _, a) in enumerate(p(\'Hello from your own laptop!\', voice=\'af_heart\'))]"',
    },
    steps: [
      {
        title: 'Install Audiblez or Kokoro',
        detail: 'Kokoro-82M is tiny (~350 MB) and runs faster than real-time even without a GPU.',
      },
      {
        title: 'Choose a voice (e.g. af_heart or am_michael)',
        detail: 'Includes natural American, British, and multilingual voices.',
      },
      {
        title: 'Generate audio offline',
        detail: 'Listen to long articles, study guides, or entire ebooks on your commute.',
      },
    ],
    realWorldExamples: [
      'Convert a 300-page EPUB book into a private audiobook for a road trip',
      'Listen to long Substack essays or research PDFs while walking',
      'Generate clean voiceovers for indie videos or prototypes for free',
    ],
    relatedGuideSlug: 'choosing-a-runtime',
    tags: ['kokoro', 'tts', 'text to speech', 'audiobook', 'voice', 'elevenlabs', 'speechify', 'read aloud', 'narration'],
  },
];

export const PLAYBOOK_BY_SLUG: Record<string, PlaybookEntry> = Object.fromEntries(
  PLAYBOOKS.map((p) => [p.slug, p])
);

export function getPlaybookBySlug(slug: string): PlaybookEntry | undefined {
  return PLAYBOOK_BY_SLUG[slug];
}
