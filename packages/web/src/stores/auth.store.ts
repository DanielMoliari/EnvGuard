import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { User, Team } from "@/types";

interface AuthState {
  user: User | null;
  team: Team | null;
  accessToken: string | null;
  setAuth: (user: User, team: Team, token: string) => void;
  setTeam: (team: Team) => void;
  clearAuth: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      team: null,
      accessToken: null,
      setAuth: (user, team, accessToken) => {
        localStorage.setItem("access_token", accessToken);
        set({ user, team, accessToken });
      },
      setTeam: (team) => set({ team }),
      clearAuth: () => {
        localStorage.removeItem("access_token");
        set({ user: null, team: null, accessToken: null });
      },
    }),
    {
      name: "envguard-auth",
      partialize: (s) => ({ user: s.user, team: s.team }),
    },
  ),
);
