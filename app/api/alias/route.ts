import { NextResponse } from "next/server";
import { generateAdultAlias } from "@/lib/alias-generator";

export function GET() {
  return NextResponse.json(
    { alias: generateAdultAlias() },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
