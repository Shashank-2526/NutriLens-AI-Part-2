import axios from 'axios'
import bcrypt from 'bcrypt'
import type { NextFunction, Request, Response } from 'express'
import jwt, { type SignOptions } from 'jsonwebtoken'
import { env } from '../config/env.js'
import { HealthProfileModel } from '../models/HealthProfile.js'
import { UserModel } from '../models/User.js'
import type { AuthenticatedRequest } from '../types/auth.js'
import { AppError } from '../utils/AppError.js'
import { loginSchema, registerSchema } from '../validators/schemas.js'

const BCRYPT_ROUNDS = 12

function signAccessToken(userId: string, email: string): string {
  const options: SignOptions = {
    algorithm: 'HS256',
    expiresIn: env.jwtExpiresIn as SignOptions['expiresIn'],
  }
  return jwt.sign({ sub: userId, email }, env.jwtSecret, options)
}

export async function register(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = registerSchema.parse(req.body)
    const normalizedEmail = parsed.email.toLowerCase()

    const existing = await UserModel.findOne({ email: normalizedEmail })
    if (existing) {
      throw new AppError(
        409,
        'EMAIL_EXISTS',
        'An account with this email already exists.',
      )
    }

    const passwordHash = await bcrypt.hash(parsed.password, BCRYPT_ROUNDS)
    const user = await UserModel.create({
      name: parsed.name,
      email: normalizedEmail,
      passwordHash,
    })

    await HealthProfileModel.create({ userId: user._id })

    const token = signAccessToken(user.id, user.email)
    res.status(201).json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
        },
      },
    })
  } catch (err) {
    next(err)
  }
}

export async function login(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = loginSchema.parse(req.body)
    const normalizedEmail = parsed.email.toLowerCase()

    const user = await UserModel.findOne({ email: normalizedEmail }).select(
      '+passwordHash',
    )
    if (!user || !user.passwordHash) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.')
    }

    const matches = await bcrypt.compare(parsed.password, user.passwordHash)
    if (!matches) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.')
    }

    const token = signAccessToken(user.id, user.email)
    res.status(200).json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
        },
      },
    })
  } catch (err) {
    next(err)
  }
}

export function startGoogleAuth(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  try {
    if (!env.googleClientId || !env.googleClientSecret) {
      throw new AppError(
        503,
        'GOOGLE_OAUTH_NOT_CONFIGURED',
        'Google OAuth is not configured on the server.',
      )
    }
    const params = new URLSearchParams({
      client_id: env.googleClientId,
      redirect_uri: env.googleRedirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      access_type: 'offline',
      prompt: 'select_account',
    })
    res.redirect(
      `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    )
  } catch (err) {
    next(err)
  }
}

export async function googleAuthCallback(
  req: Request,
  res: Response,
): Promise<void> {
  const clientBase = env.clientUrl.replace(/\/$/, '')
  try {
    const code = typeof req.query.code === 'string' ? req.query.code : ''
    const oauthError = typeof req.query.error === 'string' ? req.query.error : ''

    if (oauthError || !code) {
      res.redirect(
        `${clientBase}/auth/google/callback?error=${encodeURIComponent(
          oauthError || 'Google sign-in was cancelled.',
        )}`,
      )
      return
    }

    if (!env.googleClientId || !env.googleClientSecret) {
      res.redirect(
        `${clientBase}/auth/google/callback?error=${encodeURIComponent(
          'Google OAuth is not configured.',
        )}`,
      )
      return
    }

    const tokenResponse = await axios.post<{ access_token: string }>(
      'https://oauth2.googleapis.com/token',
      new URLSearchParams({
        code,
        client_id: env.googleClientId,
        client_secret: env.googleClientSecret,
        redirect_uri: env.googleRedirectUri,
        grant_type: 'authorization_code',
      }).toString(),
      {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        timeout: 10000,
      },
    )

    const userInfoResp = await axios.get<{
      id: string
      email: string
      name?: string
    }>('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenResponse.data.access_token}` },
      timeout: 10000,
    })

    const normalizedEmail = userInfoResp.data.email.toLowerCase().trim()
    const displayName =
      userInfoResp.data.name?.trim() || normalizedEmail.split('@')[0]

    let user = await UserModel.findOne({ email: normalizedEmail })
    if (!user) {
      user = await UserModel.create({
        name: displayName,
        email: normalizedEmail,
        googleId: userInfoResp.data.id,
        authProvider: 'google',
      })
      await HealthProfileModel.create({ userId: user._id })
    } else if (!user.googleId) {
      user.googleId = userInfoResp.data.id
      await user.save()
    }

    const token = signAccessToken(user.id, user.email)
    const redirectParams = new URLSearchParams({
      token,
      id: user.id,
      name: user.name,
      email: user.email,
    })
    res.redirect(
      `${clientBase}/auth/google/callback?${redirectParams.toString()}`,
    )
  } catch {
    res.redirect(
      `${clientBase}/auth/google/callback?error=${encodeURIComponent(
        'Google authentication failed. Please try again.',
      )}`,
    )
  }
}

export async function getCurrentUser(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id
    if (!userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.')
    const user = await UserModel.findById(userId)
    if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found.')
    res.status(200).json({
      success: true,
      data: {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
        },
      },
    })
  } catch (err) {
    next(err)
  }
}
