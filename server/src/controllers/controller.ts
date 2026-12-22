import type { Request, Response, NextFunction } from "express";

export const checkHealth = (req: Request, res: Response, next: NextFunction) => {
  return res.status(200).json({ status: "OK" });
};

export const getBalls = (req: Request, res: Response, next: NextFunction) => {
  return res.status(200).json({ status: "OK" });
};

export const postPredictions = (req: Request, res: Response, next: NextFunction) => {
  return res.status(200).json({ status: "OK" });
};

export const getLeaaderboard = (req: Request, res: Response, next: NextFunction) => {
  return res.status(200).json({ status: "OK" });
};  

export const postChat = (req: Request, res: Response, next: NextFunction) => {
  return res.status(200).json({ status: "OK" });
};  

export const postQues = (req: Request, res: Response, next: NextFunction) => {
  return res.status(200).json({ status: "OK" });
};  
  
export const simulateMatch = (req: Request, res: Response, next: NextFunction) => {
  return res.status(200).json({ status: "OK" });
};