import { PGlite } from "@electric-sql/pglite";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createStubbedDb } from "./audit-migrations.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(__dirname, "../supabase/migrations");
const seedFile = path.resolve(__dirname, "../supabase/seed.sql");

const USER_A_ID = "11111111-1111-4111-a111-111111111111";
const USER_B_ID = "22222222-2222-4222-a222-222222222222";

let testsRun = 0;
let testsPassed = 0;
let testsFailed = 0;

function assert(condition, message) {
  testsRun++;
  if (condition) {
    testsPassed++;
  } else {
    testsFailed++;
    console.error(`  FAIL: ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function setSession(db, userId, role = "authenticated") {
  if (role === "anon") {
    await db.exec(`
      RESET request.jwt.claim.sub;
      SET request.jwt.claim.role = 'anon';
      SET ROLE anon;
    `);
  } else if (role === "service_role") {
    await db.exec(`
      RESET request.jwt.claim.sub;
      SET request.jwt.claim.role = 'service_role';
      SET ROLE service_role;
    `);
  } else {
    await db.exec(`
      SET request.jwt.claim.sub = '${userId}';
      SET request.jwt.claim.role = 'authenticated';
      SET ROLE authenticated;
    `);
  }
}

async function resetRole(db) {
  await db.exec(`
    RESET ROLE;
    RESET request.jwt.claim.sub;
    RESET request.jwt.claim.role;
  `);
}

async function runRlsTests() {
  console.log("================================================================");
  console.log("       AthlonIQ Automated RLS & Schema Isolation Suite          ");
  console.log("================================================================\n");

  const db = await createStubbedDb();

  // 1. Apply all migrations in order
  const migrationFiles = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  console.log("1. Applying Migrations in Order:");
  for (const file of migrationFiles) {
    let sql = fs.readFileSync(path.join(migrationsDir, file), "utf-8");
    sql = sql.replace(/CREATE\s+EXTENSION\s+IF\s+NOT\s+EXISTS\s+"uuid-ossp";?/gi, "-- uuid-ossp stubbed");
    sql = sql.replace(/CREATE\s+EXTENSION\s+IF\s+NOT\s+EXISTS\s+"pgcrypto";?/gi, "-- pgcrypto stubbed");
    await db.exec(sql);
    console.log(`  ✓ Applied ${file}`);
  }

  // 2. Apply seed file
  if (fs.existsSync(seedFile)) {
    const seedSql = fs.readFileSync(seedFile, "utf-8");
    await db.exec(seedSql);
    console.log("  ✓ Applied seed.sql (Global reference exercises)");
  }

  // 3. Schema & RLS Policy Completeness Audit
  console.log("\n2. Auditing Public Tables for RLS & Policy Completeness:");
  const publicTablesRes = await db.query(`
    SELECT c.relname, c.relrowsecurity
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r'
    ORDER BY c.relname;
  `);

  const tables = publicTablesRes.rows;
  console.log(`  Found ${tables.length} tables in public schema.`);
  assert(tables.length >= 17, `Expected at least 17 public tables, found ${tables.length}`);

  for (const tbl of tables) {
    // Assert RLS is enabled
    assert(tbl.relrowsecurity === true, `Table '${tbl.relname}' must have RLS enabled`);

    // Fetch policies
    const polRes = await db.query(
      `SELECT cmd, roles, policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = $1`,
      [tbl.relname]
    );

    const commands = polRes.rows.map((r) => r.cmd);
    const hasSelect = commands.includes("SELECT");
    const hasInsert = commands.includes("INSERT");
    const hasUpdate = commands.includes("UPDATE");
    const hasDelete = commands.includes("DELETE");

    assert(hasSelect, `Table '${tbl.relname}' is missing SELECT policy`);
    assert(hasInsert, `Table '${tbl.relname}' is missing INSERT policy`);
    assert(hasUpdate, `Table '${tbl.relname}' is missing UPDATE policy`);
    assert(hasDelete, `Table '${tbl.relname}' is missing DELETE policy`);

    // Verify no policies grant access to anon
    for (const pol of polRes.rows) {
      const roles = Array.isArray(pol.roles) ? pol.roles : [pol.roles];
      const anonAllowed = roles.some((r) => r && (r.toLowerCase() === "anon" || r.toLowerCase() === "public"));
      assert(!anonAllowed, `Table '${tbl.relname}' policy '${pol.policyname}' must NOT grant access to anon or public`);
    }

    console.log(`  ✓ ${tbl.relname.padEnd(28)}: RLS ENABLED (4 policies: SELECT, INSERT, UPDATE, DELETE)`);
  }

  // 4. Create User A and User B in auth.users as superuser / admin
  console.log("\n3. Provisioning Isolated Athletes in auth.users:");
  await resetRole(db);

  await db.query(`
    INSERT INTO auth.users (id, email, raw_user_meta_data)
    VALUES
      ($1, 'athlete.a@athloniq.local', '{"full_name": "Athlete Alpha"}'::jsonb),
      ($2, 'athlete.b@athloniq.local', '{"full_name": "Athlete Bravo"}'::jsonb)
    ON CONFLICT (id) DO NOTHING;
  `, [USER_A_ID, USER_B_ID]);

  console.log(`  ✓ Created Athlete A (${USER_A_ID})`);
  console.log(`  ✓ Created Athlete B (${USER_B_ID})`);

  // Verify provisioning trigger seeded profiles, equipment, goals, preferences for both
  const profileCount = await db.query(`SELECT count(*) FROM public.profiles WHERE id IN ($1, $2)`, [USER_A_ID, USER_B_ID]);
  assert(parseInt(profileCount.rows[0].count, 10) === 2, "Both profiles must be automatically provisioned");

  // Step 2 Verification: Assert equipment max_load_kg and min_increment_kg are NULL except 70.0 free-weights limit
  const eqRes = await db.query(
    `SELECT item_key, item_name, max_load_kg, min_increment_kg, is_confirmed FROM public.user_equipment WHERE user_id = $1 ORDER BY item_key`,
    [USER_A_ID]
  );
  assert(eqRes.rows.length === 5, `Expected 5 seeded equipment items, found ${eqRes.rows.length}`);
  for (const eq of eqRes.rows) {
    assert(eq.is_confirmed === false, `Equipment '${eq.item_key}' must have is_confirmed = false`);
    assert(eq.min_increment_kg === null, `Equipment '${eq.item_key}' min_increment_kg must be NULL, got ${eq.min_increment_kg}`);
    if (eq.item_key === "free_weights_70kg") {
      assert(parseFloat(eq.max_load_kg) === 70.0, `free_weights_70kg max_load_kg must be 70.0, got ${eq.max_load_kg}`);
    } else {
      assert(eq.max_load_kg === null, `Equipment '${eq.item_key}' max_load_kg must be NULL, got ${eq.max_load_kg}`);
    }
  }
  console.log("  ✓ Seeded equipment verified: max_load_kg/min_increment_kg NULL except 70kg free-weights, all is_confirmed=false");

  // Step 1 Verification: Signup with NO full_name leaves profiles.full_name NULL (no 'Athlete' fallback)
  const USER_C_ID = "33333333-3333-4333-a333-333333333333";
  await db.query(`
    INSERT INTO auth.users (id, email, raw_user_meta_data)
    VALUES ($1, 'athlete.c@athloniq.local', '{}'::jsonb)
    ON CONFLICT (id) DO NOTHING;
  `, [USER_C_ID]);
  const cProfile = await db.query(
    `SELECT full_name, age, height_cm, weight_kg, dietary_pattern, training_days_per_week, training_environment, calorie_tracking_habit
     FROM public.profiles WHERE id = $1`,
    [USER_C_ID]
  );
  assert(cProfile.rows.length === 1, "Athlete C profile must be automatically provisioned");
  assert(cProfile.rows[0].full_name === null, "Athlete C full_name must be NULL when not provided (no 'Athlete' fallback)");
  assert(cProfile.rows[0].age === 20, "Athlete C age must be 20");
  assert(parseFloat(cProfile.rows[0].height_cm) === 173.0, "Athlete C height must be 173.0");
  assert(parseFloat(cProfile.rows[0].weight_kg) === 55.0, "Athlete C weight must be 55.0");
  assert(cProfile.rows[0].dietary_pattern === "nonvegetarian", "Athlete C dietary_pattern must be nonvegetarian");
  assert(cProfile.rows[0].training_days_per_week === 5, "Athlete C training_days_per_week must be 5");
  assert(cProfile.rows[0].training_environment === "home_gym", "Athlete C training_environment must be home_gym");
  assert(cProfile.rows[0].calorie_tracking_habit === "rough_estimates", "Athlete C calorie_tracking_habit must be rough_estimates");
  console.log("  ✓ Signup trigger verified: NULL full_name preserved without fallback, provenance-safe baselines intact");

  // Step 1 Verification: REVOKE EXECUTE ON FUNCTION handle_new_athlete_signup
  await setSession(db, USER_A_ID, "authenticated");
  let directCallBlocked = false;
  try {
    await db.query(`SELECT public.handle_new_athlete_signup()`);
  } catch (err) {
    directCallBlocked = true;
    assert(
      err.message.includes("permission denied") || err.message.includes("permission"),
      `Expected permission denied error, got: ${err.message}`
    );
  }
  assert(directCallBlocked, "Direct execution of handle_new_athlete_signup by authenticated role must be denied");
  console.log("  ✓ REVOKE verified: direct execution of handle_new_athlete_signup by authenticated role is blocked");
  await resetRole(db);

  // Populate Athlete B's data across all domain tables
  console.log("\n4. Populating Private Dataset for Athlete B:");
  await setSession(db, USER_B_ID, "authenticated");

  // Custom food
  const bFood = await db.query(`
    INSERT INTO public.custom_foods (user_id, name, serving_label, calories_kcal, protein_g, carbs_g, fat_g)
    VALUES ($1, 'B Homemade Protein Bar', '1 bar', 250, 25, 20, 8)
    RETURNING id;
  `, [USER_B_ID]);
  const bFoodId = bFood.rows[0].id;

  // Food entry
  const bEntry = await db.query(`
    INSERT INTO public.food_entries (user_id, meal_slot, food_name, serving_label, calories_kcal, protein_g, carbs_g, fat_g, provenance, is_confirmed)
    VALUES ($1, 'breakfast', 'B Morning Oats', '1 bowl', 350, 15, 60, 5, 'verified_reference', true)
    RETURNING id;
  `, [USER_B_ID]);
  const bEntryId = bEntry.rows[0].id;

  // Workout template & exercise
  const bTpl = await db.query(`
    INSERT INTO public.workout_templates (user_id, name, focus)
    VALUES ($1, 'B Hypertrophy Split', 'Upper Body')
    RETURNING id;
  `, [USER_B_ID]);
  const bTplId = bTpl.rows[0].id;

  const bTplEx = await db.query(`
    INSERT INTO public.workout_template_exercises (template_id, user_id, exercise_name, category, target_sets, target_reps_min, target_reps_max, rest_seconds)
    VALUES ($1, $2, 'Incline Dumbbell Press', 'compound', 3, 8, 12, 90)
    RETURNING id;
  `, [bTplId, USER_B_ID]);
  const bTplExId = bTplEx.rows[0].id;

  // Workout session & exercise set
  const bWk = await db.query(`
    INSERT INTO public.workout_sessions (user_id, title)
    VALUES ($1, 'B Heavy Push Day')
    RETURNING id;
  `, [USER_B_ID]);
  const bWkId = bWk.rows[0].id;

  const bSet = await db.query(`
    INSERT INTO public.exercise_sets (session_id, user_id, exercise_name, set_order, reps, load_kg, is_completed)
    VALUES ($1, $2, 'Incline Dumbbell Press', 1, 10, 32.5, true)
    RETURNING id;
  `, [bWkId, USER_B_ID]);
  const bSetId = bSet.rows[0].id;

  // Activity session
  const bAct = await db.query(`
    INSERT INTO public.activity_sessions (user_id, activity_type, duration_minutes, distance_km)
    VALUES ($1, 'running', 30, 5.2)
    RETURNING id;
  `, [USER_B_ID]);
  const bActId = bAct.rows[0].id;

  // Body metric
  const bMetric = await db.query(`
    INSERT INTO public.body_metrics (user_id, weight_kg)
    VALUES ($1, 74.5)
    RETURNING id;
  `, [USER_B_ID]);
  const bMetricId = bMetric.rows[0].id;

  // Recovery log
  const bRec = await db.query(`
    INSERT INTO public.recovery_logs (user_id, sleep_hours, sleep_quality, soreness, fatigue, readiness_score, readiness_status)
    VALUES ($1, 7.5, 4, 2, 2, 85, 'Prime')
    RETURNING id;
  `, [USER_B_ID]);
  const bRecId = bRec.rows[0].id;

  // Coach conversation & message
  const bConv = await db.query(`
    INSERT INTO public.coach_conversations (user_id, title)
    VALUES ($1, 'B Deload Strategy')
    RETURNING id;
  `, [USER_B_ID]);
  const bConvId = bConv.rows[0].id;

  const bMsg = await db.query(`
    INSERT INTO public.coach_messages (conversation_id, user_id, role, content)
    VALUES ($1, $2, 'user', 'Should I deload this week?')
    RETURNING id;
  `, [bConvId, USER_B_ID]);
  const bMsgId = bMsg.rows[0].id;

  // Weekly report
  const bRep = await db.query(`
    INSERT INTO public.weekly_reports (user_id, week_start_date, week_end_date, summary_payload)
    VALUES ($1, '2026-10-12', '2026-10-18', '{"adherence_score": 92}'::jsonb)
    RETURNING id;
  `, [USER_B_ID]);
  const bRepId = bRep.rows[0].id;

  // Progress photo
  const bPhoto = await db.query(`
    INSERT INTO public.progress_photos (user_id, image_url, category)
    VALUES ($1, 'https://storage.local/athlete-b/front-lat.jpg', 'progress')
    RETURNING id;
  `, [USER_B_ID]);
  const bPhotoId = bPhoto.rows[0].id;

  // Custom exercise
  const bEx = await db.query(`
    INSERT INTO public.exercises (name, category, primary_muscle, is_custom, user_id)
    VALUES ('B Special Neutral Grip Row', 'cable', 'Mid Back', TRUE, $1)
    RETURNING id;
  `, [USER_B_ID]);
  const bExId = bEx.rows[0].id;

  // Storage object in private bucket
  const bObj = await db.query(`
    INSERT INTO storage.objects (bucket_id, name, owner)
    VALUES ('progress-photos', $1 || '/front-double-bicep.jpg', $1::uuid)
    RETURNING id;
  `, [USER_B_ID]);
  const bObjId = bObj.rows[0].id;

  console.log("  ✓ Inserted records for Athlete B across all tables and private storage.");

  // 5. Test Athlete A Isolation against Athlete B
  console.log("\n5. Testing Athlete A Cross-Tenant Isolation (Anti-Tampering & Anti-Leakage):");
  await setSession(db, USER_A_ID, "authenticated");

  const tablesToVerify = [
    { table: "profiles", idCol: "id", bId: USER_B_ID, userCol: "id", updateSql: "full_name = 'Hacked by A'" },
    { table: "user_equipment", idCol: "user_id", bId: USER_B_ID, userCol: "user_id", updateSql: "notes = 'Hacked by A'" },
    { table: "user_goals", idCol: "user_id", bId: USER_B_ID, userCol: "user_id", updateSql: "water_target_ml = 9999" },
    { table: "user_preferences", idCol: "user_id", bId: USER_B_ID, userCol: "user_id", updateSql: "timezone = 'UTC'" },
    { table: "custom_foods", idCol: "id", bId: bFoodId, userCol: "user_id", updateSql: "name = 'Hacked by A'" },
    { table: "food_entries", idCol: "id", bId: bEntryId, userCol: "user_id", updateSql: "food_name = 'Hacked by A'" },
    { table: "workout_templates", idCol: "id", bId: bTplId, userCol: "user_id", updateSql: "name = 'Hacked by A'" },
    { table: "workout_template_exercises", idCol: "id", bId: bTplExId, userCol: "user_id", updateSql: "exercise_name = 'Hacked by A'" },
    { table: "workout_sessions", idCol: "id", bId: bWkId, userCol: "user_id", updateSql: "title = 'Hacked by A'" },
    { table: "exercise_sets", idCol: "id", bId: bSetId, userCol: "user_id", updateSql: "exercise_name = 'Hacked by A'" },
    { table: "activity_sessions", idCol: "id", bId: bActId, userCol: "user_id", updateSql: "route_or_notes = 'Hacked by A'" },
    { table: "body_metrics", idCol: "id", bId: bMetricId, userCol: "user_id", updateSql: "notes = 'Hacked by A'" },
    { table: "recovery_logs", idCol: "id", bId: bRecId, userCol: "user_id", updateSql: "notes = 'Hacked by A'" },
    { table: "coach_conversations", idCol: "id", bId: bConvId, userCol: "user_id", updateSql: "title = 'Hacked by A'" },
    { table: "coach_messages", idCol: "id", bId: bMsgId, userCol: "user_id", updateSql: "content = 'Hacked by A'" },
    { table: "weekly_reports", idCol: "id", bId: bRepId, userCol: "user_id", updateSql: "summary_payload = '{\"hacked\": true}'::jsonb" },
    { table: "progress_photos", idCol: "id", bId: bPhotoId, userCol: "user_id", updateSql: "notes = 'Hacked by A'" }
  ];

  for (const item of tablesToVerify) {
    // 5a. SELECT: User A selects User B's row -> Must return 0 rows
    const selRes = await db.query(`SELECT * FROM public.${item.table} WHERE ${item.idCol} = $1`, [item.bId]);
    assert(selRes.rows.length === 0, `User A was able to SELECT User B's row in '${item.table}'!`);

    // 5b. UPDATE: User A attempts to UPDATE User B's row -> Must update 0 rows
    const updRes = await db.query(
      `UPDATE public.${item.table} SET ${item.updateSql} WHERE ${item.idCol} = $1`,
      [item.bId]
    );
    const affected = updRes.affectedRows ?? updRes.rowCount ?? 0;
    assert(affected === 0, `User A was able to UPDATE User B's row in '${item.table}'!`);

    // 5c. DELETE: User A attempts to DELETE User B's row -> Must delete 0 rows
    const delRes = await db.query(`DELETE FROM public.${item.table} WHERE ${item.idCol} = $1`, [item.bId]);
    const deleted = delRes.affectedRows ?? delRes.rowCount ?? 0;
    assert(deleted === 0, `User A was able to DELETE User B's row in '${item.table}'!`);

    console.log(`  ✓ ${item.table.padEnd(28)}: SELECT blocked (0 rows), UPDATE blocked (0 affected), DELETE blocked (0 affected)`);
  }

  // 5d. INSERT: User A attempts to INSERT using User B's user_id -> Must throw RLS check violation
  console.log("\n6. Testing Spoofed Foreign Key Inserts (User A inserting with User B's user_id):");

  // Custom food spoof
  let threw = false;
  try {
    await db.query(`
      INSERT INTO public.custom_foods (user_id, name, serving_label, calories_kcal, protein_g, carbs_g, fat_g)
      VALUES ($1, 'Spoofed Food', '100g', 100, 10, 10, 2)
    `, [USER_B_ID]);
  } catch (err) {
    threw = true;
    assert(err.message.includes("row-level security"), `Expected RLS error, got: ${err.message}`);
  }
  assert(threw, "User A was able to INSERT custom_foods using User B's user_id!");
  console.log("  ✓ Spoofed INSERT on custom_foods BLOCKED by RLS WITH CHECK");

  // Workout template spoof
  threw = false;
  try {
    await db.query(`
      INSERT INTO public.workout_templates (user_id, name, focus)
      VALUES ($1, 'Spoofed Template', 'Legs')
    `, [USER_B_ID]);
  } catch (err) {
    threw = true;
    assert(err.message.includes("row-level security"), `Expected RLS error, got: ${err.message}`);
  }
  assert(threw, "User A was able to INSERT workout_templates using User B's user_id!");
  console.log("  ✓ Spoofed INSERT on workout_templates BLOCKED by RLS WITH CHECK");

  // Workout template exercises spoof
  threw = false;
  try {
    await db.query(`
      INSERT INTO public.workout_template_exercises (template_id, user_id, exercise_name, category, target_sets, target_reps_min, target_reps_max, rest_seconds)
      VALUES ($1, $2, 'Spoofed Exercise', 'compound', 3, 8, 12, 90)
    `, [bTplId, USER_B_ID]);
  } catch (err) {
    threw = true;
    assert(err.message.includes("row-level security"), `Expected RLS error, got: ${err.message}`);
  }
  assert(threw, "User A was able to INSERT workout_template_exercises using User B's user_id!");
  console.log("  ✓ Spoofed INSERT on workout_template_exercises BLOCKED by RLS WITH CHECK");

  // Exercise set spoof
  threw = false;
  try {
    await db.query(`
      INSERT INTO public.exercise_sets (session_id, user_id, exercise_name, set_order, reps, load_kg, is_completed)
      VALUES ($1, $2, 'Spoofed Set', 1, 10, 50, true)
    `, [bWkId, USER_B_ID]);
  } catch (err) {
    threw = true;
    assert(err.message.includes("row-level security"), `Expected RLS error, got: ${err.message}`);
  }
  assert(threw, "User A was able to INSERT exercise_sets using User B's user_id!");
  console.log("  ✓ Spoofed INSERT on exercise_sets BLOCKED by RLS WITH CHECK");

  // Coach message spoof
  threw = false;
  try {
    await db.query(`
      INSERT INTO public.coach_messages (conversation_id, user_id, role, content)
      VALUES ($1, $2, 'user', 'Spoofed Message')
    `, [bConvId, USER_B_ID]);
  } catch (err) {
    threw = true;
    assert(err.message.includes("row-level security"), `Expected RLS error, got: ${err.message}`);
  }
  assert(threw, "User A was able to INSERT coach_messages using User B's user_id!");
  console.log("  ✓ Spoofed INSERT on coach_messages BLOCKED by RLS WITH CHECK");

  // Recovery logs spoof
  threw = false;
  try {
    await db.query(`
      INSERT INTO public.recovery_logs (user_id, sleep_hours, sleep_quality, soreness, fatigue, readiness_score, readiness_status)
      VALUES ($1, 8.0, 5, 1, 1, 95, 'Prime')
    `, [USER_B_ID]);
  } catch (err) {
    threw = true;
    assert(err.message.includes("row-level security"), `Expected RLS error, got: ${err.message}`);
  }
  assert(threw, "User A was able to INSERT recovery_logs using User B's user_id!");
  console.log("  ✓ Spoofed INSERT on recovery_logs BLOCKED by RLS WITH CHECK");

  // 6. Test Exercise Library Visibility
  console.log("\n7. Testing Exercise Library Permissions:");
  // Global reference exercises must be visible to authenticated User A
  const globalEx = await db.query(`SELECT * FROM public.exercises WHERE name = 'Barbell Back Squat'`);
  assert(globalEx.rows.length === 1, "Authenticated users must be able to view global reference exercises");
  console.log("  ✓ Global reference exercise readable by authenticated Athlete A");

  // User B custom exercise must NOT be visible to User A
  const customBEx = await db.query(`SELECT * FROM public.exercises WHERE id = $1`, [bExId]);
  assert(customBEx.rows.length === 0, "Athlete A must NOT see Athlete B's custom exercises");
  console.log("  ✓ Custom exercise created by Athlete B is HIDDEN from Athlete A");

  // 7. Test Storage Object Isolation
  console.log("\n8. Testing Storage Object Isolation:");
  const storageRes = await db.query(`SELECT * FROM storage.objects WHERE id = $1`, [bObjId]);
  assert(storageRes.rows.length === 0, "Athlete A must NOT see Athlete B's private storage files");
  console.log("  ✓ Athlete B storage object is INVISIBLE to Athlete A");

  threw = false;
  try {
    await db.query(`
      INSERT INTO storage.objects (bucket_id, name, owner)
      VALUES ('progress-photos', $1 || '/hacked.jpg', $1::uuid)
    `, [USER_B_ID]);
  } catch (err) {
    threw = true;
    assert(err.message.includes("row-level security"), `Expected storage RLS error, got: ${err.message}`);
  }
  assert(threw, "Athlete A must NOT be able to insert file into Athlete B's folder");
  console.log("  ✓ Cross-tenant storage upload BLOCKED by folder-name RLS check");

  // 8. Test Role Anon Has Zero Access
  console.log("\n9. Testing Anonymous (Unauthenticated) Access Rejection:");
  await setSession(db, null, "anon");

  for (const item of tablesToVerify) {
    const anonSel = await db.query(`SELECT * FROM public.${item.table}`);
    assert(anonSel.rows.length === 0, `Role 'anon' must see 0 rows in '${item.table}'!`);
  }
  console.log("  ✓ Role 'anon' read query returned 0 rows across all 17 public tables");

  // Storage anon test
  const anonStorage = await db.query(`SELECT * FROM storage.objects`);
  assert(anonStorage.rows.length === 0, "Role 'anon' must see 0 storage objects");
  console.log("  ✓ Role 'anon' storage query returned 0 rows");

  // Anon write test
  threw = false;
  try {
    await db.query(`
      INSERT INTO public.profiles (id, email, age, height_cm, weight_kg)
      VALUES ('33333333-3333-4333-a333-333333333333', 'anon@hacker.io', 25, 175, 70)
    `);
  } catch (err) {
    threw = true;
    assert(err.message.includes("row-level security") || err.message.includes("permission denied"), "Anon write must be rejected");
  }
  assert(threw, "Role 'anon' must NOT be able to INSERT rows!");
  console.log("  ✓ Role 'anon' write attempts REJECTED by RLS");

  // 10. Test Explicit Provenance & is_confirmed Constraints on food_entries
  console.log("\n10. Testing Explicit Provenance & is_confirmed Enforcement (food_entries):");
  await setSession(db, USER_A_ID);

  // Attempt 1: Omitting provenance must fail NOT NULL constraint
  let provThrew = false;
  try {
    await db.query(`
      INSERT INTO public.food_entries (user_id, meal_slot, food_name, serving_label, calories_kcal, protein_g, carbs_g, fat_g, is_confirmed)
      VALUES ($1, 'breakfast', 'A Provenance Missing', '1 bowl', 300, 10, 50, 5, true)
    `, [USER_A_ID]);
  } catch (err) {
    provThrew = true;
    assert(
      err.message.includes('null value in column "provenance"') || err.message.includes("not-null constraint"),
      `Expected not-null constraint failure for provenance, got: ${err.message}`
    );
  }
  assert(provThrew, "Inserting food_entry without provenance MUST fail!");
  console.log("  ✓ INSERT food_entry without provenance BLOCKED by not-null constraint");

  // Attempt 2: Omitting is_confirmed must fail NOT NULL constraint
  let confThrew = false;
  try {
    await db.query(`
      INSERT INTO public.food_entries (user_id, meal_slot, food_name, serving_label, calories_kcal, protein_g, carbs_g, fat_g, provenance)
      VALUES ($1, 'breakfast', 'A is_confirmed Missing', '1 bowl', 300, 10, 50, 5, 'verified_reference')
    `, [USER_A_ID]);
  } catch (err) {
    confThrew = true;
    assert(
      err.message.includes('null value in column "is_confirmed"') || err.message.includes("not-null constraint"),
      `Expected not-null constraint failure for is_confirmed, got: ${err.message}`
    );
  }
  assert(confThrew, "Inserting food_entry without is_confirmed MUST fail!");
  console.log("  ✓ INSERT food_entry without is_confirmed BLOCKED by not-null constraint");

  // Attempt 3: Providing both explicit provenance and is_confirmed succeeds
  const validEntry = await db.query(`
    INSERT INTO public.food_entries (user_id, meal_slot, food_name, serving_label, calories_kcal, protein_g, carbs_g, fat_g, provenance, is_confirmed)
    VALUES ($1, 'breakfast', 'A Explicit Entry', '1 bowl', 300, 10, 50, 5, 'verified_reference', true)
    RETURNING id, provenance, is_confirmed;
  `, [USER_A_ID]);
  assert(validEntry.rows.length === 1, "Inserting food_entry with explicit provenance and is_confirmed must succeed");
  assert(validEntry.rows[0].provenance === "verified_reference", "Provenance must match inserted value");
  assert(validEntry.rows[0].is_confirmed === true, "is_confirmed must match inserted value");
  console.log("  ✓ INSERT food_entry with explicit provenance & is_confirmed SUCCEEDS");

  // 11. Test Explicit is_completed Enforcement (exercise_sets)
  console.log("\n11. Testing Explicit is_completed Enforcement (exercise_sets):");
  await setSession(db, USER_A_ID);

  const aWk = await db.query(`
    INSERT INTO public.workout_sessions (user_id, title)
    VALUES ($1, 'A Session for Set Tests')
    RETURNING id;
  `, [USER_A_ID]);
  const aWkId = aWk.rows[0].id;

  // Attempt 1: Omitting is_completed must fail NOT NULL constraint
  let setThrew = false;
  try {
    await db.query(`
      INSERT INTO public.exercise_sets (session_id, user_id, exercise_name, set_order, reps, load_kg)
      VALUES ($1, $2, 'A Uncompleted Set', 1, 10, 50)
    `, [aWkId, USER_A_ID]);
  } catch (err) {
    setThrew = true;
    assert(
      err.message.includes('null value in column "is_completed"') || err.message.includes("not-null constraint"),
      `Expected not-null constraint failure for is_completed, got: ${err.message}`
    );
  }
  assert(setThrew, "Inserting exercise_set without is_completed MUST fail!");
  console.log("  ✓ INSERT exercise_set without is_completed BLOCKED by not-null constraint");

  // Attempt 2: Providing explicit is_completed succeeds
  const validSet = await db.query(`
    INSERT INTO public.exercise_sets (session_id, user_id, exercise_name, set_order, reps, load_kg, is_completed)
    VALUES ($1, $2, 'A Explicit Completed Set', 1, 10, 50, true)
    RETURNING id, is_completed;
  `, [aWkId, USER_A_ID]);
  assert(validSet.rows.length === 1, "Inserting exercise_set with explicit is_completed must succeed");
  assert(validSet.rows[0].is_completed === true, "is_completed must match inserted value");
  console.log("  ✓ INSERT exercise_set with explicit is_completed SUCCEEDS");

  // 12. Migration 6 & 7 Idempotence + Mon-Sun CHECK Verification
  console.log("\n12. Testing Migration 6/7 Idempotence & scheduled_weekdays Mon-Sun CHECK:");
  await resetRole(db);
  for (const idempFile of [
    "20261126000006_workout_templates_schedule.sql",
    "20261130000007_atomic_templates_and_hardening.sql",
  ]) {
    const idempSql = fs
      .readFileSync(path.join(migrationsDir, idempFile), "utf-8")
      .replace(/CREATE\s+EXTENSION\s+IF\s+NOT\s+EXISTS\s+"uuid-ossp";?/gi, "-- uuid-ossp stubbed")
      .replace(/CREATE\s+EXTENSION\s+IF\s+NOT\s+EXISTS\s+"pgcrypto";?/gi, "-- pgcrypto stubbed");
    await db.exec(idempSql);
  }
  console.log("  ✓ Re-applying migrations 6 & 7 succeeded idempotently");

  await setSession(db, USER_A_ID);
  const validSchedRes = await db.query(
    `INSERT INTO public.workout_templates (user_id, name, focus, scheduled_weekdays)
     VALUES ($1, 'A Split Check', 'Upper', ARRAY['Mon', 'Thu']::TEXT[])
     RETURNING id, scheduled_weekdays;`,
    [USER_A_ID]
  );
  assert(
    validSchedRes.rows[0].scheduled_weekdays.length === 2,
    "Valid Mon-Sun scheduled_weekdays must insert"
  );

  for (const badExpr of ["ARRAY['Funday']::TEXT[]", "ARRAY['Mon', NULL]::TEXT[]"]) {
    let checkThrew = false;
    try {
      await db.query(
        `INSERT INTO public.workout_templates (user_id, name, focus, scheduled_weekdays)
         VALUES ($1, 'A Invalid Sched', 'Push', ${badExpr})`,
        [USER_A_ID]
      );
    } catch (err) {
      checkThrew = true;
      assert(
        err.message.includes("workout_templates_scheduled_weekdays_check") ||
          err.message.includes("check constraint"),
        `Expected Mon-Sun CHECK violation for ${badExpr}, got: ${err.message}`
      );
    }
    assert(checkThrew, `Invalid scheduled_weekdays (${badExpr}) MUST fail CHECK constraint`);
  }
  console.log("  ✓ workout_templates Mon-Sun CHECK rejects invalid day names and NULL elements");

  // 13. Dropped Defaults Verification on workout_template_exercises
  console.log("\n13. Testing Dropped Column Defaults on workout_template_exercises:");
  const wteColsRes = await db.query(`
    SELECT column_name, column_default
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'workout_template_exercises'
      AND column_name IN ('category', 'target_sets', 'target_reps_min', 'target_reps_max', 'rest_seconds')
    ORDER BY column_name;
  `);
  assert(wteColsRes.rows.length === 5, "Expected 5 inspected columns on workout_template_exercises");
  for (const col of wteColsRes.rows) {
    assert(
      col.column_default === null,
      `Column workout_template_exercises.${col.column_name} must have column_default NULL, got ${col.column_default}`
    );
  }
  console.log("  ✓ Verified column_default IS NULL for category, target_sets, target_reps_min, target_reps_max, rest_seconds");

  const aTplId = validSchedRes.rows[0].id;
  const omittedCases = [
    {
      label: "category",
      sql: `INSERT INTO public.workout_template_exercises (template_id, user_id, exercise_name, target_sets, target_reps_min, target_reps_max, rest_seconds)
            VALUES ($1, $2, 'Row', 3, 8, 12, 90)`,
    },
    {
      label: "target_sets",
      sql: `INSERT INTO public.workout_template_exercises (template_id, user_id, exercise_name, category, target_reps_min, target_reps_max, rest_seconds)
            VALUES ($1, $2, 'Row', 'compound', 8, 12, 90)`,
    },
    {
      label: "target_reps_min",
      sql: `INSERT INTO public.workout_template_exercises (template_id, user_id, exercise_name, category, target_sets, target_reps_max, rest_seconds)
            VALUES ($1, $2, 'Row', 'compound', 3, 12, 90)`,
    },
    {
      label: "target_reps_max",
      sql: `INSERT INTO public.workout_template_exercises (template_id, user_id, exercise_name, category, target_sets, target_reps_min, rest_seconds)
            VALUES ($1, $2, 'Row', 'compound', 3, 8, 90)`,
    },
    {
      label: "rest_seconds",
      sql: `INSERT INTO public.workout_template_exercises (template_id, user_id, exercise_name, category, target_sets, target_reps_min, target_reps_max)
            VALUES ($1, $2, 'Row', 'compound', 3, 8, 12)`,
    },
  ];
  for (const c of omittedCases) {
    let colThrew = false;
    try {
      await db.query(c.sql, [aTplId, USER_A_ID]);
    } catch (err) {
      colThrew = true;
      assert(
        err.message.includes(`null value in column "${c.label}"`) ||
          err.message.includes("not-null constraint"),
        `Expected NOT NULL violation omitting ${c.label}, got: ${err.message}`
      );
    }
    assert(colThrew, `Inserting workout_template_exercises without ${c.label} MUST fail!`);
  }
  console.log("  ✓ Omitting any of the 5 workout_template_exercises columns is BLOCKED by NOT NULL");

  // 14. SECURITY INVOKER save_workout_template(...) Atomic RPC Tests
  console.log("\n14. Testing save_workout_template(...) SECURITY INVOKER Atomic RPC:");
  const procRes = await db.query(`
    SELECT prosecdef
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'save_workout_template';
  `);
  assert(procRes.rows.length === 1, "save_workout_template function must exist");
  assert(procRes.rows[0].prosecdef === false, "save_workout_template MUST be SECURITY INVOKER (prosecdef = false)");
  console.log("  ✓ Verified save_workout_template is SECURITY INVOKER");

  // 14a. Create new template + 2 exercises atomically as Athlete A (user_id from auth.uid())
  const rpcCreate = await db.query(
    `SELECT public.save_workout_template(
       NULL,
       'RPC Push A',
       'Chest & Shoulders',
       50,
       true,
       'rpc-push-a',
       ARRAY['Mon', 'Fri']::TEXT[],
       $1::jsonb
     ) AS payload`,
    [
      JSON.stringify([
        {
          exercise_name: "Barbell Bench Press",
          category: "compound",
          equipment_key: "bench",
          target_sets: 4,
          target_reps_min: 6,
          target_reps_max: 8,
          rest_seconds: 120,
          sort_order: 1,
        },
        {
          exercise_name: "Overhead Press",
          category: "compound",
          equipment_key: "squat_rack",
          target_sets: 3,
          target_reps_min: 8,
          target_reps_max: 10,
          rest_seconds: 90,
          sort_order: 2,
        },
      ]),
    ]
  );
  const rpcPayload1 = rpcCreate.rows[0].payload;
  assert(rpcPayload1.template.user_id === USER_A_ID, "RPC must assign user_id from auth.uid()");
  assert(rpcPayload1.exercises.length === 2, "RPC must insert 2 exercises atomically");
  const createdRpcTplId = rpcPayload1.template.id;

  // 14b. Upsert by starter_key and replace exercises atomically
  const rpcUpdateStarter = await db.query(
    `SELECT public.save_workout_template(
       NULL,
       'RPC Push A Updated',
       'Push',
       55,
       true,
       'rpc-push-a',
       ARRAY['Tue']::TEXT[],
       $1::jsonb
     ) AS payload`,
    [
      JSON.stringify([
        {
          exercise_name: "Incline Press",
          category: "compound",
          equipment_key: "bench",
          target_sets: 3,
          target_reps_min: 8,
          target_reps_max: 12,
          rest_seconds: 90,
          sort_order: 1,
        },
      ]),
    ]
  );
  const rpcPayload2 = rpcUpdateStarter.rows[0].payload;
  assert(rpcPayload2.template.id === createdRpcTplId, "Starter-key conflict must update same template row");
  assert(rpcPayload2.template.name === "RPC Push A Updated", "Template name must update");
  assert(rpcPayload2.exercises.length === 1, "Previous exercises must be replaced by 1 new exercise");
  assert(rpcPayload2.exercises[0].exercise_name === "Incline Press", "Updated exercise must match");

  // 14c. Single-transaction rollback: fail in exercise insert leaves template name & previous exercises intact
  let txRolledBack = false;
  try {
    await db.query(
      `SELECT public.save_workout_template(
         $1::uuid,
         'Should Rollback Name',
         'Push',
         60,
         true,
         'rpc-push-a',
         ARRAY['Wed']::TEXT[],
         $2::jsonb
       )`,
      [
        createdRpcTplId,
        JSON.stringify([
          {
            exercise_name: "Broken Exercise",
            category: "compound",
            target_sets: 3,
            target_reps_min: 8,
            target_reps_max: 12,
            rest_seconds: -10,
            sort_order: 1,
          },
        ]),
      ]
    );
  } catch (err) {
    txRolledBack = true;
    assert(
      err.message.includes("rest_seconds") || err.message.includes("check constraint"),
      `Expected exercise constraint failure, got: ${err.message}`
    );
  }
  assert(txRolledBack, "Invalid exercise in save_workout_template MUST fail the RPC call");

  const afterRollbackTpl = await db.query(
    `SELECT name, scheduled_weekdays FROM public.workout_templates WHERE id = $1`,
    [createdRpcTplId]
  );
  const afterRollbackEx = await db.query(
    `SELECT exercise_name FROM public.workout_template_exercises WHERE template_id = $1`,
    [createdRpcTplId]
  );
  assert(
    afterRollbackTpl.rows[0].name === "RPC Push A Updated",
    "Failed RPC must roll back template name update atomically"
  );
  assert(
    afterRollbackEx.rows.length === 1 && afterRollbackEx.rows[0].exercise_name === "Incline Press",
    "Failed RPC must roll back exercise deletion atomically"
  );
  console.log("  ✓ Verified save_workout_template single-transaction rollback preserves prior template & exercises");

  // 14d. Cross-tenant block via SECURITY INVOKER RPC
  let rpcSpoofThrew = false;
  try {
    await db.query(
      `SELECT public.save_workout_template(
         $1::uuid,
         'Hijacked B',
         'Hack',
         30,
         false,
         NULL,
         ARRAY['Sun']::TEXT[],
         '[]'::jsonb
       )`,
      [bTplId]
    );
  } catch (err) {
    rpcSpoofThrew = true;
    assert(
      err.message.includes("row-level security") || err.message.includes("permission"),
      `Expected RLS error when Athlete A targets Athlete B template ID, got: ${err.message}`
    );
  }
  assert(rpcSpoofThrew, "save_workout_template MUST block Athlete A updating Athlete B's template ID");
  console.log("  ✓ Verified cross-tenant save_workout_template call BLOCKED by SECURITY INVOKER RLS");

  // 15. Anon DML Revocation & ALTER DEFAULT PRIVILEGES Hardening
  console.log("\n15. Testing Anon INSERT/UPDATE/DELETE Revocation & Default Privileges:");
  for (const tbl of tables) {
    const privRes = await db.query(
      `SELECT
         has_table_privilege('anon', 'public.' || $1, 'INSERT') AS can_insert,
         has_table_privilege('anon', 'public.' || $1, 'UPDATE') AS can_update,
         has_table_privilege('anon', 'public.' || $1, 'DELETE') AS can_delete`,
      [tbl.relname]
    );
    const p = privRes.rows[0];
    assert(p.can_insert === false, `anon MUST NOT have INSERT privilege on public.${tbl.relname}`);
    assert(p.can_update === false, `anon MUST NOT have UPDATE privilege on public.${tbl.relname}`);
    assert(p.can_delete === false, `anon MUST NOT have DELETE privilege on public.${tbl.relname}`);
  }
  console.log(`  ✓ Verified anon has 0 INSERT/UPDATE/DELETE privileges across all ${tables.length} public tables`);

  await setSession(db, null, "anon");
  // Verify anon cannot execute save_workout_template
  let anonRpcThrew = false;
  try {
    await db.query(`SELECT public.save_workout_template(NULL, 'Anon', 'Hack', 10, false, NULL, '{}'::text[], '[]'::jsonb)`);
  } catch (err) {
    anonRpcThrew = true;
    assert(err.message.includes("permission denied"), `Expected anon RPC permission denied, got: ${err.message}`);
  }
  assert(anonRpcThrew, "anon MUST NOT execute save_workout_template");

  // Verify anon UPDATE and DELETE are also denied by privilege revocation
  for (const dmlSql of [
    `UPDATE public.workout_templates SET name = 'Anon Tamper'`,
    `DELETE FROM public.workout_templates`,
    `INSERT INTO public.workout_templates (user_id, name, focus) VALUES ('33333333-3333-4333-a333-333333333333', 'Anon', 'Hack')`,
    `UPDATE public.food_entries SET food_name = 'Anon'`,
    `DELETE FROM public.food_entries`,
  ]) {
    let anonDmlThrew = false;
    try {
      await db.query(dmlSql);
    } catch (err) {
      anonDmlThrew = true;
      assert(err.message.includes("permission denied"), `Expected permission denied for anon DML (${dmlSql}), got: ${err.message}`);
    }
    assert(anonDmlThrew, `anon DML (${dmlSql}) MUST throw permission denied`);
  }
  console.log("  ✓ Verified anon INSERT/UPDATE/DELETE & RPC execution all fail with permission denied");

  // Verify ALTER DEFAULT PRIVILEGES prevents anon DML on newly created tables
  await resetRole(db);
  await db.exec(`CREATE TABLE public._rls_default_priv_probe (id INT PRIMARY KEY);`);
  const probePrivRes = await db.query(`
    SELECT
      has_table_privilege('anon', 'public._rls_default_priv_probe', 'INSERT') AS can_insert,
      has_table_privilege('anon', 'public._rls_default_priv_probe', 'UPDATE') AS can_update,
      has_table_privilege('anon', 'public._rls_default_priv_probe', 'DELETE') AS can_delete
  `);
  await db.exec(`DROP TABLE public._rls_default_priv_probe;`);
  assert(probePrivRes.rows[0].can_insert === false, "Default privileges MUST NOT grant INSERT on new tables to anon");
  assert(probePrivRes.rows[0].can_update === false, "Default privileges MUST NOT grant UPDATE on new tables to anon");
  assert(probePrivRes.rows[0].can_delete === false, "Default privileges MUST NOT grant DELETE on new tables to anon");
  console.log("  ✓ Verified ALTER DEFAULT PRIVILEGES keeps new public tables locked from anon INSERT/UPDATE/DELETE");

  await db.close();

  console.log("\n================================================================");
  console.log(`  ALL ${testsRun} RLS & ISOLATION CHECKS PASSED PERFECTLY! (0 failures)`);
  console.log("================================================================\n");
}

runRlsTests().catch((err) => {
  console.error("\n❌ RLS Suite Failed:", err);
  process.exit(1);
});
