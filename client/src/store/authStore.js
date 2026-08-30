import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import api from '@/services/api';

export const useAuthStore = create(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      status: 'idle', // idle | loading | authenticated | error
      error: null,

      async register(payload) {
        set({ status: 'loading', error: null });
        try {
          const { data } = await api.post('/auth/register', payload);
          set({ token: data.data.token, user: data.data.user, status: 'authenticated', error: null });
          return { ok: true };
        } catch (err) {
          const message = err?.response?.data?.message || 'Registration failed';
          set({ status: 'error', error: message });
          return { ok: false, error: message };
        }
      },

      async login(payload) {
        set({ status: 'loading', error: null });
        try {
          const { data } = await api.post('/auth/login', payload);
          set({ token: data.data.token, user: data.data.user, status: 'authenticated', error: null });
          return { ok: true };
        } catch (err) {
          const message = err?.response?.data?.message || 'Login failed';
          set({ status: 'error', error: message });
          return { ok: false, error: message };
        }
      },

      async fetchMe() {
        if (!get().token) return;
        try {
          const { data } = await api.get('/auth/me');
          set({ user: data.data.user, status: 'authenticated' });
        } catch {
          set({ token: null, user: null, status: 'idle' });
        }
      },

      logout() {
        set({ token: null, user: null, status: 'idle', error: null });
      },
    }),
    {
      name: 'agentflow-auth',
      partialize: (state) => ({ token: state.token, user: state.user }),
    }
  )
);
