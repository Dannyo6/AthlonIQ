import { z } from "zod";
import { supabase } from "@/lib/supabase";
import { WorkoutTemplate, TemplateExercise, Weekday } from "@/types";

export const WeekdaySchema = z.enum([
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
]);

export const TemplateExerciseDbRowSchema = z.object({
  id: z.string().uuid(),
  template_id: z.string().uuid(),
  user_id: z.string().uuid(),
  exercise_name: z.string().min(1),
  category: z.string().min(1),
  equipment_key: z.string().nullable().default(null),
  target_sets: z.coerce.number().int().min(1),
  target_reps_min: z.coerce.number().int().min(1),
  target_reps_max: z.coerce.number().int().min(1),
  rest_seconds: z.coerce.number().int().min(0),
  sort_order: z.coerce.number().int().min(0).default(0),
});

export const WorkoutTemplateDbRowSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  name: z.string(),
  focus: z.string(),
  estimated_duration_min: z.coerce.number().int().nullable().default(null),
  is_starter: z.boolean().default(false),
  starter_key: z.string().nullable().default(null),
  scheduled_weekdays: z.array(WeekdaySchema).default([]),
});

export const SaveWorkoutTemplateRpcSchema = z.object({
  template: WorkoutTemplateDbRowSchema,
  exercises: z.array(TemplateExerciseDbRowSchema),
});

const ExplicitExerciseWriteSchema = z
  .object({
    exerciseName: z.string().trim().min(1),
    category: z.string().trim().min(1),
    equipmentKey: z.string().nullable().optional(),
    targetSets: z.number().int().min(1),
    targetRepsMin: z.number().int().min(1),
    targetRepsMax: z.number().int().min(1),
    restSeconds: z.number().int().min(0),
    sortOrder: z.number().int().min(0).optional(),
  })
  .refine((ex) => ex.targetRepsMax >= ex.targetRepsMin, {
    message: "targetRepsMax must be >= targetRepsMin",
  });

export function mapDbTemplateExerciseToDomain(
  row: z.infer<typeof TemplateExerciseDbRowSchema>
): TemplateExercise {
  return {
    id: row.id,
    exerciseName: row.exercise_name,
    category: row.category,
    equipmentKey: row.equipment_key,
    targetSets: row.target_sets,
    targetRepsMin: row.target_reps_min,
    targetRepsMax: row.target_reps_max,
    restSeconds: row.rest_seconds,
    sortOrder: row.sort_order,
  };
}

export function mapDbTemplateToDomain(
  row: z.infer<typeof WorkoutTemplateDbRowSchema>,
  exercises: TemplateExercise[]
): WorkoutTemplate {
  return {
    id: row.id,
    name: row.name,
    focus: row.focus,
    estimatedDurationMin: row.estimated_duration_min ?? undefined,
    isStarter: row.is_starter,
    starterKey: row.starter_key,
    scheduledWeekdays: row.scheduled_weekdays as Weekday[],
    exercises,
  };
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const workoutTemplatesRepo = {
  async fetchTemplates(userId: string): Promise<WorkoutTemplate[]> {
    const { data: templateRows, error: tErr } = await supabase
      .from("workout_templates")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: true });

    if (tErr) {
      throw new Error(`[workoutTemplatesRepo] Error fetching templates: ${tErr.message}`);
    }
    if (!templateRows || templateRows.length === 0) return [];

    const templateIds = templateRows.map((t) => t.id);
    const { data: exerciseRows, error: exErr } = await supabase
      .from("workout_template_exercises")
      .select("*")
      .eq("user_id", userId)
      .in("template_id", templateIds)
      .order("sort_order", { ascending: true });

    if (exErr) {
      throw new Error(`[workoutTemplatesRepo] Error fetching template exercises: ${exErr.message}`);
    }

    const exercisesByTemplate: Record<string, TemplateExercise[]> = {};
    (exerciseRows || []).forEach((row) => {
      const validated = TemplateExerciseDbRowSchema.parse(row);
      exercisesByTemplate[validated.template_id] =
        exercisesByTemplate[validated.template_id] || [];
      exercisesByTemplate[validated.template_id].push(
        mapDbTemplateExerciseToDomain(validated)
      );
    });

    return templateRows.map((row) => {
      const validated = WorkoutTemplateDbRowSchema.parse(row);
      return mapDbTemplateToDomain(
        validated,
        exercisesByTemplate[validated.id] || []
      );
    });
  },

  async saveTemplate(
    userId: string,
    template: WorkoutTemplate
  ): Promise<WorkoutTemplate> {
    if (!userId) {
      throw new Error("[workoutTemplatesRepo] Authenticated userId is required.");
    }
    if (typeof template.isStarter !== "boolean") {
      throw new Error(
        "[workoutTemplatesRepo] Explicit isStarter boolean is required to save a workout template."
      );
    }
    if (!Array.isArray(template.scheduledWeekdays)) {
      throw new Error(
        "[workoutTemplatesRepo] Explicit scheduledWeekdays array is required to save a workout template."
      );
    }
    const validatedWeekdays = z.array(WeekdaySchema).parse(template.scheduledWeekdays);

    const hasUuid = Boolean(template.id && UUID_REGEX.test(template.id));
    const resolvedStarterKey =
      template.starterKey ??
      (template.isStarter && !hasUuid ? template.id : null);

    const exercisesPayload = (template.exercises ?? []).map((ex, idx) => {
      const validEx = ExplicitExerciseWriteSchema.parse(ex);
      return {
        exercise_name: validEx.exerciseName,
        category: validEx.category,
        equipment_key: validEx.equipmentKey ?? null,
        target_sets: validEx.targetSets,
        target_reps_min: validEx.targetRepsMin,
        target_reps_max: validEx.targetRepsMax,
        rest_seconds: validEx.restSeconds,
        sort_order: validEx.sortOrder !== undefined ? validEx.sortOrder : idx + 1,
      };
    });

    const { data, error } = await supabase.rpc("save_workout_template", {
      p_id: hasUuid ? template.id : null,
      p_name: template.name,
      p_focus: template.focus,
      p_estimated_duration_min: template.estimatedDurationMin ?? null,
      p_is_starter: template.isStarter,
      p_starter_key: resolvedStarterKey,
      p_scheduled_weekdays: validatedWeekdays,
      p_exercises: exercisesPayload,
    });

    if (error) {
      throw new Error(`[workoutTemplatesRepo] Error saving template: ${error.message}`);
    }

    const parsed = SaveWorkoutTemplateRpcSchema.parse(data);
    return mapDbTemplateToDomain(
      parsed.template,
      parsed.exercises.map(mapDbTemplateExerciseToDomain)
    );
  },

  async deleteTemplate(userId: string, templateId: string): Promise<void> {
    const { error } = await supabase
      .from("workout_templates")
      .delete()
      .eq("id", templateId)
      .eq("user_id", userId);

    if (error) {
      throw new Error(`[workoutTemplatesRepo] Error deleting template: ${error.message}`);
    }
  },
};
