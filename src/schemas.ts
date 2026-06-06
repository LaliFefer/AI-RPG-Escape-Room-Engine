import { z } from "zod";

export const EscapeRoomResponseSchema = z.object({
  title: z.string(),
  storyBackground: z.string(),
  riddles: z
    .array(
      z.object({
        step: z.number(),
        question: z.string(),
        clue: z.string(),
        solution: z.string(),
      })
    )
    .length(3),
});

export type EscapeRoomResponse = z.infer<typeof EscapeRoomResponseSchema>;
