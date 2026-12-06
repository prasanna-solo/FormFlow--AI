import { useCallback, useEffect, useRef, useState } from 'react';
import type { LanguageCode } from '../types';
import { playChime } from '../utils/speechEngine';

export type LiveSessionStatus =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'speaking'
  | 'error';

function float32ToPcm16Base64(float32: Float32Array): string {
  const pcm16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(pcm16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 32768;
  }
  return float32;
}

export function useGeminiLive(language: LanguageCode, voiceEnabled: boolean) {
  const [status, setStatus] = useState<LiveSessionStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const voiceEnabledRef = useRef(voiceEnabled);

  useEffect(() => {
    voiceEnabledRef.current = voiceEnabled;
  }, [voiceEnabled]);

  const clearAudioQueue = useCallback(() => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // ignore
      }
    });
    activeSourcesRef.current.clear();
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    }
  }, []);

  const stopLiveSession = useCallback(
    (playEndChime = true) => {
      clearAudioQueue();

      if (processorRef.current) {
        try {
          processorRef.current.disconnect();
        } catch {
          // ignore
        }
        processorRef.current.onaudioprocess = null;
        processorRef.current = null;
      }

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

      if (inputCtxRef.current) {
        inputCtxRef.current.close().catch(() => {});
        inputCtxRef.current = null;
      }

      if (outputCtxRef.current) {
        outputCtxRef.current.close().catch(() => {});
        outputCtxRef.current = null;
      }

      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }

      if (playEndChime) {
        playChime('complete');
      }
      setStatus('idle');
    },
    [clearAudioQueue]
  );

  const playPcm24Chunk = useCallback((base64Audio: string) => {
    if (!voiceEnabledRef.current) return;
    const ctx = outputCtxRef.current;
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const floatData = base64Pcm16ToFloat32(base64Audio);
    const buffer = ctx.createBuffer(1, floatData.length, 24000);
    buffer.getChannelData(0).set(floatData);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;

    activeSourcesRef.current.add(source);
    setStatus('speaking');

    source.onended = () => {
      activeSourcesRef.current.delete(source);
      if (activeSourcesRef.current.size === 0 && wsRef.current?.readyState === WebSocket.OPEN) {
        setStatus('listening');
      }
    };
  }, []);

  const startLiveSession = useCallback(
    async (initialPrompt?: string) => {
      if (status === 'connecting' || status === 'listening' || status === 'speaking') {
        return;
      }

      setErrorMessage(null);
      setStatus('connecting');
      playChime('activate');

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/api/live?lang=${encodeURIComponent(
        language
      )}`;

      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;

        outputCtxRef.current = new AudioCtx({ sampleRate: 24000 });
        nextStartTimeRef.current = outputCtxRef.current.currentTime;

        let micStream: MediaStream | null = null;
        if (navigator.mediaDevices?.getUserMedia) {
          try {
            micStream = await navigator.mediaDevices.getUserMedia({
              audio: {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
              },
            });
            streamRef.current = micStream;
          } catch {
            // Mic denied or unavailable (e.g. headless browser) — keep WebSocket connected for text/prompted voice
            micStream = null;
          }
        }

        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (micStream) {
            try {
              const inputCtx = new AudioCtx({ sampleRate: 16000 });
              inputCtxRef.current = inputCtx;
              const source = inputCtx.createMediaStreamSource(micStream);
              const processor = inputCtx.createScriptProcessor(4096, 1, 1);
              processorRef.current = processor;

              source.connect(processor);
              processor.connect(inputCtx.destination);

              processor.onaudioprocess = (event) => {
                if (ws.readyState !== WebSocket.OPEN) return;
                const channel = event.inputBuffer.getChannelData(0);
                const base64 = float32ToPcm16Base64(channel);
                ws.send(JSON.stringify({ audio: base64 }));
              };
            } catch {
              // AudioWorklet/ScriptProcessor fallback silent
            }
          }
        };

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data as string) as {
              type?: string;
              audio?: string;
              error?: string;
            };
            if (msg.type === 'ready') {
              setStatus('listening');
              if (initialPrompt && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ text: initialPrompt }));
              }
            } else if (msg.type === 'audio' && msg.audio) {
              playPcm24Chunk(msg.audio);
            } else if (msg.type === 'interrupted') {
              clearAudioQueue();
              setStatus('listening');
            } else if (msg.type === 'error') {
              setErrorMessage(msg.error || 'Voice connection error.');
              stopLiveSession(false);
              setStatus('error');
            } else if (msg.type === 'closed') {
              stopLiveSession(false);
            }
          } catch {
            // ignore parse errors
          }
        };

        ws.onerror = () => {
          setErrorMessage('Could not connect live voice service.');
          stopLiveSession(false);
          setStatus('error');
        };

        ws.onclose = () => {
          if (wsRef.current === ws) {
            stopLiveSession(false);
          }
        };
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to start live voice.'
        );
        stopLiveSession(false);
        setStatus('error');
      }
    },
    [clearAudioQueue, language, playPcm24Chunk, status, stopLiveSession]
  );

  const toggleLiveSession = useCallback(
    (initialPrompt?: string) => {
      if (status === 'connecting' || status === 'listening' || status === 'speaking') {
        stopLiveSession(true);
      } else {
        startLiveSession(initialPrompt);
      }
    },
    [startLiveSession, status, stopLiveSession]
  );

  const sendLiveTextTurn = useCallback((text: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN && text.trim()) {
      wsRef.current.send(JSON.stringify({ text: text.trim() }));
    }
  }, []);

  useEffect(() => {
    return () => {
      stopLiveSession(false);
    };
  }, [stopLiveSession]);

  return {
    liveStatus: status,
    liveError: errorMessage,
    isLiveActive:
      status === 'connecting' || status === 'listening' || status === 'speaking',
    startLiveSession,
    stopLiveSession,
    toggleLiveSession,
    sendLiveTextTurn,
  };
}
