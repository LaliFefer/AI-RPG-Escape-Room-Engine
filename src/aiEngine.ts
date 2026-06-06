import { z } from "zod";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { EscapeRoomResponseSchema as _EscapeRoomResponseSchema } from "./schemas";
import { getCache, setCache } from "./redisClient";

export const EscapeRoomResponseSchema = _EscapeRoomResponseSchema;
export type EscapeRoomResponse = z.infer<typeof EscapeRoomResponseSchema>;

type GenerateOptions = {
  genre: string;
  difficulty: "easy" | "medium" | "hard" | string;
  targetAudience: "Kids" | "Adults" | string;
  playerCount: number;
  language?: string;
  useCache?: boolean;
  cacheTTLSeconds?: number;
};

const DEFAULT_TTL = 60 * 60; // 1h
const INVOKE_TIMEOUT_MS = 120_000;

export class AIEngine {
  private baseModel: ChatGoogleGenerativeAI;
  private structuredModel: any | null = null;

  constructor() {
    this.baseModel = new ChatGoogleGenerativeAI({
      model: "gemini-1.5-flash",
      apiKey: process.env.GOOGLE_API_KEY,
    });

    if (typeof this.baseModel.withStructuredOutput === "function") {
      this.structuredModel = this.baseModel.withStructuredOutput(EscapeRoomResponseSchema);
      console.log("AIEngine: structured output wrapper created.");
    } else {
      console.log("AIEngine: structured output wrapper not available, using base model.");
    }
  }

  private buildSystemPrompt(opts: GenerateOptions) {
    const { genre, difficulty, targetAudience, playerCount, language = "English" } = opts;

    const audienceRules = {
      Kids:
        "Use a lighthearted, playful tone. Puzzles must be simple math or basic logic, no violence, no dark themes, and age-appropriate vocabulary.",
      Adults:
        "Use a mature, atmospheric tone. You may include psychological depth, advanced cryptographic or scientific puzzles, and a darker ambiance. Avoid explicit gore but allow unsettling themes.",
    } as Record<string, string>;

    const difficultyGuidance = {
      easy: "Keep puzzles simple and solvable within 1-2 minutes each.",
      medium: "Introduce layered hints and multi-step problems, solvable within ~5 minutes each.",
      hard: "Design puzzles requiring multi-stage reasoning, cryptography, or research-level thinking, 10+ minutes each.",
    } as Record<string, string>;

    return `You are a creative escape-room designer producing a JSON object that strictly matches the provided Zod schema. Output must be valid JSON only, with no extra commentary.
Language: ${language}
Genre: ${genre}
Target audience: ${targetAudience}
Player count: ${playerCount}
Difficulty: ${difficulty}

Rules:
1) Produce exactly one top-level object containing: title (string), storyBackground (string), riddles (array of exactly 3 objects).
2) Each riddle object must have: step (number, 1..3), question (string), clue (string), solution (string).
3) Enforce exactly 3 riddles — no more, no less. Ensure array length is exactly 3.
4) Adapt narrative depth, puzzle complexity, and vocabulary based on the target audience:
- Kids: ${audienceRules["Kids"]}
- Adults: ${audienceRules["Adults"]}
5) Follow difficulty guidance: ${difficultyGuidance[difficulty] || "Use appropriate complexity for the difficulty requested."}
6) Do not include non-JSON text, explanations, or commentary. The model must return parsable JSON that conforms to the schema.

Compose the storyBackground to set the scene for the genre and difficulty. The riddles should be original, solvable, and consistent with the story. Number riddle steps 1..3 in order. Ensure solutions are clear and concise.
`;
  }

  private buildUserPrompt(opts: GenerateOptions) {
    return `Create the escape room content now.`;
  }

  private cacheKeyFor(opts: GenerateOptions) {
    const key = `escapeRoom:${opts.language || "en"}:${opts.genre}:${opts.difficulty}:${opts.targetAudience}:${opts.playerCount}`;
    return key.replace(/\s+/g, "_").toLowerCase();
  }

  private async invokeWithTimeout(model: any, messages: any, timeoutMs: number): Promise<unknown> {
    console.log("AIEngine: invoking model...", {
      useStructuredModel: !!this.structuredModel,
      timeoutMs,
    });

    const invokePromise = model.invoke(messages);

    const timeoutPromise = new Promise<never>((_, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`Model invocation timed out after ${timeoutMs}ms`));
      }, timeoutMs);
      invokePromise.finally(() => clearTimeout(timer));
    });

    return Promise.race([invokePromise, timeoutPromise]);
  }

  public async generateEscapeRoom(opts: GenerateOptions): Promise<EscapeRoomResponse> {
    const useCache = opts.useCache ?? true;
    const ttl = opts.cacheTTLSeconds ?? DEFAULT_TTL;
    const key = this.cacheKeyFor(opts);

    if (useCache) {
      try {
        const cached = await getCache<EscapeRoomResponse>(key);
        if (cached) return cached;
      } catch (e) {
        console.warn("AIEngine: cache read failed, continuing without cache.", (e as any)?.message ?? e);
      }
    }

    const systemPrompt = this.buildSystemPrompt(opts);
    const userPrompt = this.buildUserPrompt(opts);

    const messages = [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ];

    let parsed: EscapeRoomResponse | null = null;

    try {
      const model = this.structuredModel || this.baseModel;
      console.log("AIEngine: starting invoke with model", {
        modelType: this.structuredModel ? "structured" : "base",
      });

      const raw = await this.invokeWithTimeout(model, messages, INVOKE_TIMEOUT_MS);

      console.log("AIEngine: model invoke completed", {
        rawType: typeof raw,
        rawPreview: typeof raw === "string" ? raw.slice(0, 320) : JSON.stringify(raw).slice(0, 320),
      });

      if (raw && typeof raw === "object") {
        parsed = EscapeRoomResponseSchema.parse(raw as unknown);
      } else if (typeof raw === "string") {
        parsed = EscapeRoomResponseSchema.parse(JSON.parse(raw));
      }

      console.log("AIEngine: structured output parsed successfully.");
    } catch (err) {
      console.error("AIEngine: model invocation or parsing failed.", err);

      // Try fallback: ask generative model without structured enforcement and parse
      try {
        console.log("AIEngine: falling back to base model invoke.");
        const fallback = await this.invokeWithTimeout(this.baseModel, messages, INVOKE_TIMEOUT_MS);
        const text =
          typeof fallback === "string"
            ? fallback
            : (fallback as any)?.content ?? JSON.stringify(fallback);

        console.log("AIEngine: fallback raw response type", typeof fallback);
        console.log("AIEngine: fallback raw preview", text.slice(0, 320));

        parsed = EscapeRoomResponseSchema.parse(JSON.parse(text));
        console.log("AIEngine: fallback parse successful.");
      } catch (err2) {
        console.error("AIEngine: fallback also failed.", err2);
        const msg = (err2 as any)?.message ?? String(err2);
        throw new Error("Failed to generate or parse structured output: " + msg);
      }
    }

    if (!parsed) {
      throw new Error("AI produced no valid output");
    }

    if (useCache) {
      try {
        await setCache(key, parsed, ttl);
      } catch (e) {
        console.warn("AIEngine: cache write failed, continuing.", (e as any)?.message ?? e);
      }
    }

    return parsed;
  }
}

export default AIEngine;
