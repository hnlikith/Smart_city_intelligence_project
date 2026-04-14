import { Injectable, UnauthorizedException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

@Injectable()
export class AuthService {
  constructor(private supabase: SupabaseService) {}

  async getProfile(userId: string) {
    const { data, error } = await this.supabase
      .getClient()
      .from('users')
      .select('*, tenants(*)')
      .eq('id', userId)
      .single();

    if (error) throw new UnauthorizedException('User not found');
    return data;
  }
}
