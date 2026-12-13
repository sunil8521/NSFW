import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectMongoose } from "@/lib/mongoose";

export async function GET() {
  try {
    await connectMongoose();
    await mongoose.connection.db?.admin().ping();
    return NextResponse.json(
      { ok: true, db: "connected" },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch {
    return NextResponse.json(
      { ok: false, db: "unreachable" },
      {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
