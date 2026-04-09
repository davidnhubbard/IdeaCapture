"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { deleteIdea, fetchIdeaById, fetchIdeas, updateIdea } from "@/lib/api/client";

export default function IdeasPage() {
  const [ideas, setIdeas] = useState([]);
  const [status, setStatus] = useState("Loading ideas...");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isLoadingIdea, setIsLoadingIdea] = useState(false);
  const [isSavingIdea, setIsSavingIdea] = useState(false);
  const [isDeletingIdea, setIsDeletingIdea] = useState(false);
  const [editorError, setEditorError] = useState("");
  const [editorForm, setEditorForm] = useState({
    id: "",
    title: "",
    summary: "",
    category: "",
    tagsText: "",
    rawText: "",
    refinedText: "",
  });

  async function loadIdeas(isManualRefresh = false) {
    if (isManualRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }

    try {
      const result = await fetchIdeas({ limit: 50, offset: 0 });
      const items = Array.isArray(result?.items) ? result.items : [];
      setIdeas(items);
      setStatus(items.length ? `Loaded ${items.length} idea${items.length === 1 ? "" : "s"}.` : "No saved ideas yet.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to load ideas.");
      setIdeas([]);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }

  useEffect(() => {
    loadIdeas(false);
  }, []);

  async function openEditor(ideaId) {
    setIsEditorOpen(true);
    setIsLoadingIdea(true);
    setEditorError("");
    setEditorForm({
      id: ideaId,
      title: "",
      summary: "",
      category: "",
      tagsText: "",
      rawText: "",
      refinedText: "",
    });

    try {
      const result = await fetchIdeaById(ideaId);
      const idea = result?.idea;
      if (!idea) {
        throw new Error("Idea payload missing.");
      }
      setEditorForm({
        id: idea.id,
        title: idea.title || "",
        summary: idea.summary || "",
        category: idea.category || "",
        tagsText: Array.isArray(idea.tags) ? idea.tags.join(", ") : "",
        rawText: idea.raw_text_latest || "",
        refinedText: idea.refined_text_latest || "",
      });
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : "Could not open this idea.");
    } finally {
      setIsLoadingIdea(false);
    }
  }

  function closeEditor() {
    if (isSavingIdea || isDeletingIdea) {
      return;
    }
    setIsEditorOpen(false);
    setEditorError("");
  }

  function setEditorField(name, value) {
    setEditorForm((prev) => ({ ...prev, [name]: value }));
  }

  async function saveEditor(event) {
    event.preventDefault();
    if (!editorForm.id) {
      setEditorError("Missing idea id.");
      return;
    }

    const title = editorForm.title.trim();
    const summary = editorForm.summary.trim();
    const category = editorForm.category.trim();
    const refinedText = editorForm.refinedText.trim();
    const rawText = editorForm.rawText.trim() || refinedText;
    const tags = editorForm.tagsText
      .split(",")
      .map((tag) => tag.trim().toLowerCase())
      .filter(Boolean);

    if (!title || !summary || !category || !refinedText) {
      setEditorError("Title, summary, category, and draft text are required.");
      return;
    }

    setEditorError("");
    setIsSavingIdea(true);
    try {
      await updateIdea(editorForm.id, {
        title,
        summary,
        category,
        tags,
        raw_text: rawText,
        refined_text: refinedText,
      });
      setStatus("Idea updated and version saved.");
      setIsEditorOpen(false);
      await loadIdeas(true);
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : "Could not save this idea.");
    } finally {
      setIsSavingIdea(false);
    }
  }

  async function deleteCurrentIdea() {
    if (!editorForm.id || isDeletingIdea || isSavingIdea) {
      return;
    }

    const confirmed = window.confirm("Delete this idea? This cannot be undone.");
    if (!confirmed) {
      return;
    }

    setEditorError("");
    setIsDeletingIdea(true);
    try {
      await deleteIdea(editorForm.id);
      setIsEditorOpen(false);
      setStatus("Idea deleted.");
      await loadIdeas(true);
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : "Could not delete this idea.");
    } finally {
      setIsDeletingIdea(false);
    }
  }

  return (
    <>
      <main className="mx-auto grid w-[min(1080px,92vw)] gap-4 py-8">
        <Card className="bg-[var(--panel-soft)] backdrop-blur-sm">
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <CardTitle className="text-3xl">Idea Library</CardTitle>
                <CardDescription>Browse your saved ideas and pick what to process next.</CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="secondary" onClick={() => loadIdeas(true)} disabled={isRefreshing}>
                  {isRefreshing ? "Refreshing..." : "Refresh"}
                </Button>
                <Link
                  href="/"
                  className="inline-flex h-10 items-center justify-center rounded-md border border-[var(--line)] bg-[var(--sand-100)] px-4 py-2 text-sm font-medium text-[var(--moss-900)] transition-colors hover:bg-[var(--sand-200)]"
                >
                  Back To Capture
                </Link>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <p className="inline-flex items-center gap-2 text-sm text-[var(--ink-soft)]">
              <Activity size={15} />
              {status}
            </p>
          </CardContent>
        </Card>

        {isLoading ? (
          <Card>
            <CardContent>
              <p className="text-sm text-[var(--ink-soft)]">Loading saved ideas...</p>
            </CardContent>
          </Card>
        ) : ideas.length === 0 ? (
          <Card>
            <CardContent>
              <p className="text-sm text-[var(--ink-soft)]">
                No ideas saved yet. Head back to capture, refine, and save your first one.
              </p>
            </CardContent>
          </Card>
        ) : (
          <section className="grid gap-3">
            {ideas.map((idea) => (
              <Card key={idea.id}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <CardTitle className="text-lg">{idea.title || "Untitled idea"}</CardTitle>
                      <CardDescription
                        style={{
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                        }}
                      >
                        {idea.summary || "No summary provided."}
                      </CardDescription>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="shrink-0 self-start"
                      onClick={() => openEditor(idea.id)}
                    >
                      Edit
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-[var(--ink)]">
                    <strong className="text-[var(--ink)]">Category:</strong> {idea.category || "general"}{" "}
                    <span className="text-[var(--ink-soft)]">|</span>{" "}
                    <strong className="text-[var(--ink)]">Tags:</strong>{" "}
                    {Array.isArray(idea.tags) && idea.tags.length ? idea.tags.join(", ") : "No tags"}
                  </p>
                </CardContent>
              </Card>
            ))}
          </section>
        )}
      </main>

      {isEditorOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(22,31,24,0.55)] p-4">
          <Card className="max-h-[92vh] w-[min(860px,96vw)] overflow-y-auto bg-[var(--panel)]">
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <CardTitle>Edit Idea</CardTitle>
                  <CardDescription>Manual edit mode for title, summary, tags, category, and text.</CardDescription>
                </div>
                {!isLoadingIdea ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      className="bg-[#8a2f2f] text-[var(--sand-50)] hover:bg-[#752828]"
                      onClick={deleteCurrentIdea}
                      disabled={isSavingIdea || isDeletingIdea || isLoadingIdea}
                    >
                      {isDeletingIdea ? "Deleting..." : "Delete Idea"}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={closeEditor}
                      disabled={isSavingIdea || isDeletingIdea}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" form="idea-editor-form" disabled={isSavingIdea || isDeletingIdea}>
                      {isSavingIdea ? "Saving..." : "Save Changes"}
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={closeEditor}
                    disabled={isSavingIdea || isDeletingIdea}
                  >
                    Close
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {isLoadingIdea ? (
                <p className="text-sm text-[var(--ink-soft)]">Loading idea details...</p>
              ) : (
                <form id="idea-editor-form" className="space-y-3" onSubmit={saveEditor}>
                  <div className="grid gap-2">
                    <label className="text-sm font-medium text-[var(--ink)]" htmlFor="edit-title">
                      Title
                    </label>
                    <input
                      id="edit-title"
                      className="w-full rounded-md border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-sm text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--moss-500)]"
                      value={editorForm.title}
                      onChange={(event) => setEditorField("title", event.target.value)}
                      required
                    />
                  </div>

                  <div className="grid gap-2">
                    <label className="text-sm font-medium text-[var(--ink)]" htmlFor="edit-summary">
                      Summary
                    </label>
                    <textarea
                      id="edit-summary"
                      className="min-h-20 w-full resize-y rounded-md border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-sm text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--moss-500)]"
                      value={editorForm.summary}
                      onChange={(event) => setEditorField("summary", event.target.value)}
                      required
                    />
                  </div>

                  <div className="grid gap-2 md:grid-cols-2">
                    <div className="grid gap-2">
                      <label className="text-sm font-medium text-[var(--ink)]" htmlFor="edit-category">
                        Category
                      </label>
                      <input
                        id="edit-category"
                        className="w-full rounded-md border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-sm text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--moss-500)]"
                        value={editorForm.category}
                        onChange={(event) => setEditorField("category", event.target.value)}
                        required
                      />
                    </div>
                    <div className="grid gap-2">
                      <label className="text-sm font-medium text-[var(--ink)]" htmlFor="edit-tags">
                        Tags (comma separated)
                      </label>
                      <input
                        id="edit-tags"
                        className="w-full rounded-md border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-sm text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--moss-500)]"
                        value={editorForm.tagsText}
                        onChange={(event) => setEditorField("tagsText", event.target.value)}
                      />
                    </div>
                  </div>

                  <div className="grid gap-2">
                    <label className="text-sm font-medium text-[var(--ink)]" htmlFor="edit-text">
                      Idea Text
                    </label>
                    <textarea
                      id="edit-text"
                      className="min-h-44 w-full resize-y rounded-md border border-[var(--line)] bg-[var(--panel)] px-3 py-2 text-sm text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--moss-500)]"
                      value={editorForm.refinedText}
                      onChange={(event) => setEditorField("refinedText", event.target.value)}
                      required
                    />
                  </div>

                  {editorError ? (
                    <p className="rounded-md border border-[var(--line)] bg-[var(--sand-100)] px-3 py-2 text-sm text-[var(--ink)]">
                      {editorError}
                    </p>
                  ) : null}
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </>
  );
}
