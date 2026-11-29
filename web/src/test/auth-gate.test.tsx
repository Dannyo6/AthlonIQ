import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, act, fireEvent, waitFor } from "@testing-library/react";
import { App } from "@/app/App";
import { Dither } from "@/components/ui/Dither";
import * as AuthContextModule from "@/features/auth/AuthContext";



// Mock checkBackendHealth
vi.mock("@/services/api", () => ({
  checkBackendHealth: vi.fn().mockResolvedValue({ status: "healthy" }),
}));

describe("Application Session Gate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows obsidian loading screen when session is initializing", () => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: null,
      session: null,
      loading: true,
      signIn: vi.fn(),
      signUp: vi.fn(),
      signOut: vi.fn(),
      resetPassword: vi.fn(),
      reAuthRequired: false,
      dismissReAuthPrompt: vi.fn(),
      authToast: null,
      clearAuthToast: vi.fn(),
    });

    render(<App />);
    expect(screen.getByText(/Initializing AthlonIQ/i)).toBeInTheDocument();
    expect(screen.queryByText(/INITIALIZING ATHLONIQ OS/i)).not.toBeInTheDocument();
  });

  it("gates application and renders redesigned SignInView cleanly when athlete is unauthenticated", async () => {
    vi.spyOn(AuthContextModule, "useAuth").mockReturnValue({
      user: null,
      session: null,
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

    render(<App />);
    expect(screen.getByText("AthlonIQ")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Welcome back" })).toBeInTheDocument();
    expect(screen.getByText("Train with precision. Recover with clarity.")).toBeInTheDocument();
    expect(screen.queryByText(/ROW-LEVEL SECURITY GATEWAY/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/PostgreSQL Row-Level Security/i)).not.toBeInTheDocument();

    const emailInput = screen.getByLabelText(/Email address/i) as HTMLInputElement;
    const passwordInput = screen.getByLabelText(/^Password$/i) as HTMLInputElement;
    const createAccountBtn = screen.getByRole("button", { name: /^Create account$/i });
    const forgotBtn = screen.getByRole("button", { name: /Forgot password\?/i });
    const togglePasswordBtn = screen.getByRole("button", { name: /Show password/i });
    const submitBtn = screen.getByRole("button", { name: /^Sign in$/i });

    expect(emailInput.className).toContain("min-h-[44px]");
    expect(passwordInput.className).toContain("min-h-[44px]");
    expect(createAccountBtn.className).toContain("min-h-[44px]");
    expect(forgotBtn.className).toContain("min-h-[44px]");
    expect(togglePasswordBtn.className).toContain("min-h-[44px]");
    expect(togglePasswordBtn).toHaveAttribute("aria-pressed", "false");
    expect(passwordInput.type).toBe("password");
    expect(submitBtn.className).toContain("min-h-[48px]");

    // Verify BrandMark AlphaWave SVG renders cleanly without raw hex attributes
    expect(document.querySelector('svg[viewBox="0 0 48 48"]')).not.toBeNull();

    // Toggling Show / Hide password updates input type and aria-pressed cleanly
    fireEvent.click(togglePasswordBtn);
    expect(passwordInput.type).toBe("text");
    expect(screen.getByRole("button", { name: /Hide password/i })).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    // Typing into Email and Password fields updates input values cleanly without errors when webgl2 is unavailable
    fireEvent.change(emailInput, { target: { value: "athlete@domain.com" } });
    fireEvent.change(passwordInput, { target: { value: "strongpass123" } });
    expect(emailInput.value).toBe("athlete@domain.com");
    expect(passwordInput.value).toBe("strongpass123");

    // Switching to Create account updates heading, reveals Athlete name, hides Forgot password?, and toggles header link to Sign in
    fireEvent.click(createAccountBtn);
    expect(
      screen.getByRole("heading", { level: 1, name: "Create your account" })
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Athlete name/i).className).toContain("min-h-[44px]");
    expect(screen.queryByRole("button", { name: /Forgot password\?/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Sign in$/i }).className).toContain("min-h-[44px]");

    // Verify Dither graceful null fallback in JSDOM when webgl2 context returns null
    const { container } = render(<Dither />);
    await waitFor(() => {
      expect(container.querySelector("canvas")).toBeNull();
    });
  });

  it("renders authenticated application workspace when session is present", async () => {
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

    await act(async () => {
      render(<App />);
    });
    expect(await screen.findByText(/Readiness/i, {}, { timeout: 6000 })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Primary navigation" })).toBeInTheDocument();
    expect(screen.queryByText(/Readiness State/i)).not.toBeInTheDocument();
  });
});
