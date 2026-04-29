import { create } from "zustand";
import { persist } from "zustand/middleware";

interface UIState {
  theme: "dark" | "light";
  sidebarCollapsed: boolean;
  toggleTheme: () => void;
  toggleSidebar: () => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set, get) => ({
      theme: "dark",
      sidebarCollapsed: false,
      toggleTheme: () => {
        const next = get().theme === "dark" ? "light" : "dark";
        document.documentElement.classList.toggle("light", next === "light");
        set({ theme: next });
      },
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
    }),
    { name: "envguard-ui" },
  ),
);

export function applyStoredTheme() {
  try {
    const raw = localStorage.getItem("envguard-ui");
    if (raw) {
      const { state } = JSON.parse(raw) as { state: { theme: string } };
      if (state.theme === "light") document.documentElement.classList.add("light");
    }
  } catch {
    // ignore
  }
}
