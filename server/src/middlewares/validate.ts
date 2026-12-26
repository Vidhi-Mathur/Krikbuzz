import type { Request, Response, NextFunction } from "express";
import type { z } from "zod";

const buildValidationResponse = (error: z.ZodError) => {
    const fieldErrors: Record<string, string> = {};
    for (const issue of error.issues) {
        const field = issue.path[0];
        if (typeof field === "string" && !fieldErrors[field]) {
            fieldErrors[field] = issue.message;
        }
    }
    const message = error.issues[0]?.message ?? "Invalid request";
    return {
        message,
        code: "validation_error",
        fieldErrors
    };
};

export const validateBody = <T>(schema: z.ZodType<T>) => {
    return (req: Request, res: Response, next: NextFunction) => {
        const result = schema.safeParse(req.body ?? {});
        if (!result.success) {
            return res.status(400).json(buildValidationResponse(result.error));
        }
        req.body = result.data;
        next();
    };
};

export const validateParams = <T>(schema: z.ZodType<T>) => {
    return (req: Request, res: Response, next: NextFunction) => {
        const result = schema.safeParse(req.params ?? {});
        if (!result.success) {
            return res.status(400).json(buildValidationResponse(result.error));
        }
        res.locals.params = result.data;
        next();
    };
};

export const validateQuery = <T>(schema: z.ZodType<T>) => {
    return (req: Request, res: Response, next: NextFunction) => {
        const result = schema.safeParse(req.query ?? {});
        if (!result.success) {
            return res.status(400).json(buildValidationResponse(result.error));
        }
        res.locals.query = result.data;
        next();
    };
};
