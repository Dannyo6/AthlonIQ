import { describe, it, expect, vi } from "vitest";
import { supabase } from "@/lib/supabase";
import {
  ProfileDbRowSchema,
  mapDbProfileToDomain,
  profilesRepo,
} from "@/services/repo/profilesRepo";
import { FoodEntryDbRowSchema, mapDbFoodEntryToDomain, foodEntriesRepo } from "@/services/repo/foodEntriesRepo";
import { WorkoutSessionDbRowSchema, ExerciseSetDbRowSchema, mapDbSetToDomain } from "@/services/repo/workoutSessionsRepo";
import { RecoveryDbRowSchema, mapDbRecoveryToDomain } from "@/services/repo/recoveryRepo";
import { EquipmentDbRowSchema, mapDbEquipmentToDomain } from "@/services/repo/equipmentRepo";

describe("Repository Zod Schema Validation & Domain Mapping", () => {
  describe("ProfileDbRowSchema & Domain Mapping", () => {
    it("validates a complete and correct profile row and maps to domain", () => {
      const validRow = {
        id: "019488a0-7f28-7a54-8e47-cf42861e69ab",
        email: "athlete@athloniq.io",
        full_name: "Test Athlete",
        age: 24,
        height_cm: 180,
        weight_kg: 78.5,
        dietary_pattern: "nonvegetarian" as const,
        primary_goal: "hypertrophy" as const,
        training_scope: ["gym", "running"],
        training_days_per_week: 5,
        training_environment: "home_gym" as const,
        calorie_tracking_habit: "weighing_foods" as const,
        sex: "male" as const,
        waist_cm: 79.5,
        experience_level: "intermediate" as const,
        current_split: "upper_lower" as const,
        weekly_badminton_sessions: 2,
        weekly_running_sessions: 3,
        sleep_baseline_hours: 8.0,
        exercise_limitations: null,
        onboarding_step: 5,
        onboarding_completed: true,
        equipment_confirmed: true,
      };

      const parsed = ProfileDbRowSchema.parse(validRow);
      expect(parsed.full_name).toBe("Test Athlete");
      expect(parsed.weight_kg).toBe(78.5);

      const domain = mapDbProfileToDomain(parsed);
      expect(domain.fullName).toBe("Test Athlete");
      expect(domain.weightKg).toBe(78.5);
      expect(domain.onboardingCompleted).toBe(true);
    });

    it("allows nulls for unknown baselines and defaults without fabricating identity", () => {
      const rowWithDefaults = {
        id: "019488a0-7f28-7a54-8e47-cf42861e69ab",
        email: "newathlete@athloniq.io",
      };

      const parsed = ProfileDbRowSchema.parse(rowWithDefaults);
      expect(parsed.full_name).toBe(null);
      expect(parsed.onboarding_completed).toBe(false);
      expect(parsed.equipment_confirmed).toBe(false);

      const domain = mapDbProfileToDomain(parsed);
      expect(domain.fullName).toBe("");
      expect(domain.onboardingCompleted).toBe(false);
    });

    it("rejects invalid email or out-of-range age", () => {
      const invalidRow = {
        id: "019488a0-7f28-7a54-8e47-cf42861e69ab",
        email: "not-an-email",
        age: 999, // Invalid!
      };

      expect(() => ProfileDbRowSchema.parse(invalidRow)).toThrow();
    });

    it("resolves email from active Supabase session in upsertProfile when incoming profile email is null or blank", async () => {
      const userId = "019488a0-7f28-7a54-8e47-cf42861e69ab";
      const capturedPayloads: any[] = [];

      const fromSpy = vi.spyOn(supabase, "from").mockImplementation(
        () =>
          ({
            upsert: (payload: any) => {
              capturedPayloads.push(payload);
              return {
                select: () => ({
                  single: async () => ({
                    data: {
                      id: userId,
                      email: payload.email ?? "session.athlete@athloniq.io",
                      full_name: "Session Athlete",
                      equipment_confirmed: true,
                    },
                    error: null,
                  }),
                }),
              };
            },
          }) as any
      );

      const getUserSpy = vi.spyOn(supabase.auth, "getUser").mockResolvedValue({
        data: {
          user: {
            id: userId,
            email: "session.athlete@athloniq.io",
          } as any,
        },
        error: null,
      });

      const getSessionSpy = vi.spyOn(supabase.auth, "getSession").mockResolvedValue({
        data: {
          session: {
            user: {
              id: userId,
              email: "fallback.session@athloniq.io",
            },
          } as any,
        },
        error: null,
      });

      const resultFromNull = await profilesRepo.upsertProfile({
        id: userId,
        email: null as any,
        equipmentConfirmed: true,
      });

      expect(capturedPayloads[0].email).toBe("session.athlete@athloniq.io");
      expect(resultFromNull.email).toBe("session.athlete@athloniq.io");

      // Also verify fallback to getSession when getUser returns null user and incoming email is blank
      getUserSpy.mockResolvedValueOnce({ data: { user: null }, error: null } as any);

      const resultFromBlank = await profilesRepo.upsertProfile({
        id: userId,
        email: "   ",
        fullName: "Session Athlete",
      });

      expect(capturedPayloads[1].email).toBe("fallback.session@athloniq.io");
      expect(resultFromBlank.email).toBe("fallback.session@athloniq.io");

      // Even if both getUser and getSession lack an email, never send email: null or blank ""
      getUserSpy.mockResolvedValueOnce({ data: { user: null }, error: null } as any);
      getSessionSpy.mockResolvedValueOnce({ data: { session: null }, error: null } as any);

      await profilesRepo.upsertProfile({
        id: userId,
        email: null as any,
        onboardingCompleted: true,
      });

      expect(capturedPayloads[2]).not.toHaveProperty("email");

      fromSpy.mockRestore();
      getUserSpy.mockRestore();
      getSessionSpy.mockRestore();
    });
  });

  describe("FoodEntryDbRowSchema & Domain Mapping", () => {
    it("validates food entry and enforces positive numeric values", () => {
      const validFood = {
        id: "019488a0-7f28-7a54-8e47-cf42861e69ab",
        user_id: "019488a0-7f28-7a54-8e47-cf42861e69ac",
        logged_date: "2026-10-20",
        meal_slot: "breakfast" as const,
        food_name: "Rolled Oats with Whey",
        quantity: 1.5,
        serving_label: "cup",
        calories_kcal: 380,
        protein_g: 32,
        carbs_g: 48,
        fat_g: 6,
        provenance: "manual_entry" as const,
        is_confirmed: true,
        notes: "Post-morning workout",
      };

      const parsed = FoodEntryDbRowSchema.parse(validFood);
      expect(parsed.food_name).toBe("Rolled Oats with Whey");
      expect(parsed.calories_kcal).toBe(380);
      expect(parsed.protein_g).toBe(32);

      const domain = mapDbFoodEntryToDomain(parsed);
      expect(domain.mealSlot).toBe("breakfast");
      expect(domain.caloriesKcal).toBe(380);
      expect(domain.provenance).toBe("manual_entry");
    });

    it("rejects negative calories or macronutrients", () => {
      const invalidFood = {
        id: "019488a0-7f28-7a54-8e47-cf42861e69ab",
        user_id: "019488a0-7f28-7a54-8e47-cf42861e69ac",
        logged_date: "2026-10-20",
        meal_slot: "lunch" as const,
        food_name: "Negative Energy Food",
        serving_label: "serving",
        calories_kcal: -200, // Invalid!
        protein_g: 10,
        carbs_g: 10,
        fat_g: 5,
      };

      expect(() => FoodEntryDbRowSchema.parse(invalidFood)).toThrow();
    });

    it("throws a clear error when provenance or isConfirmed is missing from createEntry", async () => {
      const baseEntry = {
        loggedDate: "2026-10-20",
        mealSlot: "breakfast" as const,
        foodName: "Morning Oats",
        quantity: 1,
        servingLabel: "1 bowl",
        caloriesKcal: 350,
        proteinG: 15,
        carbsG: 60,
        fatG: 5,
      };

      // Missing provenance
      await expect(
        foodEntriesRepo.createEntry("019488a0-7f28-7a54-8e47-cf42861e69ac", {
          ...baseEntry,
          isConfirmed: true,
        } as any)
      ).rejects.toThrow("[foodEntriesRepo] Explicit provenance is required to create a food entry.");

      // Missing isConfirmed
      await expect(
        foodEntriesRepo.createEntry("019488a0-7f28-7a54-8e47-cf42861e69ac", {
          ...baseEntry,
          provenance: "manual_entry",
        } as any)
      ).rejects.toThrow("[foodEntriesRepo] Explicit isConfirmed boolean is required to create a food entry.");
    });

    it("ensures foodEntriesRepo.createEntry sends explicit provenance and is_confirmed on insert", async () => {
      let capturedPayload: any = null;
      const fakeRow = {
        id: "019488a0-7f28-7a54-8e47-cf42861e69ab",
        user_id: "019488a0-7f28-7a54-8e47-cf42861e69ac",
        logged_date: "2026-10-20",
        meal_slot: "breakfast",
        food_name: "Morning Oats",
        quantity: 1,
        serving_label: "1 bowl",
        calories_kcal: 350,
        protein_g: 15,
        carbs_g: 60,
        fat_g: 5,
        provenance: "manual_entry",
        is_confirmed: true,
        notes: null,
      };

      vi.spyOn(supabase, "from").mockReturnValue({
        insert: (payload: any) => {
          capturedPayload = payload;
          return {
            select: () => ({
              single: async () => ({ data: fakeRow, error: null }),
            }),
          };
        },
      } as any);

      // Explicitly supplying manual_entry and true
      await foodEntriesRepo.createEntry("019488a0-7f28-7a54-8e47-cf42861e69ac", {
        loggedDate: "2026-10-20",
        mealSlot: "breakfast",
        foodName: "Morning Oats",
        quantity: 1,
        servingLabel: "1 bowl",
        caloriesKcal: 350,
        proteinG: 15,
        carbsG: 60,
        fatG: 5,
        provenance: "manual_entry",
        isConfirmed: true,
      });

      expect(capturedPayload).not.toBeNull();
      expect(capturedPayload.provenance).toBe("manual_entry");
      expect(capturedPayload.is_confirmed).toBe(true);

      // Explicitly supplying ai_estimated and false
      await foodEntriesRepo.createEntry("019488a0-7f28-7a54-8e47-cf42861e69ac", {
        loggedDate: "2026-10-20",
        mealSlot: "lunch",
        foodName: "AI Scanned Chicken",
        quantity: 1,
        servingLabel: "100g",
        caloriesKcal: 165,
        proteinG: 31,
        carbsG: 0,
        fatG: 3.6,
        provenance: "ai_estimated",
        isConfirmed: false,
      });

      expect(capturedPayload.provenance).toBe("ai_estimated");
      expect(capturedPayload.is_confirmed).toBe(false);
    });
  });

  describe("EquipmentDbRowSchema", () => {
    it("starts with is_confirmed=false by default", () => {
      const validEquip = {
        id: "019488a0-7f28-7a54-8e47-cf42861e69ab",
        user_id: "019488a0-7f28-7a54-8e47-cf42861e69ac",
        item_key: "adjustable_dumbbells",
        item_name: "Adjustable Dumbbells",
      };

      const parsed = EquipmentDbRowSchema.parse(validEquip);
      expect(parsed.is_confirmed).toBe(false);
      expect(parsed.is_available).toBe(true);
      expect(parsed.max_load_kg).toBe(null);
      expect(parsed.min_increment_kg).toBe(null);

      const domain = mapDbEquipmentToDomain(parsed);
      expect(domain.isConfirmed).toBe(false);
      expect(domain.itemName).toBe("Adjustable Dumbbells");
      expect(domain.maxLoadKg).toBe(null);
      expect(domain.minIncrementKg).toBe(null);
    });
  });

  describe("WorkoutSessionDbRowSchema & ExerciseSetDbRowSchema", () => {
    it("validates valid workout session row", () => {
      const validWorkout = {
        id: "019488a0-7f28-7a54-8e47-cf42861e69ab",
        user_id: "019488a0-7f28-7a54-8e47-cf42861e69ac",
        logged_date: "2026-10-20",
        title: "Upper Body Hypertrophy",
        duration_minutes: 60,
        session_rpe: 8,
        completed: true,
      };
      const parsed = WorkoutSessionDbRowSchema.parse(validWorkout);
      expect(parsed.duration_minutes).toBe(60);
      expect(parsed.session_rpe).toBe(8);
      expect(parsed.completed).toBe(true);
    });

    it("validates exercise set row and maps to domain", () => {
      const validSet = {
        id: "019488a0-7f28-7a54-8e47-cf42861e69ab",
        session_id: "019488a0-7f28-7a54-8e47-cf42861e69ac",
        user_id: "019488a0-7f28-7a54-8e47-cf42861e69ad",
        exercise_name: "Incline Dumbbell Press",
        equipment_key: "adjustable_dumbbells",
        set_order: 1,
        reps: 10,
        load_kg: 28.0,
        is_bodyweight: false,
        rpe: 8.5,
        rir: 2,
        is_completed: true,
        is_pr: true,
        notes: "Smooth tempo",
      };

      const parsed = ExerciseSetDbRowSchema.parse(validSet);
      expect(parsed.load_kg).toBe(28.0);
      expect(parsed.is_pr).toBe(true);

      const domain = mapDbSetToDomain(parsed);
      expect(domain.exerciseName).toBe("Incline Dumbbell Press");
      expect(domain.loadKg).toBe(28.0);
      expect(domain.isPr).toBe(true);
    });

    it("validates valid recovery check-in and maps to domain", () => {
      const validRecovery = {
        id: "019488a0-7f28-7a54-8e47-cf42861e69ab",
        user_id: "019488a0-7f28-7a54-8e47-cf42861e69ac",
        logged_date: "2026-10-20",
        sleep_hours: 8.0,
        sleep_quality: 5,
        soreness: 2,
        fatigue: 2,
        stress: 1,
        readiness_score: 92,
        readiness_status: "Prime" as const,
      };
      const parsed = RecoveryDbRowSchema.parse(validRecovery);
      expect(parsed.readiness_score).toBe(92);
      expect(parsed.sleep_hours).toBe(8.0);

      const domain = mapDbRecoveryToDomain(parsed);
      expect(domain.sleepHours).toBe(8.0);
      expect(domain.sleepQuality).toBe(5);
    });
  });
});
