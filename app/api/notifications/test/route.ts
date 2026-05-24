import { NextResponse } from "next/server";
import webpush from "web-push";
import { createSupabaseRouteClient } from "@/lib/supabase/admin";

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

export async function POST(request: Request) {
  try {
    configureWebPush();

    const authorization = request.headers.get("authorization");
    const token = authorization?.replace("Bearer ", "");

    if (!token) {
      return NextResponse.json({ error: "Missing authorization token." }, { status: 401 });
    }

    const supabase = createSupabaseRouteClient(token);
    const {
      data: { user },
      error: userError
    } = await supabase.auth.getUser(token);

    if (userError || !user) {
      return NextResponse.json({ error: "Invalid session." }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { data: subscriptions, error } = await supabase
      .from("push_subscriptions")
      .select("*")
      .eq("user_id", user.id);

    if (error) throw error;

    if (!subscriptions?.length) {
      return NextResponse.json({ error: "No push subscription exists for this user." }, { status: 400 });
    }

    const payload = JSON.stringify({
      title: body.title || "Life OS",
      body: body.body || "Your notification channel is active.",
      url: "/?view=command",
      sound: true,
      vibration: true
    });

    await Promise.all(
      subscriptions.map(async (subscription) => {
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
        } catch (error) {
          const statusCode = typeof error === "object" && error && "statusCode" in error ? Number(error.statusCode) : 0;
          if (statusCode === 404 || statusCode === 410) {
            await supabase.from("push_subscriptions").delete().eq("endpoint", subscription.endpoint);
          } else {
            throw error;
          }
        }
      })
    );

    return NextResponse.json({ ok: true, sent: subscriptions.length });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not send notification." }, { status: 500 });
  }
}
