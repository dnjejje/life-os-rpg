import { addMinutes } from "date-fns";
import { NextResponse } from "next/server";
import webpush from "web-push";
import { nextReminderIso } from "@/lib/reminders";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { ReminderSchedule } from "@/lib/types";

export const runtime = "nodejs";

function configureWebPush() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:admin@example.com";

  if (!publicKey || !privateKey) {
    throw new Error("Web Push VAPID keys are not configured.");
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
}

function hasCronSecret(request: Request) {
  const configuredSecret = process.env.REMINDER_CRON_SECRET;
  if (!configuredSecret) return false;

  const authorization = request.headers.get("authorization")?.replace("Bearer ", "");
  const headerSecret = request.headers.get("x-cron-secret");
  return authorization === configuredSecret || headerSecret === configuredSecret;
}

async function handleRun(request: Request) {
  if (!hasCronSecret(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  configureWebPush();
  const supabase = createSupabaseAdminClient();
  const now = new Date();

  const { data: reminders, error: reminderError } = await supabase
    .from("reminders")
    .select("*")
    .eq("enabled", true)
    .lte("next_fire_at", now.toISOString())
    .limit(100);

  if (reminderError) throw reminderError;

  let sent = 0;
  let failed = 0;

  for (const reminder of reminders || []) {
    const { data: subscriptions, error: subscriptionError } = await supabase
      .from("push_subscriptions")
      .select("*")
      .eq("user_id", reminder.user_id);

    if (subscriptionError) throw subscriptionError;

    const payload = JSON.stringify({
      title: reminder.title,
      body: reminder.body || "A scheduled Life OS reminder is ready.",
      url: "/?view=command",
      sound: reminder.sound,
      vibration: reminder.vibration,
      tag: `life-os-${reminder.id}`
    });

    for (const subscription of subscriptions || []) {
      try {
        await webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: {
              p256dh: subscription.p256dh,
              auth: subscription.auth
            }
          },
          payload
        );
        sent += 1;
      } catch (error) {
        failed += 1;
        const statusCode = typeof error === "object" && error && "statusCode" in error ? Number(error.statusCode) : 0;
        if (statusCode === 404 || statusCode === 410) {
          await supabase.from("push_subscriptions").delete().eq("endpoint", subscription.endpoint);
        }
      }
    }

    await supabase.from("notification_events").insert({
      reminder_id: reminder.id,
      user_id: reminder.user_id,
      title: reminder.title,
      body: reminder.body,
      channel: "push",
      delivery_status: failed > 0 && sent === 0 ? "failed" : "sent",
      metadata: { dueAt: reminder.next_fire_at, attemptedAt: now.toISOString() }
    });

    const nextFireAt = nextReminderIso(reminder.schedule as ReminderSchedule, addMinutes(now, 1));
    await supabase
      .from("reminders")
      .update({
        next_fire_at: nextFireAt,
        enabled: Boolean(nextFireAt)
      })
      .eq("id", reminder.id);
  }

  return NextResponse.json({ ok: true, reminders: reminders?.length || 0, sent, failed });
}

export async function POST(request: Request) {
  try {
    return await handleRun(request);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Reminder run failed." }, { status: 500 });
  }
}

export async function GET(request: Request) {
  try {
    return await handleRun(request);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Reminder run failed." }, { status: 500 });
  }
}
