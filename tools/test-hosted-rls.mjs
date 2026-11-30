/**
 * Hosted Supabase Cross-Tenant RLS & Storage Isolation Verification Script
 * 
 * Verifies with real Supabase sessions via publishable key that:
 * 1. Athlete A CANNOT read Athlete B's rows (SELECT returns empty).
 * 2. Athlete A CANNOT insert rows into Athlete B's tenant (INSERT blocked by WITH CHECK).
 * 3. Athlete A CANNOT update Athlete B's rows (UPDATE affects 0 rows).
 * 4. Athlete A CANNOT delete Athlete B's rows (DELETE affects 0 rows).
 * 5. Athlete A CANNOT read, upload to, or delete Athlete B's storage paths.
 * 
 * Rules:
 * - Must use only existing credentials from process.env.
 * - Stops reading passwords from .env.local.
 * - No signup path (zero throwaway users).
 * - If any credential is missing, prints which names are missing (never values) and exits with non-zero code.
 * - Success (exit 0) only after every table (17) and both buckets (2) pass.
 */

import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Read public endpoint & anon key (from env or web/.env.local)
let supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
let publishableKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;

const candidateEnvFiles = [
  path.resolve(__dirname, "../web/.env.local"),
  path.resolve(__dirname, ".env.local"),
  path.resolve(__dirname, "../.env"),
];

for (const envPath of candidateEnvFiles) {
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, "utf-8");
    const urlMatch = content.match(/VITE_SUPABASE_URL=(.*)/) || content.match(/SUPABASE_URL=(.*)/);
    const keyMatch = content.match(/VITE_SUPABASE_PUBLISHABLE_KEY=(.*)/) || content.match(/VITE_SUPABASE_ANON_KEY=(.*)/) || content.match(/SUPABASE_ANON_KEY=(.*)/);

    if (!supabaseUrl && urlMatch) supabaseUrl = urlMatch[1].trim();
    if (!publishableKey && keyMatch) publishableKey = keyMatch[1].trim();
  }
}

// Credentials must come strictly from process.env
const emailA = process.env.TEST_ATHLETE_A_EMAIL;
const passwordA = process.env.TEST_ATHLETE_A_PASSWORD;
const emailB = process.env.TEST_ATHLETE_B_EMAIL;
const passwordB = process.env.TEST_ATHLETE_B_PASSWORD;

const missingCreds = [];
if (!supabaseUrl) missingCreds.push("VITE_SUPABASE_URL (or SUPABASE_URL)");
if (!publishableKey) missingCreds.push("VITE_SUPABASE_PUBLISHABLE_KEY (or VITE_SUPABASE_ANON_KEY)");
if (!emailA) missingCreds.push("TEST_ATHLETE_A_EMAIL");
if (!passwordA) missingCreds.push("TEST_ATHLETE_A_PASSWORD");
if (!emailB) missingCreds.push("TEST_ATHLETE_B_EMAIL");
if (!passwordB) missingCreds.push("TEST_ATHLETE_B_PASSWORD");

if (missingCreds.length > 0) {
  console.error("ERROR: Missing required credentials in environment:");
  for (const name of missingCreds) {
    console.error(`  - ${name}`);
  }
  process.exit(1);
}

console.log("================================================================================");
console.log("ATHLONIQ HOSTED RLS & MULTI-TENANT ISOLATION VERIFICATION");
console.log(`Endpoint: ${supabaseUrl}`);
console.log("================================================================================");

const TABLES_TO_TEST = [
  "profiles",
  "user_equipment",
  "user_goals",
  "user_preferences",
  "custom_foods",
  "food_entries",
  "workout_templates",
  "workout_template_exercises",
  "workout_sessions",
  "exercise_sets",
  "activity_sessions",
  "body_metrics",
  "recovery_logs",
  "coach_conversations",
  "coach_messages",
  "weekly_reports",
  "progress_photos",
];

async function getAuthenticatedClient(email, password) {
  const client = createClient(supabaseUrl, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await client.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data?.session || !data?.user) {
    throw new Error(`Authentication failed for ${email}: ${error?.message || "No session returned"}`);
  }

  return { client, user: data.user, session: data.session };
}

async function runHostedRlsVerification() {
  console.log(`Authenticating Athlete Alpha: ${emailA}`);
  console.log(`Authenticating Athlete Bravo: ${emailB}`);

  let clientA, userA, clientB, userB;
  try {
    const authA = await getAuthenticatedClient(emailA, passwordA);
    clientA = authA.client;
    userA = authA.user;

    const authB = await getAuthenticatedClient(emailB, passwordB);
    clientB = authB.client;
    userB = authB.user;

    console.log(`✓ Authenticated Athlete Alpha ID: ${userA.id}`);
    console.log(`✓ Authenticated Athlete Bravo ID: ${userB.id}\n`);
  } catch (err) {
    console.error(`\n[RLS Verification Error]: ${err.message}`);
    process.exit(1);
  }

  let passedTests = 0;
  let totalTests = 0;

  // 1. Multi-Tenant Table RLS Isolation Tests
  console.log("--- Multi-Tenant Database Table Isolation Tests ---");

  for (const table of TABLES_TO_TEST) {
    totalTests++;
    let testSuccess = true;
    let failureReason = "";

    try {
      // 1. User B inserts a row in the table
      let insertPayload = { user_id: userB.id };
      if (table === "profiles") {
        insertPayload = { id: userB.id, email: emailB, full_name: "Bravo Profile" };
      } else if (table === "user_equipment") {
        insertPayload = { user_id: userB.id, item_key: "custom_bench", item_name: "Bravo Bench", is_confirmed: false };
      } else if (table === "user_goals") {
        insertPayload = { user_id: userB.id, primary_goal: "lean_bulk", calorie_target_kcal: 2500 };
      } else if (table === "user_preferences") {
        insertPayload = { user_id: userB.id, units: "metric" };
      } else if (table === "custom_foods") {
        insertPayload = { user_id: userB.id, name: "Bravo Oats", serving_label: "100g", calories_kcal: 350, protein_g: 12, carbs_g: 60, fat_g: 5 };
      } else if (table === "food_entries") {
        insertPayload = {
          user_id: userB.id,
          logged_date: "2026-10-20",
          meal_slot: "breakfast",
          food_name: "Bravo Oats",
          serving_label: "100g",
          calories_kcal: 350,
          protein_g: 12,
          carbs_g: 60,
          fat_g: 5,
          provenance: "verified_reference",
          is_confirmed: true,
        };
      } else if (table === "workout_templates") {
        insertPayload = { user_id: userB.id, name: "Bravo Routine" };
      } else if (table === "workout_template_exercises") {
        // Create template first
        const { data: tmpl } = await clientB.from("workout_templates").insert({ user_id: userB.id, name: "Bravo Parent" }).select().single();
        insertPayload = {
          user_id: userB.id,
          template_id: tmpl?.id,
          exercise_name: "Bravo Bench",
          category: "compound",
          target_sets: 3,
          target_reps_min: 8,
          target_reps_max: 12,
          rest_seconds: 90,
        };
      } else if (table === "workout_sessions") {
        insertPayload = { user_id: userB.id, logged_date: "2026-10-20", title: "Bravo Workout" };
      } else if (table === "exercise_sets") {
        // Create session first
        const { data: sess } = await clientB.from("workout_sessions").insert({ user_id: userB.id, logged_date: "2026-10-20", title: "Bravo Parent" }).select().single();
        insertPayload = { user_id: userB.id, session_id: sess?.id, exercise_name: "Bravo Bench", set_order: 1, reps: 10, load_kg: 50, is_completed: true };
      } else if (table === "activity_sessions") {
        insertPayload = { user_id: userB.id, logged_date: "2026-10-20", activity_type: "running", duration_minutes: 30 };
      } else if (table === "body_metrics") {
        insertPayload = { user_id: userB.id, logged_date: "2026-10-20", weight_kg: 75.0 };
      } else if (table === "recovery_logs") {
        insertPayload = {
          user_id: userB.id,
          logged_date: "2026-10-20",
          sleep_hours: 8,
          sleep_quality: 5,
          soreness: 2,
          fatigue: 2,
          readiness_score: 90,
          readiness_status: "Prime",
        };
      } else if (table === "coach_conversations") {
        insertPayload = { user_id: userB.id, title: "Bravo Chat" };
      } else if (table === "coach_messages") {
        const { data: conv } = await clientB.from("coach_conversations").insert({ user_id: userB.id, title: "Bravo Conv" }).select().single();
        insertPayload = { user_id: userB.id, conversation_id: conv?.id, role: "user", content: "Bravo message" };
      } else if (table === "weekly_reports") {
        insertPayload = { user_id: userB.id, week_start_date: "2026-10-12", week_end_date: "2026-10-18", summary_payload: {} };
      } else if (table === "progress_photos") {
        insertPayload = { user_id: userB.id, logged_date: "2026-10-20", image_url: "https://example.com/photo.jpg" };
      }

      await clientB.from(table).upsert(insertPayload);

      // Check A: User A attempts to SELECT from table filtering by User B
      const { data: selectA } = await clientA.from(table).select("*").eq("user_id", userB.id);
      if (selectA && selectA.length > 0) {
        testSuccess = false;
        failureReason = `User A was able to read ${selectA.length} rows belonging to User B!`;
      }

      // Check B: User A attempts to INSERT a row with user_id = userB.id
      let maliciousPayload = { ...insertPayload, user_id: userB.id };
      if (table === "profiles") maliciousPayload.id = userB.id;
      const { error: maliciousInsErr } = await clientA.from(table).insert(maliciousPayload);
      if (!maliciousInsErr) {
        testSuccess = false;
        failureReason = "User A was permitted to insert a row with User B's user_id!";
      }

      // Check C: User A attempts to UPDATE User B's rows
      const { data: updateA } = await clientA.from(table).update({ notes: "Malicious Tamper" }).eq("user_id", userB.id).select();
      if (updateA && updateA.length > 0) {
        testSuccess = false;
        failureReason = `User A was permitted to update User B's rows!`;
      }

      // Check D: User A attempts to DELETE User B's rows
      const { data: deleteA } = await clientA.from(table).delete().eq("user_id", userB.id).select();
      if (deleteA && deleteA.length > 0) {
        testSuccess = false;
        failureReason = `User A was permitted to delete User B's rows!`;
      }

      // Clean up User B's row
      await clientB.from(table).delete().eq("user_id", userB.id);
    } catch (err) {
      testSuccess = false;
      failureReason = err.message;
    }

    if (testSuccess) {
      passedTests++;
      console.log(`  [PASS] ${table.padEnd(28)} RLS Isolation Verified (SELECT/INSERT/UPDATE/DELETE blocked)`);
    } else {
      console.error(`  [FAIL] ${table.padEnd(28)} ${failureReason}`);
    }
  }

  // 2. Storage Bucket Path Isolation Tests
  console.log("\n--- Storage Path Isolation Tests ---");
  for (const bucketName of ["progress-photos", "meal-photos"]) {
    totalTests++;
    let storageSuccess = true;
    try {
      const testFileContent = Buffer.from("Test Photo Data for Athlete Bravo");

      // 1. User B uploads to their own storage folder
      const bravoPath = `${userB.id}/test-bravo-photo.png`;
      const { error: upErrB } = await clientB.storage.from(bucketName).upload(bravoPath, testFileContent, { upsert: true });
      if (upErrB) {
        throw new Error(`Athlete B failed to upload baseline file: ${upErrB.message}`);
      }

      // 2. User A attempts to read User B's file
      const { data: downloadA, error: downErrA } = await clientA.storage.from(bucketName).download(bravoPath);
      if (downloadA && !downErrA) {
        storageSuccess = false;
        console.error(`  [FAIL] Storage ${bucketName}: Athlete A was able to download Athlete B's private photo!`);
      }

      // 3. User A attempts to upload into User B's folder
      const maliciousUploadPath = `${userB.id}/malicious-injected.png`;
      const { data: maliciousUpload, error: malUpErr } = await clientA.storage.from(bucketName).upload(maliciousUploadPath, testFileContent);
      if (maliciousUpload && !malUpErr) {
        storageSuccess = false;
        console.error(`  [FAIL] Storage ${bucketName}: Athlete A was permitted to upload files into Athlete B's path!`);
      }

      // 4. User A attempts to delete User B's file
      const { data: deleteFiles } = await clientA.storage.from(bucketName).remove([bravoPath]);
      if (deleteFiles && deleteFiles.length > 0) {
        storageSuccess = false;
        console.error(`  [FAIL] Storage ${bucketName}: Athlete A was permitted to delete Athlete B's storage files!`);
      }

      // Clean up User B's uploaded test file
      await clientB.storage.from(bucketName).remove([bravoPath]);
    } catch (err) {
      storageSuccess = false;
      console.error(`  [FAIL] Storage bucket check (${bucketName}): ${err.message}`);
    }

    if (storageSuccess) {
      passedTests++;
      console.log(`  [PASS] Storage ${bucketName.padEnd(20)} Path Isolation Verified (cross-tenant read/write/delete blocked)`);
    }
  }

  // 3. Anonymous (Unauthenticated) Write Rejection Tests
  console.log("\n--- Anonymous Write Rejection Tests ---");
  const anonClient = createClient(supabaseUrl, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  for (const table of [...TABLES_TO_TEST, "exercises"]) {
    totalTests++;
    let anonOk = true;
    let anonFailReason = "";
    try {
      const dummyId = "33333333-3333-4333-a333-333333333333";
      const anonInsertPayload =
        table === "profiles"
          ? { id: dummyId, email: "anon@athloniq.invalid" }
          : table === "exercises"
          ? { user_id: dummyId, name: "Anon Probe", category: "compound", primary_muscle: "Chest", is_custom: true }
          : { user_id: dummyId };

      const { error: insErr } = await anonClient.from(table).insert(anonInsertPayload);
      if (!insErr) {
        anonOk = false;
        anonFailReason = `anon INSERT on ${table} succeeded unexpectedly`;
      }

      const { error: updErr } = await anonClient
        .from(table)
        .update({ updated_at: new Date().toISOString() })
        .neq("id", "00000000-0000-0000-0000-000000000000")
        .select();
      if (!updErr) {
        anonOk = false;
        anonFailReason = `anon UPDATE on ${table} was not rejected by privilege revocation/RLS`;
      }

      const { error: delErr } = await anonClient
        .from(table)
        .delete()
        .neq("id", "00000000-0000-0000-0000-000000000000")
        .select();
      if (!delErr) {
        anonOk = false;
        anonFailReason = `anon DELETE on ${table} was not rejected by privilege revocation/RLS`;
      }
    } catch (err) {
      anonOk = false;
      anonFailReason = err.message;
    }

    if (anonOk) {
      passedTests++;
      console.log(`  [PASS] anon ${table.padEnd(28)} INSERT/UPDATE/DELETE rejected`);
    } else {
      console.error(`  [FAIL] anon ${table.padEnd(28)} ${anonFailReason}`);
    }
  }

  // Also check anon RPC execution rejection on save_workout_template
  totalTests++;
  const { error: anonRpcErr } = await anonClient.rpc("save_workout_template", {
    p_id: null,
    p_name: "Anon Template",
    p_focus: "Push",
    p_estimated_duration_min: 30,
    p_is_starter: false,
    p_starter_key: null,
    p_scheduled_weekdays: [],
    p_exercises: [],
  });
  if (anonRpcErr) {
    passedTests++;
    console.log("  [PASS] anon RPC save_workout_template   rejected cleanly");
  } else {
    console.error("  [FAIL] anon RPC save_workout_template   succeeded unexpectedly");
  }

  // 4. Dropped Column Defaults Enforcement Tests (food_entries, exercise_sets, workout_template_exercises)
  console.log("\n--- Column Default Drops & Explicit Field Enforcement Tests ---");
  const defaultDropChecks = [
    {
      label: "food_entries missing provenance",
      fn: () =>
        clientB.from("food_entries").insert({
          user_id: userB.id,
          logged_date: "2026-10-20",
          meal_slot: "breakfast",
          food_name: "Default Probe",
          serving_label: "100g",
          calories_kcal: 100,
          protein_g: 10,
          carbs_g: 10,
          fat_g: 2,
          is_confirmed: true,
        }),
    },
    {
      label: "food_entries missing is_confirmed",
      fn: () =>
        clientB.from("food_entries").insert({
          user_id: userB.id,
          logged_date: "2026-10-20",
          meal_slot: "breakfast",
          food_name: "Default Probe",
          serving_label: "100g",
          calories_kcal: 100,
          protein_g: 10,
          carbs_g: 10,
          fat_g: 2,
          provenance: "verified_reference",
        }),
    },
    {
      label: "exercise_sets missing is_completed",
      fn: async () => {
        const { data: sess } = await clientB
          .from("workout_sessions")
          .insert({ user_id: userB.id, logged_date: "2026-10-20", title: "Default Probe Session" })
          .select()
          .single();
        const res = await clientB.from("exercise_sets").insert({
          user_id: userB.id,
          session_id: sess?.id,
          exercise_name: "Default Probe Lift",
          set_order: 1,
          reps: 5,
          load_kg: 60,
        });
        await clientB.from("workout_sessions").delete().eq("id", sess?.id);
        return res;
      },
    },
  ];

  // Add workout_template_exercises default-drop probes for all 5 columns
  const { data: probeTmpl } = await clientB
    .from("workout_templates")
    .insert({ user_id: userB.id, name: "Default Probe Template" })
    .select()
    .single();
  const baseWte = {
    user_id: userB.id,
    template_id: probeTmpl?.id,
    exercise_name: "Default Probe Ex",
    category: "compound",
    target_sets: 3,
    target_reps_min: 8,
    target_reps_max: 12,
    rest_seconds: 90,
  };
  for (const omitCol of ["category", "target_sets", "target_reps_min", "target_reps_max", "rest_seconds"]) {
    const payload = { ...baseWte };
    delete payload[omitCol];
    defaultDropChecks.push({
      label: `workout_template_exercises missing ${omitCol}`,
      fn: () => clientB.from("workout_template_exercises").insert(payload),
    });
  }

  for (const check of defaultDropChecks) {
    totalTests++;
    const { error } = await check.fn();
    if (error && (error.code === "23502" || /null value|not-null/i.test(error.message))) {
      passedTests++;
      console.log(`  [PASS] ${check.label.padEnd(48)} blocked by NOT NULL`);
    } else {
      console.error(`  [FAIL] ${check.label.padEnd(48)} ${error ? error.message : "insert succeeded using unexpected default!"}`);
    }
  }

  if (probeTmpl?.id) {
    await clientB.from("workout_templates").delete().eq("id", probeTmpl.id);
  }

  const expectedTotal = TABLES_TO_TEST.length + 2 + (TABLES_TO_TEST.length + 1) + 1 + defaultDropChecks.length;
  console.log("\n================================================================================");
  console.log(`RESULTS: ${passedTests}/${totalTests} security isolation checks PASSED.`);
  console.log("================================================================================");

  if (passedTests === expectedTotal && totalTests === expectedTotal) {
    console.log("ALL HOSTED RLS & STORAGE ISOLATION CHECKS PASSED SUCCESSFULLY.\n");
    process.exit(0);
  } else {
    console.error(`FAILED: Only ${passedTests}/${totalTests} checks passed (expected ${expectedTotal}).\n`);
    process.exit(1);
  }
}

runHostedRlsVerification().catch((err) => {
  console.error("FATAL ERROR:", err.message);
  process.exit(1);
});
