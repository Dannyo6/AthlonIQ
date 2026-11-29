import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { DashboardView } from "@/features/dashboard/DashboardView";
import * as useAthloniqStateModule from "@/hooks/useAthloniqState";

describe("UI-2: Today Dashboard Screen & Components (390px spec)", () => {
  const baseProfile = {
    fullName: "Alex Mercer",
    weightKg: 75,
    heightCm: 180,
    onboardingCompleted: true,
    equipmentConfirmed: true,
    trainingDaysPerWeek: 4,
    trainingScope: ["push", "pull", "legs"],
  };

  const baseGoals = {
    calorieTargetKcal: 2500,
    calorieProvenance: "user_confirmed" as const,
    proteinTargetG: 150,
    proteinMinG: 120,
    proteinMaxG: 165,
    proteinProvenance: "user_confirmed" as const,
  };

  const mockCheckIn = {
    sleepHours: 8,
    sleepQuality: 4,
    soreness: 2,
    fatigue: 2,
  };

  const mockReadiness = {
    readinessScore: 88,
    status: "Prime" as const,
    guidance: "High readiness for intensive training.",
    triggers: ["Deep sleep (+5)"],
    provenance: "calculated_estimate" as const,
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  function setupStateMock(overrides: Record<string, any> = {}) {
    const defaultState = {
      profile: baseProfile as any,
      equipment: [
        { id: "1", itemKey: "barbell", itemName: "Barbell & Bench", isConfirmed: true, isAvailable: true, maxLoadKg: 100, minIncrementKg: 2.5 },
        { id: "2", itemKey: "rack", itemName: "Squat Rack", isConfirmed: true, isAvailable: true, maxLoadKg: 150, minIncrementKg: 2.5 },
      ] as any,
      goals: baseGoals as any,
      updateGoals: vi.fn(),
      todayCheckIn: mockCheckIn,
      hasTodayCheckIn: true,
      readiness: mockReadiness,
      submitCheckIn: vi.fn(),
      foodEntries: [],
      getFoodEntriesForDate: () => [],
      workoutSessions: [],
      activitySessions: [],
      bodyMetrics: [
        { id: "1", loggedDate: "2026-11-01", weightKg: 75.2 },
        { id: "2", loggedDate: "2026-11-03", weightKg: 75.0 },
        { id: "3", loggedDate: "2026-11-05", weightKg: 74.8 },
      ],
      isDemoFixtureActive: false,
      preferences: { timezone: "Asia/Kolkata" },
      loadDemoFixture: vi.fn(),
      resetDemoFixture: vi.fn(),
      ...overrides,
    };

    vi.spyOn(useAthloniqStateModule, "useAthloniqState").mockReturnValue(defaultState as any);
  }

  it("renders Run-of-the-Day timeline links with canonical /fuel, /train, /progress, and /recover hrefs and 44px touch targets", () => {
    setupStateMock();

    render(
      <MemoryRouter>
        <DashboardView onNavigate={vi.fn()} />
      </MemoryRouter>
    );

    // Hero Strip & Chronological Ledger links
    const fuelLink = screen.getByRole("link", { name: /^Add$|^Log meal$/i });
    expect(fuelLink).toBeInTheDocument();
    expect(fuelLink.getAttribute("href")).toBe("/fuel");
    expect(fuelLink.className).toContain("min-h-[44px]");

    const trainLink = screen.getByRole("link", { name: /^Start$|^Start session$/i });
    expect(trainLink).toBeInTheDocument();
    expect(trainLink.getAttribute("href")).toBe("/train");
    expect(trainLink.className).toContain("min-h-[44px]");

    const weightLink = screen.getByRole("link", { name: /^Log$|^Log weigh-in$/i });
    expect(weightLink).toBeInTheDocument();
    expect(weightLink.getAttribute("href")).toBe("/progress");
    expect(weightLink.className).toContain("min-h-[44px]");

    const checkInLink = screen.getByRole("link", { name: /^Check in$|^Recovery log$/i });
    expect(checkInLink).toBeInTheDocument();
    expect(checkInLink.getAttribute("href")).toBe("/recover");
    expect(checkInLink.className).toContain("min-h-[44px]");
  });

  it("null calorie target displays 'Set calorie target' and strictly hides kcal ratios", () => {
    setupStateMock({
      goals: {
        ...baseGoals,
        calorieTargetKcal: null,
      } as any,
    });

    render(
      <MemoryRouter>
        <DashboardView onNavigate={vi.fn()} />
      </MemoryRouter>
    );

    expect(screen.getByText(/Set calorie target/i)).toBeInTheDocument();
    expect(screen.queryByText(/\/ 2,500 kcal/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\/ 2500 kcal/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\/ null kcal/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/kcal remaining/i)).not.toBeInTheDocument();
  });

  it("unconfirmed equipment shows the confirm state and blocks planned progression", () => {
    setupStateMock({
      profile: {
        ...baseProfile,
        equipmentConfirmed: false,
      } as any,
      equipment: [
        { id: "1", itemKey: "barbell", itemName: "Barbell & Bench", isConfirmed: false, isAvailable: true, maxLoadKg: 100, minIncrementKg: 2.5 },
        { id: "2", itemKey: "rack", itemName: "Squat Rack", isConfirmed: false, isAvailable: true, maxLoadKg: 150, minIncrementKg: 2.5 },
      ] as any,
    });

    render(
      <MemoryRouter>
        <DashboardView onNavigate={vi.fn()} />
      </MemoryRouter>
    );

    // Today's training card should state "Confirm your equipment"
    const confirmCards = screen.getAllByText(/Confirm your equipment/i);
    expect(confirmCards.length).toBeGreaterThan(0);

    // Verify presence of equipment notice
    expect(
      screen.getByText(/2 home gym item\(s\) are unconfirmed/i)
    ).toBeInTheDocument();
  });

  it("fewer than 3 weights displays the 'Need 3 weigh-ins' insufficient data message", () => {
    setupStateMock({
      bodyMetrics: [
        { id: "1", loggedDate: "2026-11-01", weightKg: 75.2 },
        { id: "2", loggedDate: "2026-11-03", weightKg: 75.0 },
      ],
    });

    render(
      <MemoryRouter>
        <DashboardView onNavigate={vi.fn()} />
      </MemoryRouter>
    );

    // Must show "Need 3 weigh-ins"
    expect(screen.getByText(/Need 3 weigh-ins/i)).toBeInTheDocument();
    expect(screen.getByText(/2\/3 weigh-ins logged/i)).toBeInTheDocument();
  });

  it("displays sparkline and rolling average when 3 or more weigh-ins exist", () => {
    setupStateMock({
      bodyMetrics: [
        { id: "1", loggedDate: "2026-11-01", weightKg: 75.2 },
        { id: "2", loggedDate: "2026-11-03", weightKg: 75.0 },
        { id: "3", loggedDate: "2026-11-05", weightKg: 74.8 },
      ],
    });

    render(
      <MemoryRouter>
        <DashboardView onNavigate={vi.fn()} />
      </MemoryRouter>
    );

    expect(screen.queryByText(/Need 3 weigh-ins/i)).not.toBeInTheDocument();
    expect(screen.getByText(/7-Day Rolling Avg:/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Weight trend sparkline/i)).toBeInTheDocument();
  });

  it("greeting uses profile name only when set, falling back to clean greeting without null", () => {
    // 1. Name is set
    setupStateMock({
      profile: { ...baseProfile, fullName: "Alex Mercer" } as any,
    });

    const { unmount } = render(
      <MemoryRouter>
        <DashboardView onNavigate={vi.fn()} />
      </MemoryRouter>
    );

    expect(screen.getByText(/Alex Mercer/i)).toBeInTheDocument();
    unmount();

    // 2. Name is null
    setupStateMock({
      profile: { ...baseProfile, fullName: null as any } as any,
    });

    render(
      <MemoryRouter>
        <DashboardView onNavigate={vi.fn()} />
      </MemoryRouter>
    );

    expect(screen.queryByText(/null/i)).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      /Good (morning|afternoon|evening)/i
    );
  });

  it("ReadinessStrip quick check-in drawer initializes empty and keeps Submit disabled until all 4 required fields are selected", () => {
    const submitSpy = vi.fn();
    setupStateMock({
      hasTodayCheckIn: false,
      readiness: null,
      todayCheckIn: {
        date: "2026-11-27",
        sleepHours: null,
        sleepQuality: null,
        soreness: null,
        fatigue: null,
        stress: null,
      },
      submitCheckIn: submitSpy,
    });

    render(
      <MemoryRouter>
        <DashboardView onNavigate={vi.fn()} />
      </MemoryRouter>
    );

    expect(screen.getByRole("button", { name: /Quick Check-in|Log check-in/i })).toBeInTheDocument();
    const expandBtn = screen.getByRole("button", { name: /Quick Check-in|Log check-in/i });
    fireEvent.click(expandBtn);

    const sleepInput = screen.getByLabelText(/Sleep Hours/i) as HTMLInputElement;
    const qualitySelect = screen.getByLabelText(/Quality \(1-5\)/i) as HTMLSelectElement;
    const sorenessSelect = screen.getByLabelText(/Soreness \(1-5\)/i) as HTMLSelectElement;
    const fatigueSelect = screen.getByLabelText(/Fatigue \(1-5\)/i) as HTMLSelectElement;

    expect(sleepInput.value).toBe("");
    expect(qualitySelect.value).toBe("");
    expect(sorenessSelect.value).toBe("");
    expect(fatigueSelect.value).toBe("");

    const saveBtn = screen.getByRole("button", { name: /Save Check-in/i });
    expect(saveBtn).toBeDisabled();

    fireEvent.change(sleepInput, { target: { value: "8" } });
    fireEvent.change(qualitySelect, { target: { value: "5" } });
    fireEvent.change(sorenessSelect, { target: { value: "1" } });
    expect(saveBtn).toBeDisabled();

    fireEvent.change(fatigueSelect, { target: { value: "2" } });
    expect(saveBtn).not.toBeDisabled();

    fireEvent.click(saveBtn);
    expect(submitSpy).toHaveBeenCalledWith({
      sleepHours: 8,
      sleepQuality: 5,
      soreness: 1,
      fatigue: 2,
    });
  });

  it("Weekly Workload Balance shows neutral 'No sessions' instead of 'OPTIMAL' when zero workouts and activities are logged", () => {
    setupStateMock({
      workoutSessions: [],
      activitySessions: [],
    });

    render(
      <MemoryRouter>
        <DashboardView onNavigate={vi.fn()} />
      </MemoryRouter>
    );

    const workloadTrigger = screen.getByRole("button", { name: /Weekly Workload Balance/i });
    expect(workloadTrigger).toHaveTextContent(/No sessions/i);
    expect(workloadTrigger).not.toHaveTextContent(/OPTIMAL/i);

    fireEvent.click(workloadTrigger);
    expect(
      screen.getByText(/No workouts or activities logged in the last 7 days/i)
    ).toBeInTheDocument();
  });

  it("limits Today Ledger to at most one raised surface (active checkpoint) when rendering", () => {
    setupStateMock({
      hasTodayCheckIn: false,
      readiness: null,
    });

    const { container } = render(
      <MemoryRouter>
        <DashboardView onNavigate={vi.fn()} />
      </MemoryRouter>
    );

    const raisedSurfaces = container.querySelectorAll('[data-surface="raised"]');
    expect(raisedSurfaces.length).toBe(1);
  });
});
