-- =============================================================================
-- Migration: 20261130000007_atomic_templates_and_hardening.sql
-- Description:
--   1. Drop column defaults on public.workout_template_exercises
--      (category, target_sets, target_reps_min, target_reps_max, rest_seconds)
--      so every writer must supply explicit values (idempotent).
--   2. Add SECURITY INVOKER RPC public.save_workout_template(...) that derives
--      user_id strictly from auth.uid(), upserts the workout_templates row,
--      and replaces its workout_template_exercises rows in one transaction.
--   3. Revoke INSERT, UPDATE, DELETE on all existing public tables from anon
--      and alter default privileges in schema public so future tables do not
--      grant DML privileges to anon (idempotent).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Drop implicit defaults on public.workout_template_exercises
-- -----------------------------------------------------------------------------
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'workout_template_exercises'
          AND column_name = 'category'
          AND column_default IS NOT NULL
    ) THEN
        ALTER TABLE public.workout_template_exercises
            ALTER COLUMN category DROP DEFAULT;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'workout_template_exercises'
          AND column_name = 'target_sets'
          AND column_default IS NOT NULL
    ) THEN
        ALTER TABLE public.workout_template_exercises
            ALTER COLUMN target_sets DROP DEFAULT;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'workout_template_exercises'
          AND column_name = 'target_reps_min'
          AND column_default IS NOT NULL
    ) THEN
        ALTER TABLE public.workout_template_exercises
            ALTER COLUMN target_reps_min DROP DEFAULT;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'workout_template_exercises'
          AND column_name = 'target_reps_max'
          AND column_default IS NOT NULL
    ) THEN
        ALTER TABLE public.workout_template_exercises
            ALTER COLUMN target_reps_max DROP DEFAULT;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'workout_template_exercises'
          AND column_name = 'rest_seconds'
          AND column_default IS NOT NULL
    ) THEN
        ALTER TABLE public.workout_template_exercises
            ALTER COLUMN rest_seconds DROP DEFAULT;
    END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 2. Atomic Workout Template Upsert & Exercise Replacement RPC
--    SECURITY INVOKER: executes with caller's RLS policies; user_id comes strictly
--    from auth.uid(). Template upsert + exercise replacement execute atomically.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.save_workout_template(
    p_id UUID DEFAULT NULL,
    p_name TEXT DEFAULT NULL,
    p_focus TEXT DEFAULT NULL,
    p_estimated_duration_min INTEGER DEFAULT NULL,
    p_is_starter BOOLEAN DEFAULT FALSE,
    p_starter_key TEXT DEFAULT NULL,
    p_scheduled_weekdays TEXT[] DEFAULT '{}'::TEXT[],
    p_exercises JSONB DEFAULT '[]'::JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_template public.workout_templates%ROWTYPE;
    v_clean_starter_key TEXT;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authenticated session required' USING ERRCODE = '42501';
    END IF;

    IF p_name IS NULL OR btrim(p_name) = '' THEN
        RAISE EXCEPTION 'Template name is required' USING ERRCODE = '22023';
    END IF;

    IF p_focus IS NULL OR btrim(p_focus) = '' THEN
        RAISE EXCEPTION 'Template focus is required' USING ERRCODE = '22023';
    END IF;

    IF p_is_starter IS NULL THEN
        RAISE EXCEPTION 'Explicit is_starter boolean is required' USING ERRCODE = '23502';
    END IF;

    IF p_scheduled_weekdays IS NULL THEN
        RAISE EXCEPTION 'Explicit scheduled_weekdays array is required' USING ERRCODE = '23502';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM unnest(p_scheduled_weekdays) AS w(day)
        GROUP BY w.day
        HAVING count(*) > 1
    ) THEN
        RAISE EXCEPTION 'Duplicate weekdays are not allowed in scheduled_weekdays' USING ERRCODE = '22023';
    END IF;

    IF p_exercises IS NULL OR jsonb_typeof(p_exercises) <> 'array' THEN
        RAISE EXCEPTION 'p_exercises must be a JSON array' USING ERRCODE = '22023';
    END IF;

    v_clean_starter_key := NULLIF(btrim(COALESCE(p_starter_key, '')), '');

    IF p_id IS NOT NULL THEN
        INSERT INTO public.workout_templates (
            id,
            user_id,
            name,
            focus,
            estimated_duration_min,
            is_starter,
            starter_key,
            scheduled_weekdays
        ) VALUES (
            p_id,
            v_user_id,
            btrim(p_name),
            btrim(p_focus),
            p_estimated_duration_min,
            p_is_starter,
            v_clean_starter_key,
            p_scheduled_weekdays
        )
        ON CONFLICT (id) DO UPDATE SET
            name = EXCLUDED.name,
            focus = EXCLUDED.focus,
            estimated_duration_min = EXCLUDED.estimated_duration_min,
            is_starter = EXCLUDED.is_starter,
            starter_key = EXCLUDED.starter_key,
            scheduled_weekdays = EXCLUDED.scheduled_weekdays
        RETURNING * INTO v_template;
    ELSIF v_clean_starter_key IS NOT NULL THEN
        INSERT INTO public.workout_templates (
            user_id,
            name,
            focus,
            estimated_duration_min,
            is_starter,
            starter_key,
            scheduled_weekdays
        ) VALUES (
            v_user_id,
            btrim(p_name),
            btrim(p_focus),
            p_estimated_duration_min,
            p_is_starter,
            v_clean_starter_key,
            p_scheduled_weekdays
        )
        ON CONFLICT (user_id, starter_key) WHERE starter_key IS NOT NULL DO UPDATE SET
            name = EXCLUDED.name,
            focus = EXCLUDED.focus,
            estimated_duration_min = EXCLUDED.estimated_duration_min,
            is_starter = EXCLUDED.is_starter,
            scheduled_weekdays = EXCLUDED.scheduled_weekdays
        RETURNING * INTO v_template;
    ELSE
        INSERT INTO public.workout_templates (
            user_id,
            name,
            focus,
            estimated_duration_min,
            is_starter,
            starter_key,
            scheduled_weekdays
        ) VALUES (
            v_user_id,
            btrim(p_name),
            btrim(p_focus),
            p_estimated_duration_min,
            p_is_starter,
            NULL,
            p_scheduled_weekdays
        )
        RETURNING * INTO v_template;
    END IF;

    DELETE FROM public.workout_template_exercises
    WHERE template_id = v_template.id
      AND user_id = v_user_id;

    IF jsonb_array_length(p_exercises) > 0 THEN
        INSERT INTO public.workout_template_exercises (
            template_id,
            user_id,
            exercise_name,
            category,
            equipment_key,
            target_sets,
            target_reps_min,
            target_reps_max,
            rest_seconds,
            sort_order
        )
        SELECT
            v_template.id,
            v_user_id,
            NULLIF(btrim(COALESCE(elem->>'exercise_name', '')), ''),
            NULLIF(btrim(COALESCE(elem->>'category', '')), ''),
            NULLIF(btrim(COALESCE(elem->>'equipment_key', '')), ''),
            (elem->>'target_sets')::INTEGER,
            (elem->>'target_reps_min')::INTEGER,
            (elem->>'target_reps_max')::INTEGER,
            (elem->>'rest_seconds')::INTEGER,
            COALESCE((elem->>'sort_order')::INTEGER, (ordinality - 1)::INTEGER)
        FROM jsonb_array_elements(p_exercises) WITH ORDINALITY AS t(elem, ordinality);
    END IF;

    RETURN jsonb_build_object(
        'template', to_jsonb(v_template),
        'exercises', COALESCE(
            (
                SELECT jsonb_agg(to_jsonb(e) ORDER BY e.sort_order ASC, e.created_at ASC)
                FROM public.workout_template_exercises e
                WHERE e.template_id = v_template.id
                  AND e.user_id = v_user_id
            ),
            '[]'::jsonb
        )
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.save_workout_template(UUID, TEXT, TEXT, INTEGER, BOOLEAN, TEXT, TEXT[], JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_workout_template(UUID, TEXT, TEXT, INTEGER, BOOLEAN, TEXT, TEXT[], JSONB) TO authenticated;

-- -----------------------------------------------------------------------------
-- 3. Revoke INSERT, UPDATE, DELETE on public tables from anon & harden defaults
-- -----------------------------------------------------------------------------
REVOKE INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public FROM anon;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
    REVOKE INSERT, UPDATE, DELETE ON TABLES FROM anon;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supabase_admin')
       AND pg_has_role(current_user, 'supabase_admin', 'MEMBER') THEN
        EXECUTE 'ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public REVOKE INSERT, UPDATE, DELETE ON TABLES FROM anon';
    END IF;
END $$;
