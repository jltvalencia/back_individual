import type { AuthResultDto, AuthUserDto, IAuthRepository } from '../interfaces/authRepository';

/**
 * Servicio de autenticación y perfil de usuario (Principio D de SOLID).
 */
export class AuthService {
  constructor(private readonly repository: IAuthRepository) {}

  login(email: string, password: string): Promise<AuthResultDto> {
    return this.repository.login(email, password);
  }

  register(name: string, email: string, password: string): Promise<AuthResultDto> {
    return this.repository.register(name, email, password);
  }

  refresh(refreshToken: string): Promise<AuthResultDto> {
    return this.repository.refresh(refreshToken);
  }

  updateName(userId: string, email: string, name: string): Promise<AuthUserDto> {
    return this.repository.updateName(userId, email, name);
  }
}
