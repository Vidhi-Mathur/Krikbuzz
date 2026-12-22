import "dotenv/config"
import jwt from "jsonwebtoken"
import { compare, hash } from "bcryptjs"
import type { Request, Response, NextFunction } from "express"
import prisma from "../config/prisma.ts"

const generateToken = (userId: string, role: string) => {
    const secret = process.env.ACCESS_SECRET_KEY
    if(!secret){
        throw new Error("ACCESS_SECRET_KEY is not configured")
    }
    return jwt.sign({ sub: userId, role }, secret, { expiresIn: "1d" })
}

export const signup = async(req: Request, res: Response, next: NextFunction) => {
    try {
        const { name, email, password } = req.body
        //Basic validation, TODO: Zod validation
        if(!name || !email || !password){
            return res.status(400).json({ message: "Name, email and password are required" })
        }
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
        //Generating token, divide as access and refresh if time TODO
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
        const {email, password} = req.body
        if(!email || !password){
            return res.status(400).json({ message: "Email and password are required" })
        }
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