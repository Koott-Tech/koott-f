import { NextResponse } from "next/server";
import { publicApi } from "@/lib/api/public";
import { relayHeaders } from "@/lib/relayHeaders";

/**
 * Workshop registration relay to koott-b POST /api/events/workshop-register.
 *
 * The form goes on unchanged. With CONTACT_RELAY_SECRET set, so do `x-koott-relay` and
 * the X-Forwarded-For this request arrived with (lib/relayHeaders), so koott-b's
 * limits (5 per hour per visitor; 3 per hour per email and per phone) count the
 * visitor, not this server (story 12.2, requirement 4).
 *
 * koott-b's answer passes through with its body: a refusal keeps its status (400, 404,
 * 409, 429 { success: false, message, code: 'RATE_LIMITED' }, 503, 500); a success is 200.
 */
export async function POST(request) {
  try {
    const body = await request.json();
    const response = await publicApi.events.register(body, relayHeaders(request));

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok) {
      return NextResponse.json(
        payload || { success: false, error: "Registration failed. Please try again." },
        { status: response.status }
      );
    }

    return NextResponse.json(payload || { success: true, message: "Thank you — we've received your registration." });
  } catch (error) {
    // The error's name only: a body that is not JSON puts its own text in the message (AD-21).
    console.error("[api/events/workshop-register] relay failed:", error?.name || "Error");
    return NextResponse.json({ success: false, error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
