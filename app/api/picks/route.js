import { NextResponse } from "next/server";
import { getPicks, savePick, saveTiebreak, getRoster, getSchedule } from "@/lib/kv";

export async function GET(request) {
  const week = Number(new URL(request.url).searchParams.get("week") || "1");
  const picks = await getPicks(week);
  return NextResponse.json({ week, picks });
}

export async function POST(request) {
  const body = await request.json();
  const { week, player, gameId, team } = body;

  if (!player || typeof player !== "string") {
    return NextResponse.json({ error: "Missing player name" }, { status: 400 });
  }
  const roster = (await getRoster()) || [];
  if (!roster.includes(player)) {
    return NextResponse.json({ error: "That name isn't on the roster" }, { status: 400 });
  }

  // Tiebreaker guess: predicted total points in the week's last game.
  if ("tiebreak" in body) {
    const guess = Number(body.tiebreak);
    if (!Number.isInteger(guess) || guess < 0 || guess > 200) {
      return NextResponse.json({ error: "Enter a whole number from 0 to 200" }, { status: 400 });
    }
    const picks = await saveTiebreak(week, player, guess);
    return NextResponse.json({ week, picks });
  }

  if (team !== "HOME" && team !== "AWAY") {
    return NextResponse.json({ error: "Invalid pick" }, { status: 400 });
  }
  const games = (await getSchedule(week)) || [];
  if (!games.some((g) => g.id === gameId)) {
    return NextResponse.json({ error: "Game not found" }, { status: 404 });
  }

  const picks = await savePick(week, player, gameId, team);
  return NextResponse.json({ week, picks });
}
