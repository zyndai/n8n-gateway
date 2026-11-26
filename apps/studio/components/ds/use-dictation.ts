'use client';

import { useEffect, useRef, useState } from 'react';
import { copy } from '@/lib/copy';

interface Recognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onresult: ((event: {
    resultIndex: number;
    results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
  }) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type RecognitionWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

const voice = copy.ds.composer.voice;

export function useDictation(onTranscript: (text: string) => void) {
  const recognition = useRef<Recognition | null>(null);
  const [phase, setPhase] = useState<'idle' | 'starting' | 'listening' | 'finishing'>('idle');
  const [error, setError] = useState('');
  const [interim, setInterim] = useState('');

  useEffect(() => () => {
    const session = recognition.current;
    recognition.current = null;
    session?.abort();
  }, []);

  function toggle() {
    const current = recognition.current;
    if (current) {
      if (phase !== 'finishing') {
        setPhase('finishing');
        current.stop();
      }
      return;
    }

    const browser = window as RecognitionWindow;
    const SpeechRecognition = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError(voice.unsupported);
      return;
    }

    setError('');
    const session = new SpeechRecognition();
    recognition.current = session;
    session.continuous = true;
    session.interimResults = true;
    session.lang = navigator.language || document.documentElement.lang || 'en';
    setPhase('starting');

    function finish() {
      recognition.current = null;
      setPhase('idle');
      setInterim('');
    }

    session.onstart = () => {
      if (recognition.current === session) setPhase((now) => now === 'starting' ? 'listening' : now);
    };
    session.onend = () => {
      if (recognition.current === session) finish();
    };
    session.onerror = ({ error: reason }) => {
      if (recognition.current !== session) return;
      switch (reason) {
        case 'not-allowed':
        case 'service-not-allowed': setError(voice.denied); break;
        case 'audio-capture': setError(voice.noMic); break;
        case 'no-speech': setError(voice.noSpeech); break;
        case 'aborted': break;
        default: setError(voice.failed);
      }
      finish();
    };
    session.onresult = ({ resultIndex, results }) => {
      if (recognition.current !== session) return;
      const final: string[] = [];
      const partial: string[] = [];
      for (let i = resultIndex; i < results.length; i++) {
        const result = results[i];
        if (!result) continue;
        const text = result[0].transcript.trim();
        if (text) (result.isFinal ? final : partial).push(text);
      }
      if (final.length) onTranscript(final.join(' '));
      setInterim(partial.join(' '));
    };

    try {
      session.start();
    } catch {
      finish();
      setError(voice.failed);
    }
  }

  return {
    phase,
    toggle,
    interim,
    status: phase === 'idle' ? error : voice[phase],
  };
}
