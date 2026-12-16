export interface AuthUserDto {
  id: string;
  email: string;
  name: string;
}

export interface AuthSessionDto {
  access_token: string;
  refresh_token: string;
  expires_at: number | null;
}

export interface AuthResultDto {
  user: AuthUserDto;
  session: AuthSessionDto;
}

/**
 * Contrato de acceso a identidad y sesiones (Principio D de SOLID).
 */
export interface IAuthRepository {
  login(email: string, password: string): Promise<AuthResultDto>;
  register(name: string, email: string, password: string): Promise<AuthResultDto>;
  refresh(refreshToken: string): Promise<AuthResultDto>;
  updateName(userId: string, email: string, name: string): Promise<AuthUserDto>;
}
