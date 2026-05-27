import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import type { Session, User } from '@supabase/supabase-js';

interface AuthState {
  user: User | null;
  session: Session | null;
  role: 'estudiante' | 'asesor' | 'coordinador' | 'admin' | null;
  isLoading: boolean;
  setUser: (user: User | null, session: Session | null) => void;
  fetchRole: (userId: string) => Promise<void>;
  signOut: () => Promise<void>;
}

export const useAuth = create<AuthState>((set) => ({
  user: null,
  session: null,
  role: null,
  isLoading: true,
  setUser: (user, session) => set({ user, session, isLoading: false }),
  fetchRole: async (userId) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('role, is_active')
        .eq('id', userId)
        .single();
        
      if (error) throw error;
      if (data?.is_active === false) {
        await supabase.auth.signOut();
        set({ user: null, session: null, role: null, isLoading: false });
        return;
      }
      if (data) {
        set({ role: data.role });
      }
    } catch (error) {
      console.error('Error fetching user role:', error);
    }
  },
  signOut: async () => {
    await supabase.auth.signOut();
    set({ user: null, session: null, role: null });
  },
}));
