import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** /gift: the old webinar "stay to the end" gift (Private at 50%) was retired with the Dec 2026 plans. Old QR codes land on the plan page. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  return NextResponse.redirect(new URL("/plans/private?utm_source=webinar&utm_medium=qr&utm_campaign=webinar_2027&utm_content=gift", url));
}
