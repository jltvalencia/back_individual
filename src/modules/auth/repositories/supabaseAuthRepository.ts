import { createPublicSupabaseClient, supabase } from '../../../lib/supabase';
import { ConflictError, PersistenceError, UnauthorizedError, ValidationError } from '../../core/errors';
import type { AuthResultDto, AuthUserDto, IAuthRepository } from '../interfaces/authRepository';

function resolveDisplayName(metadata: Record<string, unknown> | undefined, email?: string): string {
  const meta = metadata || {};
  return (
    (typeof meta.name === 'string' && meta.name.trim()) ||
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    email?.split('@')[0] ||
    ''
  );
}

/**
 * Repositorio de autenticación sobre Supabase Auth + tabla profiles.
 */
export class SupabaseAuthRepository implements IAuthRepository {
  async login(email: string, password: string): Promise<AuthResultDto> {
    const publicClient = createPublicSupabaseClient();
    const { data, error } = await publicClient.auth.signInWithPassword({ email, password });

    if (error || !data.session || !data.user) {
      throw new UnauthorizedError('Correo o contraseña incorrectos.', 'INVALID_CREDENTIALS');
    }

    return {
      user: {
        id: data.user.id,
        email: data.user.email || email,
        name: resolveDisplayName(data.user.user_metadata as Record<string, unknown>, data.user.email),
      },
      session: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_at: data.session.expires_at ?? null,
      },
    };
  }

  async register(name: string, email: string, password: string): Promise<AuthResultDto> {
    const { data: created, error: createError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name },
    });

    if (createError || !created?.user) {
      const msg = (createError?.message || '').toLowerCase();
      const isDuplicate =
        msg.includes('already') || msg.includes('registered') || msg.includes('exists');
      if (isDuplicate) {
        throw new ConflictError('Ya existe una cuenta registrada con este correo electrónico.', {
          email: 'Este correo ya está registrado.',
        });
      }
      throw new ValidationError(
        { general: createError?.message || 'No se pudo crear la cuenta.' },
        createError?.message || 'No se pudo crear la cuenta.'
      );
    }

    await supabase
      .from('profiles')
      .upsert({ id: created.user.id, name, email }, { onConflict: 'id' })
      .then(() => null, () => null);

    const publicClient = createPublicSupabaseClient();
    const { data: signInData, error: signInError } = await publicClient.auth.signInWithPassword({
      email,
      password,
    });

    if (signInError || !signInData.session) {
      throw new PersistenceError(
        'Cuenta creada, pero no se pudo iniciar sesión automáticamente. Intenta iniciar sesión.'
      );
    }

    return {
      user: {
        id: created.user.id,
        email: created.user.email || email,
        name,
      },
      session: {
        access_token: signInData.session.access_token,
        refresh_token: signInData.session.refresh_token,
        expires_at: signInData.session.expires_at ?? null,
      },
    };
  }

  async refresh(refreshToken: string): Promise<AuthResultDto> {
    const publicClient = createPublicSupabaseClient();
    const { data, error } = await publicClient.auth.refreshSession({ refresh_token: refreshToken });

    if (error || !data.session || !data.user) {
      throw new UnauthorizedError('Tu sesión expiró. Inicia sesión nuevamente.');
    }

    return {
      user: {
        id: data.user.id,
        email: data.user.email || '',
        name: resolveDisplayName(data.user.user_metadata as Record<string, unknown>, data.user.email),
      },
      session: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_at: data.session.expires_at ?? null,
      },
    };
  }

  async updateName(userId: string, email: string, name: string): Promise<AuthUserDto> {
    const { error } = await supabase.auth.admin.updateUserById(userId, {
      user_metadata: { name },
    });

    if (error) {
      throw new PersistenceError('No se pudo actualizar el perfil.');
    }

    await supabase
      .from('profiles')
      .upsert({ id: userId, name, email, updated_at: new Date().toISOString() })
      .then(() => null, () => null);

    return { id: userId, email, name };
  }
}
