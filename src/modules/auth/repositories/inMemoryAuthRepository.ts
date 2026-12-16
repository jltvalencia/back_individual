import { ConflictError, UnauthorizedError } from '../../core/errors';
import type { AuthResultDto, AuthUserDto, IAuthRepository } from '../interfaces/authRepository';

interface StoredUser {
  id: string;
  email: string;
  name: string;
  password: string;
}

/**
 * Repositorio de autenticación en memoria para pruebas unitarias sin Supabase (Principio L).
 */
export class InMemoryAuthRepository implements IAuthRepository {
  private users: StoredUser[] = [];
  private refreshTokens = new Map<string, string>();

  async login(email: string, password: string): Promise<AuthResultDto> {
    const user = this.users.find((u) => u.email === email && u.password === password);
    if (!user) {
      throw new UnauthorizedError('Correo o contraseña incorrectos.', 'INVALID_CREDENTIALS');
    }
    return this.issueSession(user);
  }

  async register(name: string, email: string, password: string): Promise<AuthResultDto> {
    if (this.users.some((u) => u.email === email)) {
      throw new ConflictError('Ya existe una cuenta registrada con este correo electrónico.', {
        email: 'Este correo ya está registrado.',
      });
    }
    const user: StoredUser = {
      id: globalThis.crypto.randomUUID(),
      email,
      name,
      password,
    };
    this.users.push(user);
    return this.issueSession(user);
  }

  async refresh(refreshToken: string): Promise<AuthResultDto> {
    const userId = this.refreshTokens.get(refreshToken);
    if (!userId) {
      throw new UnauthorizedError('Tu sesión expiró. Inicia sesión nuevamente.');
    }
    // Rotación: el refresh usado deja de servir
    this.refreshTokens.delete(refreshToken);
    const user = this.users.find((u) => u.id === userId);
    if (!user) {
      throw new UnauthorizedError('Tu sesión expiró. Inicia sesión nuevamente.');
    }
    return this.issueSession(user);
  }

  async updateName(userId: string, email: string, name: string): Promise<AuthUserDto> {
    const user = this.users.find((u) => u.id === userId);
    if (user) user.name = name;
    return { id: userId, email, name };
  }

  private issueSession(user: StoredUser): AuthResultDto {
    const access = `access_${globalThis.crypto.randomUUID().replace(/-/g, '')}`;
    const refresh = `refresh_${globalThis.crypto.randomUUID().replace(/-/g, '')}`;
    this.refreshTokens.set(refresh, user.id);
    return {
      user: { id: user.id, email: user.email, name: user.name },
      session: {
        access_token: access,
        refresh_token: refresh,
        expires_at: Math.floor(Date.now() / 1000) + 900,
      },
    };
  }
}
