import { useEffect, useRef, useState } from "react";
import { createIdea, fetchHealth, refineIdea, transcribeAudio, updateIdea } from "@/lib/api/client";

export function useUserDashboard() {
  const [rawText, setRawText] = useState("");
  const [instruction, setInstruction] = useState("");
  const [refinedText, setRefinedText] = useState("");
  const [status, setStatus] = useState("Ready");
  const [health, setHealth] = useState("Checking API...");
  const [isRefining, setIsRefining] = useState(false);
  const [metadata, setMetadata] = useState({
    title: "",
    summary: "",
    tags: [],
    category: "",
  });
  const [savedIdeaId, setSavedIdeaId] = useState(null);
  const [saveVersion, setSaveVersion] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [canUseVoice, setCanUseVoice] = useState(false);
  const [micPhase, setMicPhase] = useState("idle");
  const [micStatus, setMicStatus] = useState("Mic idle");
  const [micEvent, setMicEvent] = useState("idle");
  const [heardChars, setHeardChars] = useState(0);
  const [activeField, setActiveField] = useState("raw");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [waveformBars, setWaveformBars] = useState(() => Array.from({ length: 20 }, () => 0));
  const [micLevel, setMicLevel] = useState(0);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const sourceNodeRef = useRef(null);
  const animationRef = useRef(null);
  const recordingTimerRef = useRef(null);
  const activeFieldRef = useRef("raw");
  const rawTextRef = useRef("");
  const instructionRef = useRef("");
  const captureTargetRef = useRef("raw");

  useEffect(() => {
    rawTextRef.current = rawText;
  }, [rawText]);

  useEffect(() => {
    instructionRef.current = instruction;
  }, [instruction]);

  useEffect(() => {
    (async () => {
      try {
        const healthText = await fetchHealth();
        setHealth(healthText);
      } catch (_err) {
        setHealth("API unavailable");
      }
    })();

    if (typeof window !== "undefined") {
      const supported =
        typeof window.MediaRecorder !== "undefined" &&
        !!navigator?.mediaDevices?.getUserMedia;
      setCanUseVoice(supported);
      setMicStatus(supported ? "Mic ready" : "Mic not supported in this browser");
      setMicEvent(supported ? "ready" : "unsupported");
    }

    return () => {
      cleanupAudioCapture();
    };
  }, []);

  async function onRefine(event) {
    event.preventDefault();
    if (!rawText.trim()) {
      setStatus("Add your rough idea first.");
      return;
    }

    setIsRefining(true);
    setStatus("Refining your draft...");
    try {
      const result = await refineIdea({
        raw_text: rawText,
        current_refined_text: refinedText,
        instruction,
        style: "medium",
      });

      setRefinedText(result.refined_text || "");
      setMetadata({
        title: result.suggested_title || "",
        summary: result.suggested_summary || "",
        tags: Array.isArray(result.suggested_tags) ? result.suggested_tags : [],
        category: result.suggested_category || "",
      });
      setStatus("Draft refined.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Refine failed.");
    } finally {
      setIsRefining(false);
    }
  }

  function clearAll() {
    setRawText("");
    setInstruction("");
    setRefinedText("");
    setMetadata({ title: "", summary: "", tags: [], category: "" });
    setSavedIdeaId(null);
    setSaveVersion(0);
    setInterimTranscript("");
    setHeardChars(0);
    setWaveformBars(Array.from({ length: 20 }, () => 0));
    setMicLevel(0);
    setRecordingSeconds(0);
    setMicStatus(canUseVoice ? "Mic ready" : "Mic idle");
    setMicPhase("idle");
    setMicEvent(canUseVoice ? "ready" : "idle");
    setStatus("Cleared. Ready for a new idea.");
  }

  async function saveDraft() {
    if (!rawText.trim() || !refinedText.trim()) {
      setStatus("Refine your idea first, then save.");
      return;
    }

    setIsSaving(true);
    setStatus("Saving draft...");
    const payload = {
      title: metadata.title?.trim() || "Untitled Idea",
      summary: metadata.summary?.trim() || refinedText.slice(0, 220),
      category: metadata.category?.trim() || "general",
      tags: Array.isArray(metadata.tags) ? metadata.tags : [],
      raw_text: rawText,
      refined_text: refinedText,
    };

    try {
      let result;
      if (savedIdeaId) {
        result = await updateIdea(savedIdeaId, payload);
      } else {
        result = await createIdea(payload);
        setSavedIdeaId(result.idea_id);
      }

      setSaveVersion(result.version_number || 0);
      setStatus(`Saved${result.version_number ? ` (version ${result.version_number})` : ""}.`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setIsSaving(false);
    }
  }

  async function saveVerbatim() {
    const raw = rawText.trim();
    if (!raw) {
      setStatus("Add your rough idea first, then save verbatim.");
      return;
    }

    setIsSaving(true);
    setStatus("Saving verbatim draft...");

    const title = metadata.title?.trim() || buildTitleFromText(raw);
    const summary = metadata.summary?.trim() || buildSummaryFromText(raw);
    const category = metadata.category?.trim() || "general";
    const tags = Array.isArray(metadata.tags) ? metadata.tags : [];

    const payload = {
      title,
      summary,
      category,
      tags,
      raw_text: raw,
      refined_text: raw,
    };

    try {
      let result;
      if (savedIdeaId) {
        result = await updateIdea(savedIdeaId, payload);
      } else {
        result = await createIdea(payload);
        setSavedIdeaId(result.idea_id);
      }

      setSaveVersion(result.version_number || 0);
      setStatus(`Saved verbatim${result.version_number ? ` (version ${result.version_number})` : ""}.`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Verbatim save failed.");
    } finally {
      setIsSaving(false);
    }
  }

  async function startVoiceCapture() {
    if (!canUseVoice) {
      setMicStatus("Mic not supported in this browser");
      setStatus("Voice capture is not supported in this browser.");
      return;
    }

    try {
      setInterimTranscript("");
      setHeardChars(0);
      setMicEvent("starting");
      setMicPhase("starting");
      captureTargetRef.current = activeFieldRef.current;
      setMicStatus(
        `Starting mic for ${
          captureTargetRef.current === "instruction" ? "enhancement note" : "raw idea input"
        }...`
      );

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      startVisualizer(stream);

      const mimeCandidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
      const mimeType = mimeCandidates.find((candidate) =>
        typeof MediaRecorder.isTypeSupported === "function"
          ? MediaRecorder.isTypeSupported(candidate)
          : candidate === "audio/webm"
      );

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstart = () => {
        setMicEvent("recording");
        setMicPhase("listening");
        setMicStatus("Recording... click Stop Mic when done.");
        setStatus("Recording voice...");
        setRecordingSeconds(0);
        if (recordingTimerRef.current) {
          clearInterval(recordingTimerRef.current);
        }
        recordingTimerRef.current = setInterval(() => {
          setRecordingSeconds((prev) => prev + 1);
        }, 1000);
      };

      recorder.onerror = () => {
        setMicEvent("recording-error");
        setMicPhase("error");
        setMicStatus("Microphone recording error.");
        setStatus("Voice capture failed. Check mic permissions and retry.");
      };

      recorder.onstop = async () => {
        try {
          setMicEvent("transcribing");
          setMicPhase("transcribing");
          setMicStatus("Transcribing your voice...");
          setStatus("Transcribing...");

          const mime = recorder.mimeType || "audio/webm";
          const blob = new Blob(chunksRef.current, { type: mime });
          chunksRef.current = [];

          if (blob.size === 0) {
            throw new Error("No audio was captured.");
          }

          const audioBase64 = await blobToBase64(blob);
          const result = await transcribeAudio({
            audio_base64: audioBase64,
            mime_type: mime,
            language: (navigator.language || "en").slice(0, 2).toLowerCase(),
          });

          const transcript = String(result?.transcript || "").trim();
          if (!transcript) {
            throw new Error("No transcript returned.");
          }

          const target = captureTargetRef.current;
          if (target === "instruction") {
            const next = `${instructionRef.current} ${transcript}`.replace(/\s+/g, " ").trim();
            setInstruction(next);
            instructionRef.current = next;
          } else {
            const next = `${rawTextRef.current} ${transcript}`.replace(/\s+/g, " ").trim();
            setRawText(next);
            rawTextRef.current = next;
          }

          setInterimTranscript(transcript);
          setHeardChars(transcript.length);
          setMicEvent("transcribed");
          setMicStatus("Transcription complete.");
          setStatus("Voice captured and inserted.");
        } catch (err) {
          setMicEvent("transcribe-error");
          setMicStatus(err instanceof Error ? err.message : "Transcription failed.");
          setStatus("Voice transcription failed.");
          setMicPhase("error");
          return;
        } finally {
          cleanupAudioCapture();
          recorderRef.current = null;
        }

        setMicPhase("idle");
      };

      recorderRef.current = recorder;
      recorder.start(1000);
    } catch (_err) {
      setMicPhase("error");
      setMicStatus("Mic busy or blocked. Check browser permissions and retry.");
      setMicEvent("start-failed");
      setStatus("Could not start microphone. Check browser mic permissions.");
    }
  }

  function stopVoiceCapture() {
    const recorder = recorderRef.current;
    if (recorder && (micPhase === "listening" || micPhase === "starting")) {
      setMicPhase("stopping");
      setMicEvent("stopping");
      setMicStatus("Stopping mic and preparing transcription...");
      recorder.stop();
      return;
    }

    setMicStatus("Mic already stopped");
    setMicPhase("idle");
    setMicEvent("idle");
  }

  function startVisualizer(stream) {
    try {
      const context = new window.AudioContext();
      const source = context.createMediaStreamSource(stream);
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.8;
      source.connect(analyser);

      audioContextRef.current = context;
      sourceNodeRef.current = source;
      analyserRef.current = analyser;

      const freqData = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        if (!analyserRef.current) return;

        analyser.getByteFrequencyData(freqData);
        const chunkSize = Math.max(1, Math.floor(freqData.length / 20));
        const nextBars = [];

        for (let i = 0; i < 20; i += 1) {
          const start = i * chunkSize;
          const end = Math.min(freqData.length, start + chunkSize);
          let sum = 0;
          for (let j = start; j < end; j += 1) {
            sum += freqData[j];
          }
          const avg = end > start ? sum / (end - start) : 0;
          nextBars.push(Math.min(1, avg / 170));
        }

        const level = nextBars.reduce((acc, value) => acc + value, 0) / nextBars.length;
        setWaveformBars(nextBars);
        setMicLevel(level);

        animationRef.current = window.requestAnimationFrame(tick);
      };

      animationRef.current = window.requestAnimationFrame(tick);
    } catch (_err) {
      // Visualizer is best-effort only; recording/transcription still works.
    }
  }

  function cleanupAudioCapture() {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }

    if (animationRef.current) {
      window.cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }

    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch (_err) {
        // no-op
      }
      sourceNodeRef.current = null;
    }

    analyserRef.current = null;

    if (audioContextRef.current) {
      try {
        audioContextRef.current.close();
      } catch (_err) {
        // no-op
      }
      audioContextRef.current = null;
    }

    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }

    setWaveformBars(Array.from({ length: 20 }, () => 0));
    setMicLevel(0);
  }

  return {
    rawText,
    instruction,
    refinedText,
    status,
    health,
    isRefining,
    isSaving,
    metadata,
    savedIdeaId,
    saveVersion,
    canUseVoice,
    isListening: micPhase === "listening",
    isMicActive: micPhase === "starting" || micPhase === "listening" || micPhase === "stopping",
    micPhase,
    micStatus,
    micEvent,
    heardChars,
    interimTranscript,
    waveformBars,
    micLevel,
    recordingSeconds,
    activeField,
    setActiveField: (value) => {
      activeFieldRef.current = value;
      setActiveField(value);
    },
    setRawText,
    setInstruction,
    setRefinedText,
    onRefine,
    clearAll,
    saveDraft,
    saveVerbatim,
    startVoiceCapture,
    stopVoiceCapture,
    toggleVoiceCapture: () => {
      if (micPhase === "transcribing") {
        return;
      }
      if (micPhase === "starting" || micPhase === "listening" || micPhase === "stopping") {
        stopVoiceCapture();
      } else {
        startVoiceCapture();
      }
    },
  };
}

function buildTitleFromText(text) {
  const firstSentence = String(text || "").replace(/\s+/g, " ").trim().split(/[.!?]/)[0].trim();
  const words = firstSentence.split(/\s+/).filter(Boolean).slice(0, 8);
  return words.length ? words.join(" ") : "Untitled Idea";
}

function buildSummaryFromText(text) {
  const flat = String(text || "").replace(/\s+/g, " ").trim();
  if (flat.length <= 220) return flat || "No summary provided.";
  return `${flat.slice(0, 217).trim()}...`;
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read audio recording."));
    reader.onloadend = () => {
      const result = String(reader.result || "");
      const commaIndex = result.indexOf(",");
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.readAsDataURL(blob);
  });
}
