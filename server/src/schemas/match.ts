import { z } from "zod";
import { OVERS_PER_INNINGS } from "../utils/constant.ts";

export const matchParamsSchema = z.object({
    id: z
        .string({ error: "Match ID is required" })
        .trim()
        .min(1, "Match ID is required")
});

export const ballsQuerySchema = z.object({
    since: z
        .string()
        .optional()
        .transform((val) => (val === undefined || val.trim() === "" ? 0 : Number(val)))
        .refine((n) => Number.isSafeInteger(n) && n >= 0, "Invalid since sequence parameter")
});

export const predictionSchema = z.object({
    innings: z
        .number({ error: "Invalid innings" })
        .int("Invalid innings")
        .min(1, "Invalid innings")
        .max(2, "Invalid innings"),
    over: z
        .number({ error: "Invalid over" })
        .int("Invalid over")
        .min(1, "Invalid over")
        .max(OVERS_PER_INNINGS, `Over cannot exceed ${OVERS_PER_INNINGS}`),
    bucket: z.enum(["0-5", "6-10", "11+"], {
        error: "Invalid bucket. Expected 0-5, 6-10, or 11+"
    })
});

export const chatSchema = z.object({
    text: z
        .string({ error: "Message cannot be empty" })
        .trim()
        .min(1, "Message cannot be empty")
        .max(500, "Message cannot exceed 500 characters")
});

export const askSchema = z.object({
    question: z
        .string({ error: "Question is required" })
        .trim()
        .min(1, "Question is required")
        .max(400, "Question cannot exceed 400 characters")
});

export type MatchParams = z.infer<typeof matchParamsSchema>;
export type BallsQuery = z.infer<typeof ballsQuerySchema>;
export type PredictionBody = z.infer<typeof predictionSchema>;
export type ChatBody = z.infer<typeof chatSchema>;
export type AskBody = z.infer<typeof askSchema>;
