import "dotenv/config"
import jwt from "jsonwebtoken"
import { compare, hash } from "bcryptjs"
import type { Request, Response, NextFunction } from "express"
import prisma from "../config/prisma.ts"
import type { LoginInput, SignupInput } from "../schemas/auth.ts"

const generateToken = (userId: string, role: string) => {
    const secret = process.env.ACCESS_SECRET_KEY
    if(!secret){
        throw new Error("ACCESS_SECRET_KEY is not configured")
    }
    return jwt.sign({ sub: userId, role }, secret, { expiresIn: "1d" })
}

export const signup = async(req: Request, res: Response, next: NextFunction) => {
    try {
        const { name, email, password } = req.body as SignupInput
        const existingUser = await prisma.user.findUnique({ 
            where: { 
                email
            }
        })
        if(existingUser){
            return res.status(409).json({message: 'User already exists, try login instead'})
        }
        let hashedPassword = await hash(password, 12)
        let newUser = await prisma.user.create({
            data: {
                name,
                email,
                password: hashedPassword
            }
        })
        let token = generateToken(newUser.id, newUser.role)
        return res.status(201).json({ token, user: {
                id: newUser.id,
                name: newUser.name,
                email: newUser.email,
                role: newUser.role
            }
        })
    }
    catch(err) {
        next(err)
    }
}

export const login = async(req: Request, res: Response, next: NextFunction) => {
    try {
        const { email, password } = req.body as LoginInput
        let existingUser = await prisma.user.findUnique({ 
            where: { 
                email
            }
        })
        if(!existingUser){
            return res.status(404).json({message: 'No User found. Try signup instead'})
        }
        let validPassword = await compare(password, existingUser.password)
        if(!validPassword){
            return res.status(401).json({message: 'Incorrect password'})
        }
        let token = generateToken(existingUser.id, existingUser.role)
        return res.status(200).json({ token, user: {
                id: existingUser.id,
                name: existingUser.name,
                email: existingUser.email,
                role: existingUser.role
            }
        })
    }
    catch(err){
        next(err)
    }
}

export const me = async(req: Request, res: Response, next: NextFunction) => {
    try {
        const userId = req.user?.id
        if(!userId){
            return res.status(401).json({ message: 'Unauthorized' })
        }
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                name: true,
                email: true,
                role: true
            }
        })
        if(!user){
            return res.status(401).json({ message: 'User not found' })
        }
        return res.status(200).json({ user })
    }
    catch(err){
        next(err)
    }
}