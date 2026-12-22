import "dotenv/config"
import express, { type Express, type Request, type Response, type NextFunction } from "express";
export const app: Express = express()
import apiRoutes from "./routes/route.ts"

app.use(express.json({limit: '50mb'}))

app.use(express.urlencoded({extended: true, limit: '50mb'}))

app.use('/api', apiRoutes)

app.use((err: Error & { statusCode?: number }, req: Request, res: Response, next: NextFunction) => {
    const code = err.statusCode || 500; 
    const message = err.message || 'Internal Server Error'; 
    return res.status(code).json({ message: message });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});