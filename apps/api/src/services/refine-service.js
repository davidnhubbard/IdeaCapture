import { AppError } from "../lib/errors.js";

const OPENAI_API_KEY = (process.env.OPENAI_API_KEY || "").trim();
const OPENAI_MODEL = (process.env.OPENAI_MODEL || "gpt-4.1-mini").trim();
const OPENAI_API_BASE = (process.env.OPENAI_API_BASE || "https://api.openai.com/v1").trim();

const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "that",
  "this",
  "with",
  "from",
  "have",
  "your",
  "into",
  "about",
  "just",
  "they",
  "them",
  "were",
  "will",
  "been",
  "then",
  "when",
  "what",
  "where",
  "want",
  "like",
  "really",
  "some",
  "more",
  "very",
  "only",
  "keep",
  "idea",
  "ideas",
]);

export async function refineIdea({ raw_text, current_refined_text, instruction, style }) {
  const fallback = buildFallbackResult({ raw_text, current_refined_text, instruction });

  if (style !== "medium") {
    throw new AppError({
      code: "VALIDATION_FAILED",
      message: "Only style=\"medium\" is supported right now.",
      status: 400,
      source: "validation",
    });
  }

  if (!OPENAI_API_KEY) {
    return {
      ...fallback,
      model_info: { provider: "fallback", model: "rule-based-medium" },
    };
  }

  try {
    const llmResult = await callOpenAiRefine({ raw_text, current_refined_text, instruction });
    if (!llmResult || !llmResult.refined_text) {
      return {
        ...fallback,
        model_info: { provider: "fallback", model: "rule-based-medium" },
      };
    }

    return {
      refined_text: llmResult.refined_text,
      suggested_title: llmResult.suggested_title || fallback.suggested_title,
      suggested_summary: llmResult.suggested_summary || fallback.suggested_summary,
      suggested_tags: normalizeTags(llmResult.suggested_tags?.length ? llmResult.suggested_tags : fallback.suggested_tags),
      suggested_category: llmResult.suggested_category || fallback.suggested_category,
      model_info: { provider: "openai", model: OPENAI_MODEL },
    };
  } catch (_err) {
    return {
      ...fallback,
      model_info: { provider: "fallback", model: "rule-based-medium" },
    };
  }
}

function buildFallbackResult({ raw_text, current_refined_text, instruction }) {
  const base = (current_refined_text || raw_text || "").trim();
  const refined_text = normalizeParagraphOutput(mediumCleanupText(base, instruction || ""));
  const metadata = suggestMetadata(refined_text);

  return {
    refined_text,
    suggested_title: metadata.title,
    suggested_summary: metadata.summary,
    suggested_tags: metadata.tags,
    suggested_category: metadata.category,
  };
}

function mediumCleanupText(text, instruction = "") {
  const paragraphBlocks = text
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const normalized = paragraphBlocks.map((p) => cleanSentenceFlow(p, instruction));
  return normalized.join("\n\n");
}

function cleanSentenceFlow(text, instruction = "") {
  const corrected = text
    .replace(/\s+([,.!?;:])/g, "$1")
    .replace(/([,.!?])([A-Za-z])/g, "$1 $2")
    .replace(/\bi\b/g, "I");

  const tokenized = corrected.split(/\s+/).filter(Boolean);
  const chunks = [];
  for (let i = 0; i < tokenized.length; i += 18) {
    chunks.push(tokenized.slice(i, i + 18).join(" "));
  }

  let paragraph = chunks
    .map((chunk) => {
      const trimmed = chunk.trim().replace(/[.,;:!?]+$/, "");
      if (!trimmed) return "";
      return trimmed.charAt(0).toUpperCase() + trimmed.slice(1) + ".";
    })
    .filter(Boolean)
    .join(" ");

  if (/shorter|concise|tight/i.test(instruction)) {
    paragraph = paragraph
      .split(". ")
      .slice(0, 3)
      .join(". ")
      .trim();
    if (paragraph && !paragraph.endsWith(".")) paragraph += ".";
  }

  return paragraph;
}

function suggestMetadata(text) {
  const flat = text.replace(/\n+/g, " ").trim();
  const title = buildTitle(flat);
  const summary = flat.length > 220 ? `${flat.slice(0, 217).trim()}...` : flat;
  const tags = suggestTags(flat);
  const category = categorize(flat);
  return { title, summary, tags, category };
}

function buildTitle(text) {
  const sentence = text.split(/[.!?]/)[0].trim();
  const words = sentence.split(/\s+/).filter(Boolean);
  const clipped = words.slice(0, 8).join(" ");
  return clipped || "Untitled Idea";
}

function suggestTags(text) {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3 && !STOP_WORDS.has(w));

  const counts = new Map();
  for (const word of words) {
    counts.set(word, (counts.get(word) || 0) + 1);
  }

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([word]) => word);
}

function normalizeTags(tags) {
  return (Array.isArray(tags) ? tags : [])
    .map((tag) => String(tag || "").trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 8);
}

function categorize(text) {
  const t = text.toLowerCase();
  if (/(feature|roadmap|product|app|workflow|backend|frontend|database)/.test(t)) return "product";
  if (/(twitter|post|content|thread|youtube|social|audience)/.test(t)) return "content";
  if (/(business|offer|client|market|sales|pricing)/.test(t)) return "business";
  if (/(personal|journal|life|habit|goal)/.test(t)) return "personal";
  return "general";
}

async function callOpenAiRefine({ raw_text, current_refined_text, instruction }) {
  const systemPrompt =
    "You rewrite fragmented spoken notes into plain English paragraph-style text in the author's voice. " +
    "Use medium cleanup only: improve clarity and flow, preserve tone and intent, and avoid sounding robotic. " +
    "Correct obvious misspellings, add missing punctuation, and fix sentence boundaries while keeping the same meaning. " +
    "Paragraphing is mandatory: break the output into short paragraphs of 1-3 sentences each, with blank lines between paragraphs. " +
    "Never return one giant paragraph unless the input is only one very short sentence. " +
    "Write as if sending a note to another human. Avoid bullets, headings, and list formatting unless explicitly requested. " +
    "Return strict JSON with keys refined_text, suggested_title, suggested_summary, suggested_tags, suggested_category.";

  const payload = {
    model: OPENAI_MODEL,
    temperature: 0.3,
    input: [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: JSON.stringify(
          {
            raw_text,
            current_refined_text: current_refined_text || "",
            instruction: instruction || "",
            style: "medium",
          },
          null,
          2
        ),
      },
    ],
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);

  try {
    const response = await fetch(`${OPENAI_API_BASE.replace(/\/$/, "")}/responses`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new AppError({
        code: "LLM_UNAVAILABLE",
        message: "LLM provider unavailable.",
        status: 503,
        source: "llm",
      });
    }

    const data = await response.json();
    const outputText = getOutputText(data);
    const parsed = extractFirstJsonObject(outputText);
    if (!parsed) {
      throw new AppError({
        code: "LLM_BAD_RESPONSE",
        message: "LLM returned an invalid payload.",
        status: 502,
        source: "llm",
      });
    }

    return {
      refined_text: normalizeParagraphOutput(String(parsed.refined_text || "").trim()),
      suggested_title: String(parsed.suggested_title || "").trim(),
      suggested_summary: String(parsed.suggested_summary || "").trim(),
      suggested_tags: normalizeTags(parsed.suggested_tags || []),
      suggested_category: String(parsed.suggested_category || "").trim().toLowerCase() || "general",
    };
  } finally {
    clearTimeout(timeout);
  }
}

function getOutputText(data) {
  if (data.output_text) return data.output_text;
  const chunks = [];
  for (const item of data.output || []) {
    for (const content of item.content || []) {
      if (content.text) chunks.push(content.text);
    }
  }
  return chunks.join("\n");
}

function extractFirstJsonObject(text) {
  if (!text) return null;
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch (_err) {
    return null;
  }
}

function normalizeParagraphOutput(text) {
  const normalized = String(text || "").replace(/\r\n/g, "\n").trim();
  if (!normalized) return "";

  const existingBlocks = normalized
    .split(/\n{2,}/)
    .map((block) => block.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const flat = (existingBlocks.length > 1 ? existingBlocks.join(" ") : existingBlocks[0] || normalized)
    .replace(/\s+/g, " ")
    .trim();

  const sentences = flat
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);

  if (sentences.length <= 1) {
    if (flat.length <= 160) {
      return flat;
    }

    // Last-resort split when punctuation is poor and we only have one long sentence.
    const midpoint = Math.ceil(flat.length / 2);
    const splitAt = flat.indexOf(" ", midpoint);
    if (splitAt === -1) {
      return flat;
    }
    return `${flat.slice(0, splitAt).trim()}\n\n${flat.slice(splitAt).trim()}`;
  }

  const paragraphs = [];
  let current = [];
  for (const sentence of sentences) {
    current.push(sentence);
    const joined = current.join(" ").trim();
    if (current.length >= 2 || joined.length >= 240) {
      paragraphs.push(current.join(" ").trim());
      current = [];
    }
  }

  if (current.length) {
    if (paragraphs.length) {
      paragraphs[paragraphs.length - 1] = `${paragraphs[paragraphs.length - 1]} ${current.join(" ")}`.trim();
    } else {
      paragraphs.push(current.join(" ").trim());
    }
  }

  if (paragraphs.length === 1 && flat.length > 180) {
    const first = paragraphs[0];
    const split = first.split(/(?<=[.!?])\s+/);
    if (split.length > 1) {
      const firstHalf = split.slice(0, Math.ceil(split.length / 2)).join(" ").trim();
      const secondHalf = split.slice(Math.ceil(split.length / 2)).join(" ").trim();
      return `${firstHalf}\n\n${secondHalf}`;
    }
  }

  return paragraphs.join("\n\n");
}
