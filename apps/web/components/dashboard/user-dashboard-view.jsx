import { Activity, Mic, MicOff, Sparkles, WandSparkles } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function UserDashboardView({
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
  isListening,
  isMicActive,
  micPhase,
  micStatus,
  micEvent,
  heardChars,
  interimTranscript,
  waveformBars,
  micLevel,
  recordingSeconds,
  activeField,
  setActiveField,
  setRawText,
  setInstruction,
  setRefinedText,
  onRefine,
  clearAll,
  saveDraft,
  saveVerbatim,
  toggleVoiceCapture,
}) {
  return (
    <main className="mx-auto grid w-[min(1080px,92vw)] gap-4 py-8">
      <Card className="bg-[var(--panel-soft)] backdrop-blur-sm">
        <CardHeader>
          <div className="mb-1 inline-flex w-fit items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--moss-100)] px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[var(--moss-900)]">
            <Sparkles size={14} />
            IdeaCapture
          </div>
          <CardTitle className="text-3xl">Node + Next + Postgres UI Starter</CardTitle>
          <CardDescription>
            Shadcn-style components with Tailwind foundation, connected to your API and database.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 md:grid-cols-2">
          <p className="inline-flex items-center gap-2 text-sm text-[var(--ink-soft)]">
            <Activity size={15} />
            {health}
          </p>
          <div className="flex flex-wrap items-center justify-start gap-2 md:justify-end">
            <p className="inline-flex items-center gap-2 text-sm text-[var(--ink-soft)]">
              <WandSparkles size={15} />
              {status}
            </p>
            <Link
              href="/ideas"
              className="inline-flex h-10 items-center justify-center rounded-md border border-[var(--line)] bg-[var(--sand-100)] px-4 py-2 text-sm font-medium text-[var(--moss-900)] transition-colors hover:bg-[var(--sand-200)]"
            >
              View Ideas
            </Link>
          </div>
        </CardContent>
      </Card>

      <section className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <CardTitle>Raw Idea Input</CardTitle>
                <CardDescription>Dump fragmented thoughts exactly as they come out.</CardDescription>
              </div>
              <Button type="button" variant="secondary" onClick={saveVerbatim} disabled={isSaving || !rawText?.trim()}>
                {isSaving ? "Saving..." : "Save Verbatim"}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <form className="space-y-3" onSubmit={onRefine}>
              <div className="grid gap-3">
                <textarea
                  className="min-h-40 w-full resize-y rounded-md border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--ink-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--moss-500)]"
                  placeholder="Speak or paste your rough idea here..."
                  value={rawText}
                  onFocus={() => setActiveField("raw")}
                  onChange={(event) => setRawText(event.target.value)}
                />
                <textarea
                  className="min-h-24 w-full resize-y rounded-md border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--ink-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--moss-500)]"
                  placeholder="Optional enhancement note: what to improve on the next pass..."
                  value={instruction}
                  onFocus={() => setActiveField("instruction")}
                  onChange={(event) => setInstruction(event.target.value)}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={isRefining}>
                  {isRefining ? "Refining..." : "Refine Draft"}
                </Button>
                <Button type="button" variant="secondary" onClick={clearAll}>
                  Clear
                </Button>
                {canUseVoice ? (
                  <Button
                    type="button"
                    variant={isMicActive ? "secondary" : "ghost"}
                    onClick={toggleVoiceCapture}
                    onMouseDown={(event) => event.preventDefault()}
                    disabled={micPhase === "stopping" || micPhase === "transcribing"}
                  >
                    {isMicActive ? <MicOff size={16} /> : <Mic size={16} />}
                    <span className="ml-2">
                      {micPhase === "transcribing" ? "Transcribing..." : isMicActive ? "Stop Mic" : "Start Mic"}
                    </span>
                  </Button>
                ) : (
                  <p className="self-center text-xs text-[var(--ink-soft)]">
                    Mic capture not available in this browser.
                  </p>
                )}
              </div>
              <div className="rounded-md border border-[var(--line)] bg-[var(--sand-100)] p-2 text-xs text-[var(--ink-soft)]">
                <p>
                  <strong className="text-[var(--ink)]">Mic status:</strong> {micStatus}
                </p>
                <p className="mt-1">
                  <strong className="text-[var(--ink)]">Recording time:</strong>{" "}
                  {Math.floor(recordingSeconds / 60).toString().padStart(2, "0")}:
                  {(recordingSeconds % 60).toString().padStart(2, "0")}
                </p>
                <p className="mt-1">
                  <strong className="text-[var(--ink)]">Mic event:</strong> {micEvent}
                </p>
                <div className="mt-2">
                  <p>
                    <strong className="text-[var(--ink)]">Mic level:</strong> {Math.round((micLevel || 0) * 100)}%
                  </p>
                  <div className="mt-1 flex h-10 items-end gap-[2px] rounded-md border border-[var(--line)] bg-[var(--panel)] p-1">
                    {(waveformBars || []).map((bar, idx) => (
                      <div
                        key={`bar-${idx}`}
                        className="w-[4%] rounded-sm bg-[var(--moss-500)] transition-all"
                        style={{ height: `${Math.max(8, Math.round(bar * 100))}%` }}
                      />
                    ))}
                  </div>
                </div>
                <p className="mt-1">
                  <strong className="text-[var(--ink)]">Mic target:</strong>{" "}
                  {activeField === "instruction" ? "Enhancement note" : "Raw idea input"}
                </p>
                <p className="mt-1">
                  <strong className="text-[var(--ink)]">Captured chars:</strong> {heardChars}
                </p>
                {isListening && interimTranscript ? (
                  <p className="mt-1">
                    <strong className="text-[var(--ink)]">Hearing:</strong> {interimTranscript}
                  </p>
                ) : null}
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <CardTitle>Refined Output</CardTitle>
                <CardDescription>Clean, casual paragraph draft in your voice.</CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" onClick={saveDraft} disabled={isSaving || !refinedText?.trim()}>
                  {isSaving ? "Saving..." : "Save Draft"}
                </Button>
                {savedIdeaId ? (
                  <span className="rounded-md border border-[var(--line)] bg-[var(--sand-100)] px-2 py-1 text-xs text-[var(--ink-soft)]">
                    Saved {saveVersion ? `v${saveVersion}` : ""}
                  </span>
                ) : null}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <textarea
                className="min-h-56 w-full resize-y rounded-md border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--ink-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--moss-500)]"
                placeholder="Refined output will appear here..."
                value={refinedText}
                onChange={(event) => setRefinedText(event.target.value)}
              />

              <div className="rounded-md border border-[var(--line)] bg-[var(--sand-100)] p-3 text-sm text-[var(--ink-soft)]">
                <p>
                  <strong className="text-[var(--ink)]">Suggested title:</strong>{" "}
                  {metadata.title || "Not generated yet"}
                </p>
                <p>
                  <strong className="text-[var(--ink)]">Suggested category:</strong>{" "}
                  {metadata.category || "Not generated yet"}
                </p>
                <p>
                  <strong className="text-[var(--ink)]">Suggested tags:</strong>{" "}
                  {metadata.tags?.length ? metadata.tags.join(", ") : "Not generated yet"}
                </p>
                <p>
                  <strong className="text-[var(--ink)]">Suggested summary:</strong>{" "}
                  {metadata.summary || "Not generated yet"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
