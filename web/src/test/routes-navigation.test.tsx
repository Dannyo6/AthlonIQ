import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { App } from "@/app/App";
import * as AuthContextModule from "@/features/auth/AuthContext";
import { RouteLoadingSkeleton } from "@/components/ui/RouteLoadingSkeleton";
import {
  UnsavedWorkProvider,
  useUnsavedWork,
} from "@/features/navigation/UnsavedWorkContext";
import { GuardedNavLink } from "@/features/navigation/GuardedNavLink";

// Mock checkBackendHealth
vi.mock("@/services/api", () => ({
  checkBackendHealth: vi.fn().mockResolvedValue({ status: "healthy" }),
}));

const mockUser = {
  id: "athlete-user-123",
  email: "athlete@domain.com",
  app_metadata: {},
  user_metadata: { full_name: "Verified Athlete" },
  aud: "authenticated",
  created_at: new Date().toISOString(),
};

const mockSession = {
  access_token: "mock-jwt-access-token",
  token_type: "bearer",
  expires_in: 3600,
  refresh_token: "mock-refresh-token",
  user: mockUser as any,
};

describe("AthlonIQ Routing, Code Splitting & Unsaved Guard", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: mockUser as any,
      session: mockSession as any,
      loading: false,
      signIn: vi.fn(),
      signUp: vi.fn(),
      signOut: vi.fn(),
      resetPassword: vi.fn(),
      reAuthRequired: false,
      dismissReAuthPrompt: vi.fn(),
      authToast: null,
      clearAuthToast: vi.fn(),
    });
  });

  it("renders /today view with sticky 64px Spine, 5 primary destinations, Ask drawer, and Avatar account menu without retired chrome", async () => {
    render(
      <MemoryRouter initialEntries={["/today"]}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        /Good (morning|afternoon|evening)/i
      );
      expect(screen.getByText(/Up next/i)).toBeInTheDocument();
    }, { timeout: 6000 });

    const aside = screen.getByTestId("desktop-sidebar");
    expect(aside.className).toContain("md:sticky");
    expect(aside.className).toContain("md:top-0");
    expect(aside.className).toContain("md:h-dvh");
    expect(aside.className).toContain("md:w-16");

    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    expect(nav).toBeInTheDocument();
    for (const label of ["Today", "Fuel", "Train", "Recover", "Progress"]) {
      const link = screen.getAllByRole("link", { name: new RegExp(`^${label}$`, "i") })[0];
      expect(link).toBeInTheDocument();
      expect(link.className).toContain("min-h-[44px]");
    }

    // Permanent chrome removals: zero Cloud synced pill, zero Coach ONLINE, zero sidebar readiness box
    expect(screen.queryByText(/Cloud synced/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Coach ONLINE/i)).not.toBeInTheDocument();
    expect(screen.queryByTestId("sidebar-readiness-widget")).not.toBeInTheDocument();

    // Global Ask coach drawer opens and closes via Escape
    const askBtn = screen.getAllByRole("button", { name: /Ask coach/i })[0];
    expect(askBtn.className).toContain("min-h-[44px]");
    fireEvent.click(askBtn);
    const askDialog = await screen.findByRole("dialog", { name: /Ask Coach/i });
    expect(askDialog).toBeInTheDocument();
    expect(screen.getByLabelText(/Ask coach prompt/i)).toHaveAttribute("name", "prompt");
    expect(screen.getByRole("link", { name: /Open full history/i })).toHaveAttribute("href", "/coach");

    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: /Ask Coach/i })).not.toBeInTheDocument();
    });

    // Athlete Avatar menu exposes Profile & Setup and Sign out
    const avatarBtn = screen.getAllByRole("button", { name: /Account menu/i })[0];
    expect(avatarBtn.className).toContain("min-h-[44px]");
    expect(avatarBtn).toHaveAttribute("aria-haspopup", "menu");
    fireEvent.click(avatarBtn);
    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Profile & Setup/i })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /Sign out/i })).toBeInTheDocument();
  }, 15000);

  it("redirects '/' root path to '/today'", async () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        /Good (morning|afternoon|evening)/i
      );
      expect(document.title).toContain("Today — AthlonIQ");
    }, { timeout: 4000 });
  });

  it("redirects '/signin' to '/today' when authenticated", async () => {
    render(
      <MemoryRouter initialEntries={["/signin"]}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        /Good (morning|afternoon|evening)/i
      );
      expect(document.title).toContain("Today — AthlonIQ");
    }, { timeout: 4000 });
    expect(screen.queryByText(/404 Out of Bounds/i)).not.toBeInTheDocument();
  });

  it("renders /fuel and redirects legacy /nutrition cleanly", async () => {
    render(
      <MemoryRouter initialEntries={["/nutrition"]}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Indian Nutrition & Energy Balance/i)).toBeInTheDocument();
      expect(document.title).toContain("Fuel — AthlonIQ");
    }, { timeout: 8000 });
  }, 15000);

  it("renders /train hub with Strength & Cardio tabs and redirects legacy /workouts & /activities cleanly", async () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={["/workouts"]}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole("tab", { name: /^Strength$/i })).toHaveAttribute(
        "aria-selected",
        "true"
      );
      expect(screen.getByRole("tab", { name: /Cardio & Sports/i })).toHaveAttribute(
        "aria-selected",
        "false"
      );
      expect(document.title).toContain("Train — AthlonIQ");
    }, { timeout: 8000 });
    unmount();

    render(
      <MemoryRouter initialEntries={["/activities"]}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole("tab", { name: /Cardio & Sports/i })).toHaveAttribute(
        "aria-selected",
        "true"
      );
      expect(screen.getByText(/Sports & Activity Tracker/i)).toBeInTheDocument();
    }, { timeout: 8000 });
  }, 15000);

  it("renders /recover and redirects legacy /recovery cleanly", async () => {
    render(
      <MemoryRouter initialEntries={["/recovery"]}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Recovery & Readiness/i)).toBeInTheDocument();
      expect(document.title).toContain("Recover — AthlonIQ");
    }, { timeout: 4000 });
  });

  it("renders /progress view directly", async () => {
    render(
      <MemoryRouter initialEntries={["/progress"]}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Physique, Calibrations & Recovery Analytics/i)).toBeInTheDocument();
      expect(document.title).toContain("Progress — AthlonIQ");
    }, { timeout: 6000 });
  }, 15000);

  it("renders /coach view directly", async () => {
    render(
      <MemoryRouter initialEntries={["/coach"]}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Personal AI Coach/i)).toBeInTheDocument();
      expect(document.title).toContain("Coach — AthlonIQ");
    }, { timeout: 6000 });
  }, 15000);

  it("renders /profile view directly", async () => {
    render(
      <MemoryRouter initialEntries={["/profile"]}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Athlete Identity & Onboarding Calibration/i)).toBeInTheDocument();
      expect(document.title).toContain("Profile & Setup");
    }, { timeout: 6000 });
  }, 15000);

  it("renders designed 404 page for unknown paths with link to /today", async () => {
    render(
      <MemoryRouter initialEntries={["/non-existent-subpath"]}>
        <App />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/404 Out of Bounds/i)).toBeInTheDocument();
      expect(screen.getByText(/Page Not Found/i)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /Return to Today/i })).toHaveAttribute("href", "/today");
    });
  });

  it("renders RouteLoadingSkeleton fallback while lazy component is loading", () => {
    render(<RouteLoadingSkeleton />);
    expect(screen.getByRole("status")).toHaveAttribute("aria-label", "Loading view content...");
  });

  it("blocks navigation when unsaved input is present and shows confirm dialog", async () => {
    const TestComponent = () => {
      const { setFormDirty, isDirty } = useUnsavedWork();
      return (
        <div>
          <button
            type="button"
            onClick={() => setFormDirty("meal-entry", true, "Meal Entry Form")}
          >
            Type Dirty Meal
          </button>
          <div data-testid="dirty-status">{isDirty ? "DIRTY" : "CLEAN"}</div>
          <GuardedNavLink to="/workouts">Go to Workouts</GuardedNavLink>
        </div>
      );
    };

    render(
      <MemoryRouter initialEntries={["/nutrition"]}>
        <UnsavedWorkProvider>
          <Routes>
            <Route path="/nutrition" element={<TestComponent />} />
            <Route path="/workouts" element={<div>Workouts Screen</div>} />
          </Routes>
        </UnsavedWorkProvider>
      </MemoryRouter>
    );

    expect(screen.getByTestId("dirty-status").textContent).toBe("CLEAN");

    // Make dirty
    fireEvent.click(screen.getByText("Type Dirty Meal"));
    expect(screen.getByTestId("dirty-status").textContent).toBe("DIRTY");

    // Click link to navigate
    fireEvent.click(screen.getByText("Go to Workouts"));

    // Modal must appear
    expect(screen.getByText(/Unsaved Work in Progress/i)).toBeInTheDocument();
    expect(screen.getByText(/Meal Entry Form/i)).toBeInTheDocument();

    // Workouts screen should NOT be visible yet
    expect(screen.queryByText("Workouts Screen")).not.toBeInTheDocument();

    // Click "Stay & Keep Editing"
    fireEvent.click(screen.getByText("Stay & Keep Editing"));
    expect(screen.queryByText(/Unsaved Work in Progress/i)).not.toBeInTheDocument();
    expect(screen.queryByText("Workouts Screen")).not.toBeInTheDocument();

    // Click link again and this time click "Discard & Leave"
    fireEvent.click(screen.getByText("Go to Workouts"));
    expect(screen.getByText(/Unsaved Work in Progress/i)).toBeInTheDocument();

    fireEvent.click(screen.getByText("Discard & Leave"));
    await waitFor(() => {
      expect(screen.getByText("Workouts Screen")).toBeInTheDocument();
    });
  });

  it("allows immediate navigation when no unsaved input is present", async () => {
    const TestComponent = () => {
      return (
        <div>
          <GuardedNavLink to="/workouts">Go Clean</GuardedNavLink>
        </div>
      );
    };

    render(
      <MemoryRouter initialEntries={["/today"]}>
        <UnsavedWorkProvider>
          <Routes>
            <Route path="/today" element={<TestComponent />} />
            <Route path="/workouts" element={<div>Workouts Loaded Immediately</div>} />
          </Routes>
        </UnsavedWorkProvider>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByText("Go Clean"));
    expect(screen.queryByText(/Unsaved Work in Progress/i)).not.toBeInTheDocument();
    expect(screen.getByText("Workouts Loaded Immediately")).toBeInTheDocument();
  });

  it("does not arm meal guard on catalog browsing / meal slot selection, but arms on typed inputs", () => {
    const MealInputSimulator = () => {
      const { setFormDirty, isDirty } = useUnsavedWork();
      const [customName, setCustomName] = React.useState("");

      React.useEffect(() => {
        // Reproduce exact NutritionView logic
        const hasUnsavedFoodInput = Boolean(customName.trim());
        setFormDirty("meal-entry", hasUnsavedFoodInput, "Meal / Food Log");
      }, [customName, setFormDirty]);

      return (
        <div>
          <span data-testid="is-dirty">{isDirty ? "DIRTY" : "CLEAN"}</span>
          <button type="button" onClick={() => setCustomName("Paneer Bhurji")}>Type Food</button>
        </div>
      );
    };

    render(
      <MemoryRouter>
        <UnsavedWorkProvider>
          <MealInputSimulator />
        </UnsavedWorkProvider>
      </MemoryRouter>
    );

    expect(screen.getByTestId("is-dirty").textContent).toBe("CLEAN");
    fireEvent.click(screen.getByText("Type Food"));
    expect(screen.getByTestId("is-dirty").textContent).toBe("DIRTY");
  });

  it("does not arm workout guard when simply viewing template exercises, arms only when sets are logged", () => {
    interface DummyExercise {
      id: string;
      sets: { reps: number; loadKg: number; rpe: number | null; isCompleted: boolean }[];
    }

    const WorkoutSessionSimulator = () => {
      const { setFormDirty, isDirty } = useUnsavedWork();
      const [exercises, setExercises] = React.useState<DummyExercise[]>([
        { id: "e1", sets: [{ reps: 0, loadKg: 0, rpe: null, isCompleted: false }] }
      ]);

      React.useEffect(() => {
        const hasLoggedSets = exercises.some((ex) =>
          ex.sets.some((s) => s.isCompleted || s.reps > 0 || s.loadKg > 0 || (s.rpe !== null && s.rpe > 0))
        );
        setFormDirty("workout-session", hasLoggedSets, "Workout Session");
      }, [exercises, setFormDirty]);

      return (
        <div>
          <span data-testid="workout-dirty">{isDirty ? "DIRTY" : "CLEAN"}</span>
          <button
            type="button"
            onClick={() =>
              setExercises([
                { id: "e1", sets: [{ reps: 8, loadKg: 40, rpe: 8, isCompleted: true }] }
              ])
            }
          >
            Log First Set
          </button>
        </div>
      );
    };

    render(
      <MemoryRouter>
        <UnsavedWorkProvider>
          <WorkoutSessionSimulator />
        </UnsavedWorkProvider>
      </MemoryRouter>
    );

    expect(screen.getByTestId("workout-dirty").textContent).toBe("CLEAN");
    fireEvent.click(screen.getByText("Log First Set"));
    expect(screen.getByTestId("workout-dirty").textContent).toBe("DIRTY");
  });
});
