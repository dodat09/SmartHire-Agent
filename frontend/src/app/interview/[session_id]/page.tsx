"use client";

import React, { useState, useEffect, useRef, useCallback, Suspense } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Radio,
  Clock,
  Sparkles,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Zap,
  Activity,
  ArrowRight,
  ShieldCheck,
  Headphones,
} from "lucide-react";
import { useVoiceVAD } from "@/modules/interview_room/useVoiceVAD";
import {
  useInterviewProctoring,
  ProctoringViolationPayload,
} from "@/modules/interview_room/useInterviewProctoring";
import { getApiBaseUrl, getBackendBaseUrl } from "@/lib/api";

interface Latencies {
  stt: number;
  llm: number;
  tts: number;
  total: number;
}

interface EvaluationBadge {
  answer_quality: string;
  probe_strategy: string;
  rubric_score_10: number;
}

interface TurnRecord {
  speaker: "AI" | "CANDIDATE";
  text: string;
  qualityBadge?: EvaluationBadge;
  latencies?: Latencies;
  timestamp: string;
}

function InterviewRoomContent() {
  const params = useParams();
  const router = useRouter();
  const sessionId = params.session_id as string;

  // Trạng thái phiên
  const [candidateName, setCandidateName] = useState("Ứng viên");
  const [jobTitle, setJobTitle] = useState("Kỹ sư CNTT");
  const [currentQIdx, setCurrentQIdx] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(4);
  const [isFollowUp, setIsFollowUp] = useState(false);
  const [isInterviewFinished, setIsInterviewFinished] = useState(false);
  const [isStarted, setIsStarted] = useState(false);

  // Trạng thái Pipeline & WebSocket
  const [wsStatus, setWsStatus] = useState<"connecting" | "connected" | "disconnected">("connecting");
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [reconnectKey, setReconnectKey] = useState(0);
  const [pipelineStage, setPipelineStage] = useState<string>("IDLE");
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [autoSendMode, setAutoSendMode] = useState(true);
  // true từ lúc hiện câu hỏi đến lúc bắt đầu phát tiếng -> giữ mic đóng để tiếng ồn không hủy TTS phía server
  const [isAwaitingAiAudio, setIsAwaitingAiAudio] = useState(false);
  const [latestAiPrompt, setLatestAiPrompt] = useState("");
  const [audioSourceLabel, setAudioSourceLabel] = useState<string>("Edge-TTS / gTTS");
  const [latencies, setLatencies] = useState<Latencies>({ stt: 0, llm: 0, tts: 0, total: 0 });
  const [turnsHistory, setTurnsHistory] = useState<TurnRecord[]>([]);
  const [videoStream, setVideoStream] = useState<MediaStream | null>(null);
  const [proctoringRisk, setProctoringRisk] = useState<number>(0);
  const [integrityStatus, setIntegrityStatus] = useState<string>("CLEAN");
  const [proctoringBanner, setProctoringBanner] = useState<{ message: string; severity: string } | null>(null);

  // Timer đếm ngược 20 phút
  const [timeLeftSec, setTimeLeftSec] = useState(1200);

  // Video Stream kiểm tra camera
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const activeAudioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const activeHtmlAudioRef = useRef<HTMLAudioElement | null>(null);
  const ttsFallbackTimerRef = useRef<NodeJS.Timeout | null>(null);
  const latestAiPromptRef = useRef<string>("");
  const isInterviewFinishedRef = useRef(isInterviewFinished);
  const reconnectAttemptRef = useRef<number>(0);
  const latestAiTurnNumberRef = useRef<number>(0);
  const pendingAudioTurnRef = useRef<number | null>(null);
  const browserTtsActiveRef = useRef<boolean>(false);
  const browserTtsKeepAliveRef = useRef<NodeJS.Timeout | null>(null);
  const browserTtsQueueTokenRef = useRef<number>(0);
  // Giữ tham chiếu utterance đang đọc: Chrome có thể thu hồi (GC) làm onend không bao giờ bắn
  const currentUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const hasServerAudioForCurrentTurnRef = useRef<boolean>(false);
  const isStartedRef = useRef(isStarted);

  useEffect(() => {
    isInterviewFinishedRef.current = isInterviewFinished;
  }, [isInterviewFinished]);

  useEffect(() => {
    isStartedRef.current = isStarted;
  }, [isStarted]);

  // Dự phòng phát âm bằng Web Speech API của trình duyệt (chia câu ngắn + resume keep-alive tránh bug Chrome ngắt sau 15s)
  const speakWithBrowserTts = useCallback((text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (hasServerAudioForCurrentTurnRef.current) return;
    if (browserTtsKeepAliveRef.current) {
      clearInterval(browserTtsKeepAliveRef.current);
      browserTtsKeepAliveRef.current = null;
    }
    window.speechSynthesis.cancel();
    setIsAwaitingAiAudio(false);
    const clean = text.replace(/[*#`>]/g, "").replace(/\s+/g, " ").trim();
    if (!clean) return;

    const myToken = ++browserTtsQueueTokenRef.current;
    // Tách theo ranh giới câu <= 180 ký tự để Chrome SpeechSynthesis không bao giờ tự im giữa câu dài
    const rawSentences = clean.match(/[^.!?]+[.!?]*/g) || [clean];
    const chunks: string[] = [];
    for (const s of rawSentences) {
      const trimmed = s.trim();
      if (!trimmed) continue;
      if (chunks.length > 0 && chunks[chunks.length - 1].length + 1 + trimmed.length <= 180) {
        chunks[chunks.length - 1] += " " + trimmed;
      } else {
        chunks.push(trimmed);
      }
    }
    if (chunks.length === 0) return;

    const voices = window.speechSynthesis.getVoices();
    const viVoice = voices.find((v) => v.lang.includes("vi") || v.lang.includes("VN"));

    // Máy không có giọng tiếng Việt thì không đọc (giọng tiếng Anh đọc sai/cụt); MP3 đến muộn vẫn được phát
    if (!viVoice) {
      setAudioSourceLabel("Chưa phát được giọng đọc — vui lòng đọc câu hỏi trên màn hình");
      setIsAiSpeaking(false);
      return;
    }

    browserTtsActiveRef.current = true;
    setAudioSourceLabel("Trình duyệt (Dự phòng)");
    setIsAiSpeaking(true);

    // Chrome bug workaround: gọi resume định kỳ để speechSynthesis không bị treo sau ~12-15s
    browserTtsKeepAliveRef.current = setInterval(() => {
      if (myToken !== browserTtsQueueTokenRef.current) return;
      if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
        window.speechSynthesis.pause();
        window.speechSynthesis.resume();
      }
    }, 10000);

    const speakAt = (idx: number) => {
      if (myToken !== browserTtsQueueTokenRef.current) return;
      if (idx >= chunks.length) {
        if (browserTtsKeepAliveRef.current) {
          clearInterval(browserTtsKeepAliveRef.current);
          browserTtsKeepAliveRef.current = null;
        }
        browserTtsActiveRef.current = false;
        setIsAiSpeaking(false);
        return;
      }
      const utterance = new SpeechSynthesisUtterance(chunks[idx]);
      utterance.lang = "vi-VN";
      utterance.rate = 1.05;
      utterance.voice = viVoice;
      currentUtteranceRef.current = utterance;
      utterance.onend = () => speakAt(idx + 1);
      utterance.onerror = () => {
        if (myToken !== browserTtsQueueTokenRef.current) return;
        if (browserTtsKeepAliveRef.current) {
          clearInterval(browserTtsKeepAliveRef.current);
          browserTtsKeepAliveRef.current = null;
        }
        browserTtsActiveRef.current = false;
        setIsAiSpeaking(false);
      };
      window.speechSynthesis.speak(utterance);
    };

    speakAt(0);
  }, []);

  const speakWithBrowserTtsRef = useRef(speakWithBrowserTts);
  useEffect(() => {
    speakWithBrowserTtsRef.current = speakWithBrowserTts;
  }, [speakWithBrowserTts]);

  // Dừng dứt điểm âm thanh AI đang phát (dùng cho Barge-in thủ công hoặc trước khi phát lượt mới)
  const stopAiAudioPlayback = useCallback(() => {
    browserTtsQueueTokenRef.current += 1;
    if (browserTtsKeepAliveRef.current) {
      clearInterval(browserTtsKeepAliveRef.current);
      browserTtsKeepAliveRef.current = null;
    }
    if (activeAudioSourceRef.current) {
      try {
        activeAudioSourceRef.current.onended = null;
        activeAudioSourceRef.current.stop();
        activeAudioSourceRef.current.disconnect();
      } catch {}
      activeAudioSourceRef.current = null;
    }
    if (activeHtmlAudioRef.current) {
      try {
        activeHtmlAudioRef.current.onended = null;
        activeHtmlAudioRef.current.onerror = null;
        activeHtmlAudioRef.current.pause();
        activeHtmlAudioRef.current.currentTime = 0;
      } catch {}
      activeHtmlAudioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    browserTtsActiveRef.current = false;
    setIsAiSpeaking(false);
  }, []);

  // Khởi tạo Web Audio để phát âm thanh MP3 từ WebSocket
  const playMp3AudioBytes = useCallback(async (arrayBuffer: ArrayBuffer) => {
    if (ttsFallbackTimerRef.current) {
      clearTimeout(ttsFallbackTimerRef.current);
      ttsFallbackTimerRef.current = null;
    }
    // Tránh đọc chồng: nếu Browser TTS đang đọc giữa chừng câu này thì giữ nguyên, không cắt ngang
    if (browserTtsActiveRef.current) {
      console.info("[AudioPlay] Browser TTS đang đọc câu hiện tại, bỏ qua MP3 đến muộn.");
      return;
    }
    hasServerAudioForCurrentTurnRef.current = true;
    stopAiAudioPlayback();

    try {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioContextRef.current) {
        audioContextRef.current = new AudioContextClass();
      }
      const ctx = audioContextRef.current;
      if (ctx.state === "suspended") {
        await ctx.resume();
      }
      const copy = arrayBuffer.slice(0);
      const audioBuffer = await ctx.decodeAudioData(copy);
      console.info(`[AudioPlay] Bắt đầu phát MP3: duration=${audioBuffer.duration.toFixed(2)}s bytes=${arrayBuffer.byteLength}`);
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      // Backend đã đặt rate='+0%', chỉ tăng nhẹ 1.08x ở client để nghe tự nhiên và rõ thuật ngữ
      source.playbackRate.value = 1.08;
      source.connect(ctx.destination);
      activeAudioSourceRef.current = source;
      setIsAiSpeaking(true);
      setIsAwaitingAiAudio(false);
      source.onended = () => {
        console.info("[AudioPlay] Đã phát xong MP3.");
        if (activeAudioSourceRef.current === source) {
          activeAudioSourceRef.current = null;
        }
        setIsAiSpeaking(false);
      };
      source.start(0);
    } catch (err) {
      console.warn("[AudioPlay] Lỗi giải mã Web Audio API, chuyển sang Audio Element fallback:", err);
      try {
        const blob = new Blob([arrayBuffer], { type: "audio/mp3" });
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audio.playbackRate = 1.08;
        activeHtmlAudioRef.current = audio;
        setIsAiSpeaking(true);
        setIsAwaitingAiAudio(false);
        audio.onended = () => {
          if (activeHtmlAudioRef.current === audio) {
            activeHtmlAudioRef.current = null;
          }
          URL.revokeObjectURL(url);
          setIsAiSpeaking(false);
        };
        audio.onerror = () => {
          if (activeHtmlAudioRef.current === audio) {
            activeHtmlAudioRef.current = null;
          }
          URL.revokeObjectURL(url);
          hasServerAudioForCurrentTurnRef.current = false;
          speakWithBrowserTts(latestAiPromptRef.current);
        };
        await audio.play();
      } catch (e2) {
        console.warn("[AudioPlay] Audio Element fallback lỗi, dùng SpeechSynthesis dự phòng:", e2);
        hasServerAudioForCurrentTurnRef.current = false;
        speakWithBrowserTts(latestAiPromptRef.current);
      }
    }
  }, [speakWithBrowserTts, stopAiAudioPlayback]);

  const playMp3AudioBytesRef = useRef(playMp3AudioBytes);
  useEffect(() => {
    playMp3AudioBytesRef.current = playMp3AudioBytes;
  }, [playMp3AudioBytes]);

  // Xử lý gửi Audio Blob lên WebSocket khi ứng viên nói xong
  const handleSpeechEnd = useCallback((audioBlob: Blob) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState === WebSocket.CLOSING || ws.readyState === WebSocket.CLOSED) {
      console.warn("[VAD] WebSocket đã ngắt hoặc chưa khởi tạo, không thể gửi âm thanh.");
      return;
    }

    if (ws.readyState === WebSocket.CONNECTING) {
      console.info("[VAD] WebSocket đang kết nối, đưa âm thanh vào hàng đợi gửi khi hoàn tất bắt tay...");
      audioBlob.arrayBuffer().then((buffer) => {
        const sendOnOpen = () => {
          if (ws.readyState === WebSocket.OPEN) {
            setPipelineStage("TRANSCRIBING");
            ws.send(buffer);
          }
        };
        ws.addEventListener("open", sendOnOpen, { once: true });
      });
      return;
    }

    setPipelineStage("TRANSCRIBING");
    audioBlob.arrayBuffer().then((buffer) => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(buffer);
      }
    });
  }, []);

  // Xử lý kết nối lại WebSocket thủ công
  const handleReconnect = useCallback(() => {
    reconnectAttemptRef.current = 0;
    setWsStatus("connecting");
    setSessionError(null);
    setReconnectKey((prev) => prev + 1);
  }, []);

  // Phát lại câu hỏi AI hiện tại theo yêu cầu ứng viên
  const handleReplayQuestion = useCallback(() => {
    const prompt = latestAiPromptRef.current;
    if (!prompt) return;
    stopAiAudioPlayback();
    hasServerAudioForCurrentTurnRef.current = false;
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      pendingAudioTurnRef.current = latestAiTurnNumberRef.current;
      ws.send(JSON.stringify({ type: "REPLAY_LAST_AI" }));
      setIsAwaitingAiAudio(true);
      if (ttsFallbackTimerRef.current) clearTimeout(ttsFallbackTimerRef.current);
      ttsFallbackTimerRef.current = setTimeout(() => {
        speakWithBrowserTtsRef.current(prompt);
      }, 20000);
    } else {
      speakWithBrowserTtsRef.current(prompt);
    }
  }, [stopAiAudioPlayback]);

  // Xử lý Barge-in khi ứng viên nói chen vào lúc AI đang phát âm thanh
  const handleBargeIn = useCallback(() => {
    if (isAiSpeaking) {
      stopAiAudioPlayback();
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: "USER_BARGE_IN", timestamp_ms: Date.now() }));
      }
    }
  }, [isAiSpeaking, stopAiAudioPlayback]);

  // Hook VAD: Chỉ kích hoạt khi đã vào phòng, WS ổn định, AI đã đặt câu hỏi và không bận xử lý STT/LLM.
  // Tắt auto Barge-in bằng mic (allowAutoBargeIn: false) để tránh tiếng loa dội làm cắt ngang giọng đọc của AI;
  // ứng viên vẫn chủ động ngắt lời AI ngay lập tức bằng nút "Ngắt lời AI để nói ngay (Barge-in)".
  const { isUserSpeaking, isPendingSend, rmsVolume, forceStopTurn, discardCurrentTurn } = useVoiceVAD({
    onSpeechEnd: handleSpeechEnd,
    onBargeIn: handleBargeIn,
    isAiSpeaking,
    allowAutoBargeIn: false,
    enabled:
      isStarted &&
      !isInterviewFinished &&
      wsStatus === "connected" &&
      Boolean(latestAiPrompt) &&
      !isAiSpeaking &&
      !isAwaitingAiAudio &&
      pipelineStage === "IDLE",
    autoSendMode,
  });

  // Phím tắt Space để gửi nhanh câu trả lời khi đang nói
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space" && isStarted && !isInterviewFinished && isUserSpeaking) {
        const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
        if (tag === "input" || tag === "textarea" || tag === "button") return;
        e.preventDefault();
        forceStopTurn();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isStarted, isInterviewFinished, isUserSpeaking, forceStopTurn]);

  // Khởi động Camera kiểm tra thiết bị
  useEffect(() => {
    let localStream: MediaStream | null = null;
    navigator.mediaDevices
      ?.getUserMedia({ video: { width: 480, height: 360 } })
      .then((stream) => {
        localStream = stream;
        setVideoStream(stream);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      })
      .catch((err) => console.log("[Camera] Không thể mở webcam:", err));

    return () => {
      if (localStream) {
        localStream.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const handleProctoringViolation = useCallback((payload: ProctoringViolationPayload) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "PROCTORING_VIOLATION",
          ...payload,
        })
      );
    }
  }, []);

  const { visionMode, activeFacesCount, latestWarning } = useInterviewProctoring({
    videoRef,
    videoStream,
    isUserSpeaking,
    currentQIdx,
    enabled: isStarted && !isInterviewFinished && wsStatus === "connected",
    onViolation: handleProctoringViolation,
  });

  useEffect(() => {
    if (!latestWarning) return;
    setProctoringBanner({
      message: latestWarning.message,
      severity:
        latestWarning.code === "MULTIPLE_FACES" ||
        latestWarning.code === "LIP_VOICE_MISMATCH" ||
        latestWarning.code === "VIRTUAL_CAMERA_DETECTED" ||
        latestWarning.code === "CAMERA_DISABLED"
          ? "HIGH"
          : "MEDIUM",
    });
    const timer = setTimeout(() => {
      setProctoringBanner(null);
    }, 8000);
    return () => clearTimeout(timer);
  }, [latestWarning]);

  // Timer đếm ngược & tự động chốt phiên khi hết giờ
  useEffect(() => {
    if (!isStarted || isInterviewFinished) return;
    const interval = setInterval(() => {
      setTimeLeftSec((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isStarted, isInterviewFinished]);

  const handleFinishInterviewEarly = useCallback(async () => {
    if (!sessionId || isInterviewFinished) return;
    stopAiAudioPlayback();
    setIsInterviewFinished(true);
    try {
      const apiUrl = getApiBaseUrl();
      await fetch(`${apiUrl}/interviews/sessions/${sessionId}/complete`, { method: "POST" });
    } catch (err) {
      console.warn("[InterviewRoom] Không thể chốt phiên khi kết thúc:", err);
    }
  }, [sessionId, isInterviewFinished, stopAiAudioPlayback]);

  useEffect(() => {
    if (isStarted && !isInterviewFinished && timeLeftSec === 0) {
      handleFinishInterviewEarly();
    }
  }, [isStarted, isInterviewFinished, timeLeftSec, handleFinishInterviewEarly]);

  // Kết nối WebSocket khi người dùng bấm "Vào phỏng vấn"
  useEffect(() => {
    if (!isStarted || !sessionId) return;

    let disposed = false;
    let reconnectTimer: NodeJS.Timeout | null = null;
    let fatalError = false;

    setWsStatus("connecting");
    setSessionError(null);
    setIsAwaitingAiAudio(false);

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const host = getBackendBaseUrl().replace(/^http(s)?:\/\//, "");
    const wsUrl = `${protocol}//${host}/api/v1/interviews/ws/${sessionId}`;

    const ws = new WebSocket(wsUrl);
    ws.binaryType = "arraybuffer";
    wsRef.current = ws;

    const scheduleFallbackTts = (text: string, delayMs = 20000) => {
      setIsAwaitingAiAudio(true);
      if (ttsFallbackTimerRef.current) clearTimeout(ttsFallbackTimerRef.current);
      hasServerAudioForCurrentTurnRef.current = false;
      browserTtsActiveRef.current = false;
      ttsFallbackTimerRef.current = setTimeout(() => {
        if (!disposed && !hasServerAudioForCurrentTurnRef.current) {
          speakWithBrowserTtsRef.current(text);
        }
      }, delayMs);
    };

    ws.onopen = () => {
      if (disposed) {
        ws.close(1000, "disposed");
        return;
      }
      reconnectAttemptRef.current = 0;
      setWsStatus("connected");
      setSessionError(null);
    };

    ws.onmessage = async (event) => {
      if (disposed) return;

      if (typeof event.data === "string") {
        try {
          const frame = JSON.parse(event.data);

          if (frame.type === "ERROR") {
            console.error("[WebSocket] Nhận mã lỗi từ server:", frame.message);
            fatalError = true;
            setSessionError(frame.message || "Đã xảy ra lỗi phiên phỏng vấn.");
            setWsStatus("disconnected");
          } else if (frame.type === "PONG") {
            // Heartbeat ack
          } else if (frame.type === "PIPELINE_STATUS") {
            setPipelineStage(frame.stage === "BUSY_SKIPPED" ? "IDLE" : frame.stage || "PROCESSING");
          } else if (frame.type === "PROCTORING_ACK") {
            if (typeof frame.risk_score === "number") {
              setProctoringRisk(frame.risk_score);
            }
            if (frame.integrity_status) {
              setIntegrityStatus(frame.integrity_status);
            }
          } else if (frame.type === "USER_TRANSCRIPT_FINAL") {
            setTurnsHistory((prev) => [
              ...prev,
              {
                speaker: "CANDIDATE",
                text: frame.text,
                timestamp: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
              },
            ]);
          } else if (frame.type === "SESSION_SYNC") {
            if (frame.ai_text) {
              setLatestAiPrompt(frame.ai_text);
              latestAiPromptRef.current = frame.ai_text;
              latestAiTurnNumberRef.current = frame.turn_number || latestAiTurnNumberRef.current;
              setTurnsHistory((prev) => {
                if (prev.length > 0 && prev.some((t) => t.speaker === "AI" && t.text === frame.ai_text)) {
                  return prev;
                }
                return [
                  ...prev,
                  {
                    speaker: "AI",
                    text: frame.ai_text,
                    timestamp: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
                  },
                ];
              });
            }
            if (typeof frame.question_index === "number") setCurrentQIdx(frame.question_index);
            if (typeof frame.total_questions === "number") setTotalQuestions(frame.total_questions);
            setIsFollowUp(Boolean(frame.is_follow_up));
            setPipelineStage("IDLE");
            if (frame.is_interview_finished) {
              setIsInterviewFinished(true);
            }
            if (frame.has_audio_pending && frame.ai_text) {
              pendingAudioTurnRef.current = frame.turn_number ?? null;
              scheduleFallbackTts(frame.ai_text);
            }
          } else if (frame.type === "AI_INTERVIEWER_TURN") {
            setLatestAiPrompt(frame.ai_text);
            latestAiPromptRef.current = frame.ai_text;
            latestAiTurnNumberRef.current = frame.turn_number ?? latestAiTurnNumberRef.current + 1;
            setCurrentQIdx(frame.question_index || 0);
            setTotalQuestions(frame.total_questions || 4);
            setIsFollowUp(Boolean(frame.is_follow_up));
            setPipelineStage("IDLE");

            if (frame.latencies_ms) {
              setLatencies(frame.latencies_ms);
            }

            if (frame.is_interview_finished) {
              setIsInterviewFinished(true);
            }

            setTurnsHistory((prev) => {
              const last = prev[prev.length - 1];
              if (last && last.speaker === "AI" && last.text === frame.ai_text) {
                return prev;
              }
              return [
                ...prev,
                {
                  speaker: "AI",
                  text: frame.ai_text,
                  qualityBadge: frame.evaluation_badge,
                  latencies: frame.latencies_ms,
                  timestamp: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
                },
              ];
            });

            // Hiển thị câu hỏi xong ngay -> hẹn giờ dự phòng 20s nếu server chưa kịp trả MP3
            if (frame.has_audio_pending !== false) {
              pendingAudioTurnRef.current = frame.turn_number ?? latestAiTurnNumberRef.current;
              scheduleFallbackTts(frame.ai_text);
            }
          } else if (frame.type === "AI_AUDIO_META") {
            // Bỏ qua meta của lượt cũ đã qua
            if (
              typeof frame.turn_number === "number" &&
              latestAiTurnNumberRef.current > 0 &&
              frame.turn_number !== latestAiTurnNumberRef.current
            ) {
              pendingAudioTurnRef.current = null;
              return;
            }
            if (typeof frame.tts_latency_ms === "number" && frame.tts_latency_ms > 0) {
              setLatencies((prev) => ({
                ...prev,
                tts: frame.tts_latency_ms,
                total: prev.stt + prev.llm + frame.tts_latency_ms,
              }));
            }
            if (frame.source) {
              const labelMap: Record<string, string> = {
                EDGE_TTS: "vi-VN-NamMinhNeural (Edge-TTS)",
                EDGE_TTS_CACHE: "vi-VN-NamMinhNeural (Edge-TTS Cache)",
                GTTS: "Tiếng Việt chuẩn (gTTS)",
                GTTS_CACHE: "Tiếng Việt chuẩn (gTTS Cache)",
                FAILED: "Trình duyệt (Dự phòng)",
              };
              setAudioSourceLabel(labelMap[frame.source] || frame.source);
            }
            if (frame.has_audio) {
              pendingAudioTurnRef.current = frame.turn_number ?? latestAiTurnNumberRef.current;
            } else {
              pendingAudioTurnRef.current = null;
              if (ttsFallbackTimerRef.current) {
                clearTimeout(ttsFallbackTimerRef.current);
                ttsFallbackTimerRef.current = null;
              }
              speakWithBrowserTtsRef.current(latestAiPromptRef.current);
            }
          }
        } catch (e) {
          console.error("[WebSocket] Parse JSON error:", e);
        }
      } else if (event.data instanceof ArrayBuffer) {
        // Chỉ phát audio khớp với lượt hiện tại (loại bỏ audio cũ đến trễ)
        if (
          pendingAudioTurnRef.current !== null &&
          latestAiTurnNumberRef.current > 0 &&
          pendingAudioTurnRef.current !== latestAiTurnNumberRef.current
        ) {
          return;
        }
        pendingAudioTurnRef.current = null;
        await playMp3AudioBytesRef.current(event.data);
      }
    };

    ws.onclose = (event) => {
      if (wsRef.current === ws) {
        wsRef.current = null;
      }
      if (disposed) return;

      console.warn("[WebSocket] Kết nối đóng:", event.code, event.reason);
      setWsStatus("disconnected");

      // Không reconnect nếu chủ động đóng (1000), lỗi phiên không tồn tại (4004) hoặc đã kết thúc
      if (
        fatalError ||
        !isStartedRef.current ||
        isInterviewFinishedRef.current ||
        event.code === 1000 ||
        event.code === 4004
      ) {
        return;
      }

      const attempt = reconnectAttemptRef.current;
      if (attempt >= 6) {
        setSessionError("Kết nối tạm thời bị gián đoạn. Vui lòng bấm 'Kết nối lại' để tiếp tục.");
        return;
      }
      reconnectAttemptRef.current = attempt + 1;
      const delayMs = Math.min(6000, 1000 * Math.pow(2, attempt));
      console.info(`[WebSocket] Đang tự động kết nối lại (lần ${attempt + 1}/6) sau ${delayMs}ms...`);
      reconnectTimer = setTimeout(() => {
        if (!disposed) {
          setReconnectKey((prev) => prev + 1);
        }
      }, delayMs);
    };

    ws.onerror = () => {
      if (!disposed) {
        console.warn("[WebSocket] Lỗi truyền tải socket (sẽ xử lý ở onclose).");
      }
    };

    // Heartbeat PING giữ kết nối mỗi 10s (ngăn ngừa timeout trên proxy/NAT)
    const pingInterval = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "PING", timestamp: Date.now() }));
      }
    }, 10000);

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ttsFallbackTimerRef.current) {
        clearTimeout(ttsFallbackTimerRef.current);
        ttsFallbackTimerRef.current = null;
      }
      clearInterval(pingInterval);
      ws.onopen = null;
      ws.onmessage = null;
      ws.onclose = null;
      ws.onerror = null;
      try {
        if (ws.readyState === WebSocket.CONNECTING || ws.readyState === WebSocket.OPEN) {
          ws.close(1000, "cleanup");
        }
      } catch {}
      if (wsRef.current === ws) {
        wsRef.current = null;
      }
    };
  }, [isStarted, sessionId, reconnectKey]);

  // Tải thông tin phiên phỏng vấn & khôi phục lịch sử hội thoại từ DB
  useEffect(() => {
    async function fetchSession() {
      try {
        const apiUrl = getApiBaseUrl();
        const res = await fetch(`${apiUrl}/interviews/sessions/${sessionId}`);
        if (res.ok) {
          const data = await res.json();
          if (data.candidate_name) setCandidateName(data.candidate_name);
          if (data.job_title) setJobTitle(data.job_title);
          if (data.total_core_questions) setTotalQuestions(data.total_core_questions);
          if (data.current_question_idx !== undefined) setCurrentQIdx(data.current_question_idx);
          if (data.status === "COMPLETED") {
            setIsInterviewFinished(true);
          }
          if (Array.isArray(data.turns) && data.turns.length > 0) {
            const seen = new Set<string>();
            const mapped: TurnRecord[] = [];
            for (const t of data.turns) {
              const dedupeKey = `${t.speaker}|${t.turn_number}|${t.message_text}`;
              if (seen.has(dedupeKey)) continue;
              seen.add(dedupeKey);
              mapped.push({
                speaker: t.speaker === "AI" ? "AI" : "CANDIDATE",
                text: t.message_text,
                qualityBadge:
                  t.answer_quality && t.probe_strategy_used
                    ? {
                        answer_quality: t.answer_quality,
                        probe_strategy: t.probe_strategy_used,
                        rubric_score_10: t.rubric_score_10 || 0,
                      }
                    : undefined,
                timestamp: t.created_at
                  ? new Date(t.created_at).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })
                  : "",
              });
            }
            if (mapped.length > 0) {
              setTurnsHistory((prev) => (prev.length === 0 ? mapped : prev));
              const lastAi = [...mapped].reverse().find((m) => m.speaker === "AI");
              if (lastAi && !latestAiPromptRef.current) {
                setLatestAiPrompt(lastAi.text);
                latestAiPromptRef.current = lastAi.text;
              }
            }
          }
        }
      } catch (err) {
        console.warn("[InterviewRoom] Không thể tải thông tin session trước:", err);
      }
    }
    fetchSession();
  }, [sessionId]);

  const handleStartInterview = useCallback(() => {
    setIsStarted(true);
    try {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioContextRef.current) {
        audioContextRef.current = new AudioContextClass();
      }
      if (audioContextRef.current.state === "suspended") {
        audioContextRef.current.resume();
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        // Nạp trước danh sách giọng đọc tiếng Việt trong user gesture
        window.speechSynthesis.getVoices();
      }
    } catch (e) {
      console.warn("[AudioContext] Mở trước AudioContext thất bại:", e);
    }
  }, []);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* HEADER */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur-md px-6 py-3 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center space-x-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Radio className="w-5 h-5 text-white animate-pulse" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="font-bold text-base text-white tracking-tight">SmartHire Socratic AI Interview</h1>
              <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                FSM v2.0
              </span>
            </div>
            <p className="text-xs text-slate-400">
              {jobTitle} • {candidateName}
            </p>
          </div>
        </div>

        {/* TIẾN ĐỘ & TIMER */}
        <div className="flex items-center space-x-6">
          <div className="flex items-center space-x-2 bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-700/60">
            <Clock className="w-4 h-4 text-amber-400" />
            <span className="font-mono text-sm font-semibold text-amber-300">{formatTime(timeLeftSec)}</span>
          </div>

          <div className="flex items-center space-x-2 bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-700/60">
            <span className="text-xs text-slate-400">Câu hỏi:</span>
            <span className="text-sm font-bold text-indigo-400">
              {Math.min(currentQIdx + 1, totalQuestions)} / {totalQuestions}
            </span>
            {isFollowUp && (
              <span className="ml-1 px-1.5 py-0.5 text-[10px] uppercase font-bold rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                Hỏi xoáy
              </span>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <div
              className={`w-2.5 h-2.5 rounded-full ${
                wsStatus === "connected"
                  ? "bg-emerald-400 shadow-md shadow-emerald-400/50"
                  : wsStatus === "connecting"
                  ? "bg-amber-400 animate-ping"
                  : "bg-rose-500"
              }`}
            />
            <span className="text-xs font-medium text-slate-400">
              {wsStatus === "connected" ? "Real-time Online" : wsStatus === "connecting" ? "Kết nối..." : "Mất kết nối"}
            </span>
            {wsStatus === "disconnected" && !isInterviewFinished && (
              <button
                onClick={handleReconnect}
                className="ml-2 px-2.5 py-0.5 text-[11px] font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/30 rounded-md hover:bg-rose-500/30 transition cursor-pointer"
              >
                Kết nối lại
              </button>
            )}
          </div>
        </div>
      </header>

      {/* MODAL CHECK-IN THIẾT BỊ NẾU CHƯA BẤM VÀO PHÒNG */}
      {!isStarted && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-8 shadow-2xl space-y-6 text-center">
            <div className="w-16 h-16 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 text-indigo-400 flex items-center justify-center mx-auto">
              <Headphones className="w-8 h-8" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white mb-2">Sẵn sàng bước vào phòng phỏng vấn AI</h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Hệ thống sử dụng giọng nói trực tiếp qua Micro. Bạn hãy đeo tai nghe và ngồi trong không gian yên tĩnh để có chất lượng nhận diện tốt nhất.
              </p>
            </div>

            <div className="bg-slate-800/60 rounded-xl p-4 text-left space-y-2 border border-slate-700/50 text-xs text-slate-300">
              <div className="flex items-center space-x-2 text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                <span>Dual-Threshold VAD: Tự động phát hiện khi bạn nói xong</span>
              </div>
              <div className="flex items-center space-x-2 text-indigo-400">
                <ShieldCheck className="w-4 h-4" />
                <span>Barge-in: Được phép nói đè ngắt lời AI nếu cần</span>
              </div>
              <div className="flex items-center space-x-2 text-amber-400">
                <Zap className="w-4 h-4" />
                <span>Độ trễ toàn trình siêu tốc khoảng 1.4 giây</span>
              </div>
              <div className="flex items-center space-x-2 text-sky-400">
                <AlertTriangle className="w-4 h-4" />
                <span>Giám sát Liêm chính AI: Theo dõi chuyển tab, khuôn mặt &amp; khẩu hình</span>
              </div>
            </div>

            <button
              onClick={handleStartInterview}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-semibold flex items-center justify-center space-x-2 shadow-lg shadow-indigo-600/30 transition-all duration-200"
            >
              <span>Bắt đầu phỏng vấn ngay</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* CẢNH BÁO GIÁM SÁT LIÊM CHÍNH REALTIME CHO ỨNG VIÊN */}
      {proctoringBanner && isStarted && !isInterviewFinished && (
        <div className="max-w-7xl w-full mx-auto px-6 pt-4">
          <div
            className={`px-4 py-3 rounded-xl border flex items-center justify-between text-xs font-semibold shadow-lg ${
              proctoringBanner.severity === "HIGH" || integrityStatus === "HIGH_RISK"
                ? "bg-rose-950/90 border-rose-500/60 text-rose-200"
                : "bg-amber-950/90 border-amber-500/50 text-amber-200"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
              <span>{proctoringBanner.message}</span>
            </div>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-black/30 shrink-0 ml-3">
              Risk: {proctoringRisk}/100
            </span>
          </div>
        </div>
      )}

      {/* MAIN CONTENT WORKSPACE */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-6 grid grid-cols-12 gap-6">
        {/* CỘT TRÁI (7 CỘT): TRỢ LÝ AI & DIỄN BIẾN PHỎNG VẤN */}
        <div className="col-span-12 lg:col-span-7 flex flex-col space-y-5">
          {/* AI INTERVIEWER CARD */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl relative overflow-hidden">
            {/* Hiệu ứng nền khi AI đang nói */}
            {isAiSpeaking && (
              <div className="absolute inset-0 bg-indigo-600/5 pointer-events-none animate-pulse" />
            )}

            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center space-x-3">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-300 ${
                  isAiSpeaking
                    ? "bg-gradient-to-tr from-indigo-500 to-violet-500 ring-4 ring-indigo-500/30 scale-105"
                    : "bg-slate-800 text-slate-300"
                }`}>
                  <Sparkles className={`w-6 h-6 ${isAiSpeaking ? "text-white animate-spin" : "text-slate-400"}`} />
                </div>
                <div>
                  <h3 className="font-semibold text-white flex items-center space-x-2">
                    <span>Principal Tech Lead AI</span>
                    {isAiSpeaking ? (
                      <span className="flex items-center text-xs text-indigo-400 font-medium space-x-1">
                        <Volume2 className="w-3.5 h-3.5 animate-bounce" />
                        <span>Đang nói...</span>
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500 flex items-center space-x-1">
                        <VolumeX className="w-3.5 h-3.5" />
                        <span>Đang lắng nghe</span>
                      </span>
                    )}
                  </h3>
                  <div className="flex items-center space-x-2">
                    <p className="text-xs text-slate-400">Giọng đọc: {audioSourceLabel}</p>
                    {latestAiPrompt && (
                      <button
                        type="button"
                        onClick={handleReplayQuestion}
                        className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-slate-800 hover:bg-indigo-600/30 border border-slate-700 hover:border-indigo-500/50 text-[11px] text-indigo-300 transition cursor-pointer"
                        title="Phát lại câu hỏi hiện tại"
                      >
                        <Volume2 className="w-3 h-3" />
                        <span>Nghe lại</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* LATENCY BADGE */}
              {latencies.total > 0 && (
                <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-slate-800/80 border border-slate-700/60 text-[11px] text-slate-400">
                  <Activity className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Latency: {latencies.total}ms</span>
                </div>
              )}
            </div>

            {/* BÁO LỖI PHIÊN NẾU CÓ */}
            {sessionError && (
              <div className="mb-4 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between text-xs text-rose-300">
                <div className="flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{sessionError}</span>
                </div>
                <button
                  onClick={handleReconnect}
                  className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-semibold text-[11px] transition cursor-pointer"
                >
                  Thử lại
                </button>
              </div>
            )}

            {/* NỘI DUNG CÂU NÓI CỦA AI */}
            <div className="min-h-[100px] p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 text-slate-200 leading-relaxed text-sm">
              {latestAiPrompt || "Chào mừng bạn đến với phòng phỏng vấn trực tuyến. AI đang khởi tạo câu hỏi đầu tiên..."}
            </div>

            {/* TRẠNG THÁI PIPELINE ANIMATION & ĐIỀU KHIỂN LƯỢT NÓI */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center space-x-2 text-slate-400">
                <span
                  className={`w-2 h-2 rounded-full ${
                    wsStatus !== "connected"
                      ? "bg-amber-500"
                      : isPendingSend
                      ? "bg-amber-400 animate-ping"
                      : isUserSpeaking
                      ? "bg-emerald-400 animate-ping"
                      : "bg-indigo-500 animate-ping"
                  }`}
                />
                <span>
                  {wsStatus === "connecting"
                    ? "Đang kết nối tới máy chủ phỏng vấn AI..."
                    : wsStatus === "disconnected"
                    ? "Mất kết nối tới phòng phỏng vấn AI."
                    : isAwaitingAiAudio
                    ? "Đang chuẩn bị giọng đọc câu hỏi..."
                    : isAiSpeaking
                    ? "AI đang đọc câu hỏi, mic sẽ mở khi đọc xong..."
                    : pipelineStage === "TRANSCRIBING"
                    ? "Đang nhận diện giọng nói..."
                    : pipelineStage === "EVALUATING_SOCRATIC_FSM"
                    ? "Kỹ sư Trưởng AI đang phân tích câu trả lời..."
                    : pipelineStage === "SYNTHESIZING_SPEECH"
                    ? "Đang tổng hợp giọng nói phản hồi..."
                    : isPendingSend
                    ? "Sắp gửi câu trả lời... (Nói tiếp để giữ mic)"
                    : isUserSpeaking
                    ? autoSendMode
                      ? "Đang thu âm câu trả lời của bạn..."
                      : "Đang ghi âm (Chế độ Thủ công — bấm Gửi khi nói xong)..."
                    : "Sẵn sàng lắng nghe câu trả lời của bạn"}
                </span>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setAutoSendMode((prev) => !prev)}
                  title="Chuyển chế độ tự động ngắt câu khi im lặng hoặc giữ mic nói dài thủ công"
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
                    autoSendMode
                      ? "bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700/80"
                      : "bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25"
                  }`}
                >
                  {autoSendMode ? "Ngắt tự động (3s)" : "Giữ mic nói dài (Thủ công)"}
                </button>

                {isUserSpeaking && (
                  <>
                    <button
                      onClick={discardCurrentTurn}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 border border-slate-700 hover:border-rose-500/40 text-xs transition cursor-pointer"
                    >
                      Nói lại
                    </button>
                    <button
                      onClick={forceStopTurn}
                      className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-sm transition cursor-pointer"
                    >
                      Gửi câu trả lời (Space)
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* LỊCH SỬ DIỄN BIẾN PHIÊN (TRANSCRIPT STREAM) */}
          <div className="flex-1 bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col overflow-hidden max-h-[380px]">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center justify-between">
              <span>Biên bản Hội thoại Thời gian thực</span>
              <span className="text-[10px] text-slate-500">{turnsHistory.length} lượt</span>
            </h4>

            <div className="flex-1 overflow-y-auto space-y-3 pr-2 scrollbar-thin scrollbar-thumb-slate-800">
              {turnsHistory.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-600 text-xs italic">
                  Chưa có lượt trao đổi nào.
                </div>
              ) : (
                turnsHistory.map((t, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-xl text-xs leading-relaxed ${
                      t.speaker === "AI"
                        ? "bg-slate-800/50 border border-slate-700/50 text-slate-200"
                        : "bg-indigo-950/40 border border-indigo-800/40 text-indigo-100 ml-4"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1 text-[10px] text-slate-400">
                      <span className="font-semibold text-slate-300">
                        {t.speaker === "AI" ? "Principal AI" : candidateName}
                      </span>
                      <span>{t.timestamp}</span>
                    </div>
                    <p>{t.text}</p>

                    {/* HIỂN THỊ BADGE ĐÁNH GIÁ SOCRATIC CHO LƯỢT ỨNG VIÊN */}
                    {t.qualityBadge && (
                      <div className="mt-2 pt-2 border-t border-slate-800 flex items-center space-x-2 text-[10px]">
                        <span
                          className={`px-1.5 py-0.5 rounded font-bold ${
                            t.qualityBadge.answer_quality === "EXCELLENT"
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                              : t.qualityBadge.answer_quality === "SHALLOW"
                              ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                              : "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30"
                          }`}
                        >
                          {t.qualityBadge.answer_quality}
                        </span>
                        <span className="text-slate-400">Chiến lược: {t.qualityBadge.probe_strategy}</span>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* CỘT PHẢI (5 CỘT): CAMERA, VAD ENERGY BAR & BARGE-IN CONTROL */}
        <div className="col-span-12 lg:col-span-5 flex flex-col space-y-5">
          {/* CAMERA FEED & PROCTORING */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl flex flex-col items-center">
            <div className="w-full aspect-video rounded-xl bg-slate-950 border border-slate-800 overflow-hidden relative shadow-inner">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover transform -scale-x-100"
              />

              {/* OVERLAY BADGE TRÊN CAMERA */}
              <div className="absolute top-3 left-3 flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-slate-900/85 backdrop-blur-md border border-slate-700/60 text-[11px]">
                <span
                  className={`w-2 h-2 rounded-full animate-pulse ${
                    integrityStatus === "HIGH_RISK"
                      ? "bg-rose-500"
                      : integrityStatus === "WARNING"
                      ? "bg-amber-400"
                      : "bg-emerald-400"
                  }`}
                />
                <span className={integrityStatus === "HIGH_RISK" ? "text-rose-300 font-semibold" : "text-emerald-400"}>
                  {visionMode === "MEDIAPIPE_WASM"
                    ? `AI Proctoring (${activeFacesCount} mặt)`
                    : "Giám sát Trình duyệt Bật"}
                </span>
              </div>

              {proctoringRisk > 0 && (
                <div
                  className={`absolute top-3 right-3 px-2 py-1 rounded-md text-[10px] font-bold backdrop-blur-md border ${
                    proctoringRisk >= 40
                      ? "bg-rose-950/85 border-rose-500/50 text-rose-300"
                      : "bg-amber-950/85 border-amber-500/50 text-amber-300"
                  }`}
                >
                  Cảnh báo: {proctoringRisk}/100
                </div>
              )}
            </div>

            {/* THANH ĐO NĂNG LƯỢNG ÂM THANH RMS (VAD ENERGY METER) */}
            <div className="w-full mt-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="flex items-center space-x-1.5">
                  <Mic className={`w-3.5 h-3.5 ${isUserSpeaking ? "text-emerald-400 animate-bounce" : "text-slate-500"}`} />
                  <span>Cường độ âm thanh (RMS):</span>
                </span>
                <span className="font-mono text-[11px] text-slate-300">{(rmsVolume * 100).toFixed(1)}%</span>
              </div>

              {/* Progress bar mức âm thanh */}
              <div className="w-full h-2.5 bg-slate-950 rounded-full overflow-hidden p-0.5 border border-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-75 ${
                    isUserSpeaking ? "bg-gradient-to-r from-emerald-500 to-teal-400" : "bg-slate-700"
                  }`}
                  style={{ width: `${Math.min(100, rmsVolume * 350)}%` }}
                />
              </div>

              <p className="text-[10px] text-slate-500 italic text-center">
                {isUserSpeaking ? "Đang phát hiện tiếng nói của bạn..." : "Hệ thống tự động lắng nghe khi bạn nói"}
              </p>
            </div>
          </div>

          {/* BẢNG ĐIỀU KHIỂN & TRỢ GIÚP */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center space-x-1.5">
              <Zap className="w-4 h-4 text-amber-400" />
              <span>Quyền điều khiển Ứng viên</span>
            </h4>

            {/* NÚT BARGE-IN */}
            <button
              onClick={handleBargeIn}
              disabled={!isAiSpeaking}
              className={`w-full py-3 rounded-xl border text-xs font-semibold flex items-center justify-center space-x-2 transition-all ${
                isAiSpeaking
                  ? "bg-rose-500/10 border-rose-500/30 text-rose-300 hover:bg-rose-500/20 shadow-lg shadow-rose-500/10 cursor-pointer"
                  : "bg-slate-800/40 border-slate-800 text-slate-600 cursor-not-allowed"
              }`}
            >
              <MicOff className="w-4 h-4" />
              <span>Ngắt lời AI để nói ngay (Barge-in)</span>
            </button>

            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-2 text-xs text-slate-400">
              <div className="flex items-start space-x-2">
                <HelpCircle className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                <span>Bạn có thể nói: <i>"Chị có thể nhắc lại câu hỏi được không ạ?"</i> nếu chưa nghe rõ.</span>
              </div>
              <div className="flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>Thời gian tối đa cho 1 câu trả lời là 90 giây.</span>
              </div>
            </div>

            {/* NÚT RỜI PHÒNG / NỘP BÀI SỚM */}
            {isInterviewFinished ? (
              <button
                onClick={() => router.push("/candidate/applications")}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition cursor-pointer"
              >
                Buổi phỏng vấn đã hoàn tất — Xem trạng thái hồ sơ
              </button>
            ) : (
              isStarted &&
              turnsHistory.some((t) => t.speaker === "CANDIDATE") && (
                <button
                  onClick={handleFinishInterviewEarly}
                  className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-semibold text-xs transition cursor-pointer"
                >
                  Kết thúc sớm &amp; Nộp kết quả phỏng vấn
                </button>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function InterviewRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center font-sans">
          <div className="flex flex-col items-center space-y-4">
            <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm font-medium text-slate-400">Đang chuẩn bị phòng phỏng vấn AI Socratic...</p>
          </div>
        </div>
      }
    >
      <InterviewRoomContent />
    </Suspense>
  );
}
