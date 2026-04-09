const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000";

export async function fetchHealth() {
  const response = await fetch(`${apiBase}/health`, { cache: "no-store" });
  const data = await response.json();
  if (!response.ok) {
    throw new Error("Health endpoint unavailable");
  }
  return `API: ${data.status} | DB: ${data.db}`;
}

export async function refineIdea(payload) {
  const response = await fetch(`${apiBase}/refine`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok) {
    const message = data?.error?.message || "Refine request failed";
    throw new Error(message);
  }
  return data.data;
}

export async function createIdea(payload) {
  const response = await fetch(`${apiBase}/ideas`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok) {
    const message = data?.error?.message || "Save failed";
    throw new Error(message);
  }
  return data.data;
}

export async function updateIdea(ideaId, payload) {
  const response = await fetch(`${apiBase}/ideas/${ideaId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok) {
    const message = data?.error?.message || "Update failed";
    throw new Error(message);
  }
  return data.data;
}

export async function fetchIdeas(params = {}) {
  const query = new URLSearchParams();
  if (params.q) {
    query.set("q", params.q);
  }
  if (params.category) {
    query.set("category", params.category);
  }
  if (params.tag) {
    query.set("tag", params.tag);
  }
  if (Number.isFinite(params.limit)) {
    query.set("limit", String(params.limit));
  }
  if (Number.isFinite(params.offset)) {
    query.set("offset", String(params.offset));
  }

  const queryString = query.toString();
  const url = `${apiBase}/ideas${queryString ? `?${queryString}` : ""}`;
  const response = await fetch(url, { cache: "no-store" });
  const data = await response.json();
  if (!response.ok) {
    const message = data?.error?.message || "Could not fetch ideas";
    throw new Error(message);
  }
  return data.data;
}

export async function fetchIdeaById(ideaId) {
  const response = await fetch(`${apiBase}/ideas/${ideaId}`, { cache: "no-store" });
  const data = await response.json();
  if (!response.ok) {
    const message = data?.error?.message || "Could not fetch idea";
    throw new Error(message);
  }
  return data.data;
}

export async function deleteIdea(ideaId) {
  const response = await fetch(`${apiBase}/ideas/${ideaId}`, {
    method: "DELETE",
  });
  const data = await response.json();
  if (!response.ok) {
    const message = data?.error?.message || "Delete failed";
    throw new Error(message);
  }
  return data.data;
}

export async function transcribeAudio(payload) {
  const response = await fetch(`${apiBase}/transcribe`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok) {
    const message = data?.error?.message || "Transcription failed";
    throw new Error(message);
  }
  return data.data;
}
