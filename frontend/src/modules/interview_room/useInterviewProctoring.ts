"use client";

import { useEffect, useRef, useState, useCallback, RefObject } from "react";

export interface ProctoringViolationPayload {
  event_code: string;
  duration_ms: number;
  question_idx: number;
  detail: string;
  timestamp: string;
  evidence_image?: string | null;
}

interface UseInterviewProctoringOptions {
  videoRef: RefObject<HTMLVideoElement | null>;
  videoStream: MediaStream | null;
  isUserSpeaking: boolean;
  currentQIdx: number;
  enabled: boolean;
  onViolation: (payload: ProctoringViolationPayload) => void;
}

const MEDIAPIPE_WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm";
const FACE_LANDMARKER_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

function captureVideoSnapshot(video: HTMLVideoElement | null): string | null {
  if (!video || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }
  try {
    const canvas = document.createElement("canvas");
    const targetW = 320;
    const targetH = Math.max(180, Math.round((video.videoHeight / video.videoWidth) * targetW));
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, targetW, targetH);
    return canvas.toDataURL("image/jpeg", 0.62);
  } catch {
    return null;
  }
}

export function useInterviewProctoring({
  videoRef,
  videoStream,
  isUserSpeaking,
  currentQIdx,
  enabled,
  onViolation,
}: UseInterviewProctoringOptions) {
  const [visionMode, setVisionMode] = useState<"LOADING" | "MEDIAPIPE_WASM" | "BROWSER_ONLY">("LOADING");
  const [activeFacesCount, setActiveFacesCount] = useState<number>(1);
  const [latestWarning, setLatestWarning] = useState<{ code: string; message: string; at: number } | null>(null);

  const isUserSpeakingRef = useRef(isUserSpeaking);
  const currentQIdxRef = useRef(currentQIdx);
  const onViolationRef = useRef(onViolation);
  const lastEmittedAtRef = useRef<Record<string, number>>({});

  useEffect(() => {
    isUserSpeakingRef.current = isUserSpeaking;
  }, [isUserSpeaking]);

  useEffect(() => {
    currentQIdxRef.current = currentQIdx;
  }, [currentQIdx]);

  useEffect(() => {
    onViolationRef.current = onViolation;
  }, [onViolation]);

  const emitViolation = useCallback(
    (
      eventCode: string,
      durationMs: number,
      detail: string,
      userMessage: string,
      withSnapshot: boolean = false,
      cooldownMs: number = 10000
    ) => {
      const now = Date.now();
      const lastTime = lastEmittedAtRef.current[eventCode] || 0;
      if (now - lastTime < cooldownMs) return;
      lastEmittedAtRef.current[eventCode] = now;

      const evidenceImage = withSnapshot ? captureVideoSnapshot(videoRef.current) : null;
      setLatestWarning({ code: eventCode, message: userMessage, at: now });

      onViolationRef.current({
        event_code: eventCode,
        duration_ms: Math.round(durationMs),
        question_idx: currentQIdxRef.current,
        detail,
        timestamp: new Date().toISOString(),
        evidence_image: evidenceImage,
      });
    },
    [videoRef]
  );

  // 1. Tầng Browser & Environment Proctoring (Tab switch, Blur, Copy, Camera Hardware)
  useEffect(() => {
    if (!enabled) return;

    let hiddenAt: number | null = null;
    let blurredAt: number | null = null;
    let hiddenEmittedForCurrentLeave = false;
    let blurEmittedForCurrentLeave = false;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        hiddenAt = Date.now();
        hiddenEmittedForCurrentLeave = false;
      } else if (hiddenAt !== null) {
        const dur = Date.now() - hiddenAt;
        if (!hiddenEmittedForCurrentLeave && dur >= 2000) {
          emitViolation(
            "TAB_SWITCH",
            dur,
            `Ứng viên chuyển sang tab khác hoặc ẩn trình duyệt trong ${(dur / 1000).toFixed(1)}s`,
            "Phát hiện bạn vừa rời khỏi tab phỏng vấn. Vui lòng không chuyển tab trong suốt buổi phỏng vấn.",
            true
          );
        }
        hiddenAt = null;
      }
    };

    const handleWindowBlur = () => {
      if (!document.hidden) {
        blurredAt = Date.now();
        blurEmittedForCurrentLeave = false;
      }
    };

    const handleWindowFocus = () => {
      if (blurredAt !== null) {
        const dur = Date.now() - blurredAt;
        if (!blurEmittedForCurrentLeave && !document.hidden && dur >= 2500) {
          emitViolation(
            "WINDOW_BLUR",
            dur,
            `Cửa sổ phỏng vấn mất tiêu điểm trong ${(dur / 1000).toFixed(1)}s (nghi vấn mở ứng dụng/màn hình khác)`,
            "Phát hiện bạn vừa thao tác trên cửa sổ/ứng dụng khác. Vui lòng giữ tập trung trên màn hình phỏng vấn.",
            true
          );
        }
        blurredAt = null;
      }
    };

    const handleCopyOrCut = () => {
      emitViolation(
        "COPY_ATTEMPT",
        0,
        "Ứng viên thực hiện thao tác sao chép (Copy/Cut) trong phòng phỏng vấn",
        "Hạn chế thao tác sao chép nội dung trong phòng phỏng vấn.",
        false,
        12000
      );
    };

    // Kiểm tra chủ động mỗi 1s nếu ứng viên giữ tab ẩn hoặc cửa sổ mất focus quá lâu chưa quay lại
    const stayAwayCheckId = setInterval(() => {
      const now = Date.now();
      if (hiddenAt !== null && !hiddenEmittedForCurrentLeave && now - hiddenAt >= 5000) {
        hiddenEmittedForCurrentLeave = true;
        emitViolation(
          "TAB_SWITCH",
          now - hiddenAt,
          "Ứng viên rời khỏi tab phỏng vấn trên 5 giây",
          "Bạn đang rời khỏi tab phỏng vấn quá 5 giây. Hành vi này đã được ghi nhận vào báo cáo.",
          false
        );
      } else if (blurredAt !== null && !blurEmittedForCurrentLeave && !document.hidden && now - blurredAt >= 5000) {
        blurEmittedForCurrentLeave = true;
        emitViolation(
          "WINDOW_BLUR",
          now - blurredAt,
          "Cửa sổ phỏng vấn mất tiêu điểm trên 5 giây",
          "Cửa sổ phỏng vấn bị mất tiêu điểm quá 5 giây. Vui lòng quay lại màn hình chính.",
          true
        );
      }
    }, 1000);

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("focus", handleWindowFocus);
    document.addEventListener("copy", handleCopyOrCut);
    document.addEventListener("cut", handleCopyOrCut);

    return () => {
      clearInterval(stayAwayCheckId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("focus", handleWindowFocus);
      document.removeEventListener("copy", handleCopyOrCut);
      document.removeEventListener("cut", handleCopyOrCut);
    };
  }, [enabled, emitViolation]);

  // Kiểm tra thiết bị Camera (Virtual Cam / Tắt Cam)
  useEffect(() => {
    if (!enabled) return;
    if (!videoStream) {
      const noCamTimer = setTimeout(() => {
        emitViolation(
          "CAMERA_DISABLED",
          4000,
          "Không nhận được luồng video từ Camera của ứng viên",
          "Không phát hiện tín hiệu Camera. Vui lòng bật quyền truy cập Camera để đảm bảo tính minh bạch.",
          false,
          30000
        );
      }, 4000);
      return () => clearTimeout(noCamTimer);
    }

    const track = videoStream.getVideoTracks()[0];
    if (!track) return;

    const labelLower = (track.label || "").toLowerCase();
    const virtualKeywords = ["obs", "manycam", "snap camera", "youcam", "splitcam", "virtual"];
    if (virtualKeywords.some((kw) => labelLower.includes(kw))) {
      emitViolation(
        "VIRTUAL_CAMERA_DETECTED",
        0,
        `Phát hiện thiết bị camera ảo: "${track.label}"`,
        `Hệ thống phát hiện nguồn video từ phần mềm camera ảo (${track.label}). Vui lòng sử dụng webcam thật.`,
        true,
        45000
      );
    }

    const handleEnded = () => {
      emitViolation(
        "CAMERA_DISABLED",
        0,
        "Luồng video Camera bị ngắt kết nối giữa phiên phỏng vấn",
        "Camera của bạn vừa bị tắt hoặc ngắt kết nối. Vui lòng bật lại Camera ngay.",
        false,
        20000
      );
    };

    track.addEventListener("ended", handleEnded);
    return () => {
      track.removeEventListener("ended", handleEnded);
    };
  }, [enabled, videoStream, emitViolation]);

  // 2. Tầng AI Thị giác MediaPipe Face Landmarker WASM (Đa khuôn mặt, Gaze, Head Pose, Lip-Sync vs VAD)
  useEffect(() => {
    if (!enabled || !videoStream) return;

    let isDisposed = false;
    let scanIntervalId: NodeJS.Timeout | null = null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let faceLandmarker: any = null;

    let multiFaceStartAt: number | null = null;
    let missingFaceStartAt: number | null = null;
    let avertedStartAt: number | null = null;
    let lookingDownStartAt: number | null = null;

    let speakingStartedAt: number | null = null;
    let lastMouthMovedAt: number = Date.now();

    async function initMediaPipe() {
      // MediaPipe WASM (vision_wasm_internal.js) bind cứng `var err = console.error.bind(console)` lúc nạp module,
      // nên phải lọc tiền tố INFO của TFLite trước khi gọi forVisionTasks/createFromOptions rồi khôi phục ngay.
      const origConsoleError = console.error;
      console.error = (...args: unknown[]) => {
        const first = typeof args[0] === "string" ? args[0] : "";
        if (first.includes("INFO: Created TensorFlow Lite XNNPACK delegate")) return;
        origConsoleError.apply(console, args);
      };
      try {
        setVisionMode("LOADING");
        const vision = await import("@mediapipe/tasks-vision");
        const fileset = await vision.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);

        const baseOpts = {
          modelAssetPath: FACE_LANDMARKER_MODEL_URL,
          delegate: "GPU" as const,
        };

        try {
          faceLandmarker = await vision.FaceLandmarker.createFromOptions(fileset, {
            baseOptions: baseOpts,
            runningMode: "VIDEO",
            numFaces: 3,
            outputFaceBlendshapes: true,
            outputFacialTransformationMatrixes: true,
          });
        } catch {
          faceLandmarker = await vision.FaceLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: FACE_LANDMARKER_MODEL_URL, delegate: "CPU" },
            runningMode: "VIDEO",
            numFaces: 3,
            outputFaceBlendshapes: true,
            outputFacialTransformationMatrixes: true,
          });
        }
        console.error = origConsoleError;

        if (isDisposed) {
          faceLandmarker?.close?.();
          return;
        }
        setVisionMode("MEDIAPIPE_WASM");

        // Quét khung hình mỗi 400ms (~2.5 FPS) để tối ưu CPU
        scanIntervalId = setInterval(() => {
          if (isDisposed || !faceLandmarker || !videoRef.current) return;
          const video = videoRef.current;
          if (video.readyState < 2 || video.videoWidth === 0) return;

          const now = Date.now();
          let result;
          try {
            result = faceLandmarker.detectForVideo(video, performance.now());
          } catch {
            return;
          }

          const numFaces = result?.faceLandmarks?.length || 0;
          setActiveFacesCount(numFaces);

          // A. Phát hiện nhiều khuôn mặt (người nhắc bài)
          if (numFaces >= 2) {
            if (!multiFaceStartAt) multiFaceStartAt = now;
            if (now - multiFaceStartAt >= 1500) {
              emitViolation(
                "MULTIPLE_FACES",
                now - multiFaceStartAt,
                `Phát hiện ${numFaces} khuôn mặt trong khung hình camera`,
                "Phát hiện có nhiều hơn 1 khuôn mặt trong khung hình. Vui lòng đảm bảo chỉ mình bạn tham gia phỏng vấn.",
                true,
                12000
              );
              multiFaceStartAt = now;
            }
          } else {
            multiFaceStartAt = null;
          }

          // B. Phát hiện vắng mặt / che camera
          if (numFaces === 0) {
            if (!missingFaceStartAt) missingFaceStartAt = now;
            if (now - missingFaceStartAt >= 4000) {
              emitViolation(
                "FACE_MISSING",
                now - missingFaceStartAt,
                "Không phát hiện khuôn mặt nào trước Camera quá 4 giây",
                "Không thấy khuôn mặt của bạn trên Camera. Vui lòng ngồi ngay ngắn trước ống kính.",
                true,
                12000
              );
              missingFaceStartAt = now;
            }
            avertedStartAt = null;
            lookingDownStartAt = null;
            return;
          } else {
            missingFaceStartAt = null;
          }

          // C. Phân tích góc đầu (Head Pose) & Hướng mắt (Blendshapes)
          let yawDeg = 0;
          let pitchDeg = 0;
          const matrixData = result?.facialTransformationMatrixes?.[0]?.data;
          if (matrixData && matrixData.length >= 12) {
            yawDeg = Math.atan2(matrixData[8], matrixData[10]) * (180 / Math.PI);
            const sinPitch = Math.max(-1, Math.min(1, -matrixData[9]));
            pitchDeg = Math.asin(sinPitch) * (180 / Math.PI);
          }

          const categories = result?.faceBlendshapes?.[0]?.categories || [];
          const getBlend = (name: string): number => {
            const found = categories.find((c: { categoryName: string; score: number }) => c.categoryName === name);
            return found ? found.score : 0;
          };

          const eyeOutL = getBlend("eyeLookOutLeft");
          const eyeInR = getBlend("eyeLookInRight");
          const eyeInL = getBlend("eyeLookInLeft");
          const eyeOutR = getBlend("eyeLookOutRight");
          const eyeDownAvg = (getBlend("eyeLookDownLeft") + getBlend("eyeLookDownRight")) / 2;
          const horizontalEyeScore = Math.max((eyeOutL + eyeInR) / 2, (eyeInL + eyeOutR) / 2);

          // C1. Cúi xuống nhìn điện thoại / tài liệu
          const isLookingDown = pitchDeg < -20 || (eyeDownAvg > 0.65 && pitchDeg < -8);
          if (isLookingDown) {
            if (!lookingDownStartAt) lookingDownStartAt = now;
            if (now - lookingDownStartAt >= 3000) {
              emitViolation(
                "LOOKING_DOWN",
                now - lookingDownStartAt,
                `Ứng viên cúi nhìn xuống quá 3s (Pitch=${pitchDeg.toFixed(1)}°)`,
                "Hệ thống phát hiện bạn thường xuyên cúi nhìn xuống ngoài màn hình. Vui lòng nhìn thẳng khi trả lời.",
                true,
                12000
              );
              lookingDownStartAt = now;
            }
          } else {
            lookingDownStartAt = null;
          }

          // C2. Quay đầu hoặc liếc mắt lệch màn hình quá 3.5s
          const isGazeAverted = Math.abs(yawDeg) > 25 || horizontalEyeScore > 0.68;
          if (isGazeAverted) {
            if (!avertedStartAt) avertedStartAt = now;
            if (now - avertedStartAt >= 3500) {
              emitViolation(
                "GAZE_AVERTED",
                now - avertedStartAt,
                `Ứng viên nhìn lệch khỏi màn hình quá 3.5s (Yaw=${yawDeg.toFixed(1)}°)`,
                "Phát hiện ánh mắt/hướng đầu lệch khỏi màn hình quá lâu. Vui lòng tập trung nhìn vào màn hình chính.",
                true,
                12000
              );
              avertedStartAt = now;
            }
          } else {
            avertedStartAt = null;
          }

          // D. Khớp khẩu hình miệng vs Tín hiệu Micro (Lip-Sync vs VAD)
          const jawOpen = getBlend("jawOpen");
          if (isUserSpeakingRef.current) {
            if (!speakingStartedAt) {
              speakingStartedAt = now;
              lastMouthMovedAt = now;
            }
            if (jawOpen >= 0.045) {
              lastMouthMovedAt = now;
            }
            if (now - speakingStartedAt >= 2500 && now - lastMouthMovedAt >= 2300) {
              emitViolation(
                "LIP_VOICE_MISMATCH",
                now - lastMouthMovedAt,
                `Micro thu giọng nói nhưng khẩu hình miệng không cử động trong ${((now - lastMouthMovedAt) / 1000).toFixed(1)}s`,
                "Phát hiện âm thanh giọng nói nhưng khẩu hình không khớp trên camera. Đảm bảo không có người khác nói hộ.",
                true,
                15000
              );
              lastMouthMovedAt = now;
            }
          } else {
            speakingStartedAt = null;
            lastMouthMovedAt = now;
          }
        }, 400);
      } catch (err) {
        console.warn("[Proctoring] Không thể nạp MediaPipe WASM, dùng chế độ Browser Proctoring dự phòng:", err);
        if (!isDisposed) {
          setVisionMode("BROWSER_ONLY");
        }
      } finally {
        console.error = origConsoleError;
      }
    }

    initMediaPipe();

    return () => {
      isDisposed = true;
      if (scanIntervalId) clearInterval(scanIntervalId);
      try {
        faceLandmarker?.close?.();
      } catch {}
    };
  }, [enabled, videoStream, videoRef, emitViolation]);

  return {
    visionMode,
    activeFacesCount,
    latestWarning,
  };
}
