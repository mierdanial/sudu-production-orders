import { createHash, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { AppConfig } from '../config.ts';
import { unauthorized } from '../http/errors.ts';

type AuthConfig = Pick<
  AppConfig,
  'managerUsername' | 'managerPassword' | 'jwtSecret' | 'tokenLifetimeSeconds'
>;

/**
 * Signs in the single manager account defined in configuration.
 * In the full platform an identity provider would issue tokens and only verify() would remain.
 */
export class AuthService {
  constructor(private readonly config: AuthConfig) {}

  signIn(username: string, password: string): { token: string; username: string } {
    // Evaluate both so timing does not reveal which one was wrong.
    const usernameMatches = safeEqual(username, this.config.managerUsername);
    const passwordMatches = safeEqual(password, this.config.managerPassword);
    if (!usernameMatches || !passwordMatches) {
      throw unauthorized('Username or password is incorrect');
    }

    const token = jwt.sign({}, this.config.jwtSecret, {
      algorithm: 'HS256',
      subject: username,
      expiresIn: this.config.tokenLifetimeSeconds,
    });
    return { token, username };
  }

  verify(token: string): void {
    try {
      jwt.verify(token, this.config.jwtSecret, { algorithms: ['HS256'] });
    } catch {
      throw unauthorized('Your session has expired. Sign in again');
    }
  }
}

function safeEqual(left: string, right: string): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(left), digest(right));
}
