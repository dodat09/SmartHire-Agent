"use client";

import { useEffect, useRef, useState, useCallback } from "react";

interface UseVoiceVADOptions {
  onSpeechEnd: (audioBlob: Blob) => void;
  onBargeIn?: () => void;
  isAiSpeaking: boolean;
  enabled?: boolean;
  autoSendMode?: boolean;
  /** Mặc định tắt để tránh tiếng loa dội vào mic tự ngắt lời AI giữa câu; ứng viên vẫn bấm nút Barge-in thủ công bất cứ lúc nào. */
  allowAutoBargeIn?: boolean;
}

/**
 * Downsample mảng Float32 PCM về 16kHz Mono bằng box-filter averaging và đóng gói WAV 16-bit.
 * Đảm bảo cấu trúc RIFF/WAVE chuẩn 100% cho Whisper và Gemini, không bao giờ mất header như WebM.
 */
function encodePcmChunksToWav16k(chunks: Float32Array[], inputSampleRate: number): Blob | null {
  if (!chunks.length) return null;

  let totalInputSamples = 0;
  for (const chunk of chunks) {
    totalInputSamples += chunk.length;
  }
  if (totalInputSamples === 0) return null;

  const merged = new Float32Array(totalInputSamples);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }

  const targetRate = 16000;
  let resampled: Float32Array;
  if (inputSampleRate === targetRate) {
    resampled = merged;
  } else {
    const ratio = inputSampleRate / targetRate;
    const newLength = Math.floor(merged.length / ratio);
    resampled = new Float32Array(newLength);
    let offsetResult = 0;
    let offsetBuffer = 0;
    while (offsetResult < resampled.length) {
      const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
      let accum = 0;
      let count = 0;
      for (let i = offsetBuffer; i < nextOffsetBuffer && i < merged.length; i++) {
        accum += merged[i];
        count++;
      }
      resampled[offsetResult] = count > 0 ? accum / count : 0;
      offsetResult++;
      offsetBuffer = nextOffsetBuffer;
    }
  }

  // Yêu cầu tối thiểu 0.35 giây âm thanh (~5600 mẫu ở 16kHz) để tránh gửi tạp âm ngắn
  if (resampled.length < 5600) {
    return null;
  }

  const buffer = new ArrayBuffer(44 + resampled.length * 2);
  const view = new DataView(buffer);

  const writeString = (pos: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(pos + i, str.charCodeAt(i));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + resampled.length * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // Audio format = PCM (1)
  view.setUint16(22, 1, true); // Channels = Mono (1)
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeString(36, "data");
  view.setUint32(40, resampled.length * 2, true);

  let sampleOffset = 44;
  for (let i = 0; i < resampled.length; i++) {
    const clamped = Math.max(-1, Math.min(1, resampled[i]));
    view.setInt16(sampleOffset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    sampleOffset += 2;
  }

  return new Blob([buffer], { type: "audio/wav" });
}

export function useVoiceVAD({
  onSpeechEnd,
  onBargeIn,
  isAiSpeaking,
  enabled = true,
  autoSendMode = true,
  allowAutoBargeIn = false,
}: UseVoiceVADOptions) {
  const [isUserSpeaking, setIsUserSpeaking] = useState(false);
  const [isPendingSend, setIsPendingSend] = useState(false);
  const [rmsVolume, setRmsVolume] = useState(0);
  const [micPermission, setMicPermission] = useState<"prompt" | "granted" | "denied">("prompt");

  const speechPcmChunksRef = useRef<Float32Array[]>([]);
  const preRollPcmChunksRef = useRef<Float32Array[]>([]);
  const sampleRateRef = useRef<number>(48000);
  const speechStartTimeRef = useRef<number | null>(null);
  const lastVoiceTimeRef = useRef<number | null>(null);
  const noiseFloorRef = useRef<number>(0.01);
  const smoothedRmsRef = useRef<number>(0);

  const isAiSpeakingRef = useRef<boolean>(isAiSpeaking);
  const allowAutoBargeInRef = useRef<boolean>(allowAutoBargeIn);
  const aiStartedSpeakingAtRef = useRef<number>(0);
  const aiStoppedSpeakingAtRef = useRef<number>(0);
  const bargeInHotTicksRef = useRef<number>(0);
  const autoSendModeRef = useRef<boolean>(autoSendMode);
  const onSpeechEndRef = useRef(onSpeechEnd);
  const onBargeInRef = useRef(onBargeIn);

  useEffect(() => {
    const wasSpeaking = isAiSpeakingRef.current;
    isAiSpeakingRef.current = isAiSpeaking;
    const now = Date.now();
    if (!wasSpeaking && isAiSpeaking) {
      aiStartedSpeakingAtRef.current = now;
      bargeInHotTicksRef.current = 0;
      // Hủy mọi đoạn thu dở để tránh mic gửi nhầm tiếng dội âm của chính AI lên STT
      speechPcmChunksRef.current = [];
      preRollPcmChunksRef.current = [];
      speechStartTimeRef.current = null;
      lastVoiceTimeRef.current = null;
      setIsUserSpeaking(false);
      setIsPendingSend(false);
    } else if (wasSpeaking && !isAiSpeaking) {
      aiStoppedSpeakingAtRef.current = now;
      bargeInHotTicksRef.current = 0;
      preRollPcmChunksRef.current = [];
    }
  }, [isAiSpeaking]);

  useEffect(() => {
    allowAutoBargeInRef.current = allowAutoBargeIn;
  }, [allowAutoBargeIn]);

  useEffect(() => {
    autoSendModeRef.current = autoSendMode;
  }, [autoSendMode]);

  useEffect(() => {
    onSpeechEndRef.current = onSpeechEnd;
  }, [onSpeechEnd]);

  useEffect(() => {
    onBargeInRef.current = onBargeIn;
  }, [onBargeIn]);

  const stopRecordingAndEmit = useCallback(() => {
    const chunks = speechPcmChunksRef.current;
    speechPcmChunksRef.current = [];
    speechStartTimeRef.current = null;
    lastVoiceTimeRef.current = null;
    setIsUserSpeaking(false);
    setIsPendingSend(false);

    if (chunks.length > 0) {
      const wavBlob = encodePcmChunksToWav16k(chunks, sampleRateRef.current);
      if (wavBlob) {
        onSpeechEndRef.current(wavBlob);
      }
    }
  }, []);

  const discardCurrentTurn = useCallback(() => {
    speechPcmChunksRef.current = [];
    speechStartTimeRef.current = null;
    lastVoiceTimeRef.current = null;
    setIsUserSpeaking(false);
    setIsPendingSend(false);
  }, []);

  useEffect(() => {
    if (!enabled) {
      speechPcmChunksRef.current = [];
      preRollPcmChunksRef.current = [];
      speechStartTimeRef.current = null;
      lastVoiceTimeRef.current = null;
      setIsUserSpeaking(false);
      setIsPendingSend(false);
      return;
    }

    let audioCtx: AudioContext | null = null;
    let intervalId: NodeJS.Timeout | null = null;
    let stream: MediaStream | null = null;
    let processor: ScriptProcessorNode | null = null;
    let isCleanedUp = false;

    async function initMicAndVAD() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        if (isCleanedUp) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        setMicPermission("granted");

        const AudioContextClass =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtx = new AudioContextClass();
        sampleRateRef.current = audioCtx.sampleRate;

        const source = audioCtx.createMediaStreamSource(stream);

        // Nhánh 1: Lọc dải tần giọng nói (250Hz - 3800Hz) cho VAD để loại bỏ tiếng quạt/bàn phím/ù điện
        const highpass = audioCtx.createBiquadFilter();
        highpass.type = "highpass";
        highpass.frequency.value = 250;

        const lowpass = audioCtx.createBiquadFilter();
        lowpass.type = "lowpass";
        lowpass.frequency.value = 3800;

        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 2048;

        source.connect(highpass);
        highpass.connect(lowpass);
        lowpass.connect(analyser);

        // Nhánh 2: Thu Raw PCM sạch trực tiếp từ nguồn micro để đóng gói WAV 16kHz
        const bufferSize = 4096;
        processor = audioCtx.createScriptProcessor(bufferSize, 1, 1);
        const silentGain = audioCtx.createGain();
        silentGain.gain.value = 0;

        const maxPreRollChunks = Math.max(2, Math.ceil((0.5 * audioCtx.sampleRate) / bufferSize));

        processor.onaudioprocess = (event) => {
          if (isCleanedUp) return;
          const channelData = event.inputBuffer.getChannelData(0);
          const copy = new Float32Array(channelData.length);
          copy.set(channelData);

          if (speechStartTimeRef.current !== null) {
            speechPcmChunksRef.current.push(copy);
          } else {
            preRollPcmChunksRef.current.push(copy);
            if (preRollPcmChunksRef.current.length > maxPreRollChunks) {
              preRollPcmChunksRef.current.shift();
            }
          }
        };

        source.connect(processor);
        processor.connect(silentGain);
        silentGain.connect(audioCtx.destination);

        const floatData = new Float32Array(analyser.fftSize);
        const startedAt = Date.now();
        smoothedRmsRef.current = 0;
        noiseFloorRef.current = 0.01;
        let calibrationMin = Number.POSITIVE_INFINITY;

        // Quét VAD mỗi 50ms (20Hz)
        intervalId = setInterval(() => {
          if (!analyser) return;
          analyser.getFloatTimeDomainData(floatData);

          let sumSquares = 0;
          for (let i = 0; i < floatData.length; i++) {
            sumSquares += floatData[i] * floatData[i];
          }
          const rawRms = Math.sqrt(sumSquares / floatData.length);

          // Bộ lọc làm mượt EMA (alpha = 0.35)
          smoothedRmsRef.current = 0.35 * rawRms + 0.65 * smoothedRmsRef.current;
          const currentRms = smoothedRmsRef.current;
          setRmsVolume(Number(currentRms.toFixed(4)));

          const now = Date.now();
          // 400ms đầu hiệu chuẩn noise floor: lấy mức NHỎ NHẤT (bỏ 100ms khởi động mic)
          // để ứng viên nói ngay khi mic mở không bị tính thành tiếng ồn nền
          if (now - startedAt < 400) {
            if (now - startedAt >= 100) {
              calibrationMin = Math.min(calibrationMin, rawRms);
              noiseFloorRef.current = Math.max(0.004, Math.min(0.02, calibrationMin));
            }
            return;
          }

          // Khi AI đang nói:
          // - Mặc định (allowAutoBargeIn = false): tạm khóa phát hiện giọng nói để loa ngoài không tự ngắt lời AI
          //   và không thu nhầm chính tiếng AI gửi lên STT. Người dùng vẫn bấm nút Barge-in thủ công bình thường.
          // - Nếu bật allowAutoBargeIn (chế độ tai nghe): đòi hỏi ngưỡng rất cao + liên tiếp 5 tick (250ms) + grace 1200ms.
          if (isAiSpeakingRef.current) {
            if (!allowAutoBargeInRef.current || !onBargeInRef.current) {
              bargeInHotTicksRef.current = 0;
              return;
            }
            if (now - aiStartedSpeakingAtRef.current < 1200) {
              bargeInHotTicksRef.current = 0;
              return;
            }
            const bargeThreshold = Math.max(0.09, noiseFloorRef.current * 4.5);
            if (currentRms > bargeThreshold) {
              bargeInHotTicksRef.current += 1;
              if (bargeInHotTicksRef.current >= 5) {
                bargeInHotTicksRef.current = 0;
                speechStartTimeRef.current = now;
                lastVoiceTimeRef.current = now;
                setIsUserSpeaking(true);
                setIsPendingSend(false);
                speechPcmChunksRef.current = [...preRollPcmChunksRef.current];
                preRollPcmChunksRef.current = [];
                onBargeInRef.current();
              }
            } else {
              bargeInHotTicksRef.current = 0;
            }
            return;
          }

          // Chờ 400ms sau khi AI vừa dứt câu để âm vang cuối từ loa không kích hoạt thu âm rỗng
          if (aiStoppedSpeakingAtRef.current > 0 && now - aiStoppedSpeakingAtRef.current < 400) {
            return;
          }

          const startThreshold = Math.max(0.018, noiseFloorRef.current * 2.6);
          const keepThreshold = Math.max(0.011, noiseFloorRef.current * 1.7);

          if (!speechStartTimeRef.current) {
            if (currentRms > startThreshold) {
              speechStartTimeRef.current = now;
              lastVoiceTimeRef.current = now;
              setIsUserSpeaking(true);
              setIsPendingSend(false);
              // Ghép ngay 500ms Pre-roll Buffer vào đầu lượt nói -> giữ trọn vẹn phụ âm đầu
              speechPcmChunksRef.current = [...preRollPcmChunksRef.current];
              preRollPcmChunksRef.current = [];
            }
          } else {
            if (currentRms > keepThreshold) {
              lastVoiceTimeRef.current = now;
              setIsPendingSend(false);
            }

            const totalSpeechMs = now - speechStartTimeRef.current;
            const silenceDurationMs = now - (lastVoiceTimeRef.current || now);

            if (autoSendModeRef.current) {
              // Ngưỡng chờ an toàn: không chặt ngang câu khi ứng viên dừng lại suy nghĩ
              const graceStartMs = 1500;
              const requiredSilenceMs = 3000;

              if (silenceDurationMs >= graceStartMs && silenceDurationMs < requiredSilenceMs) {
                setIsPendingSend(true);
              }

              if (silenceDurationMs >= requiredSilenceMs || totalSpeechMs >= 90000) {
                stopRecordingAndEmit();
              }
            } else {
              // Chế độ thủ công: không cắt giữa chừng, chỉ giới hạn an toàn ở 120s
              if (totalSpeechMs >= 120000) {
                stopRecordingAndEmit();
              }
            }
          }
        }, 50);
      } catch (err) {
        console.error("[VAD] Lỗi truy cập Micro:", err);
        setMicPermission("denied");
      }
    }

    initMicAndVAD();

    return () => {
      isCleanedUp = true;
      if (intervalId) clearInterval(intervalId);
      if (processor) {
        try {
          processor.disconnect();
        } catch {}
      }
      if (audioCtx) {
        try {
          audioCtx.close();
        } catch {}
      }
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [enabled, stopRecordingAndEmit]);

  return {
    isUserSpeaking,
    isPendingSend,
    rmsVolume,
    micPermission,
    forceStopTurn: stopRecordingAndEmit,
    discardCurrentTurn,
  };
}
