import { create } from 'zustand';

type Mode = 'host' | 'client' | null;
type SessionState = {
  mode: Mode;
  status: string;
  endpoint: string;
  setSession: (value: Partial<SessionState>) => void;
  reset: () => void;
};

export const useSessionStore = create<SessionState>(set => ({
  mode: null,
  status: 'Not connected',
  endpoint: '',
  setSession: value => set(value),
  reset: () => set({ mode: null, status: 'Not connected', endpoint: '' }),
}));
