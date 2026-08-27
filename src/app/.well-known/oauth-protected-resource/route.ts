import { NextResponse } from "next/server";

// Cursor probes OAuth discovery on 401 and skips configured Authorization headers
// when these endpoints exist. We use API keys only, so return 404.
export function GET() {
  return new NextResponse(null, { status: 404 });
}

export function POST() {
  return new NextResponse(null, { status: 404 });
}
