"use client";

import { useEffect, useState } from "react";
import { computeHunt, PLAYOFF_SPOTS, BYE_SPOTS } from "@/lib/playoffs";
import { FAMILIES } from "@/lib/families";

const STATUS_COLOR = {
  "Clinched a bye": "var(--chalk-yellow)",
  "Clinched a spot": "#8fd19e",
  "Still alive": "var(--chalk)",
  "Eliminated": "var(--chalk-red)",
};

function gapText(row) {
  if (row.gap == null) return "";
  const n = Math.abs(row.gap);
  const games = n === 1 ? "game" : "games";
  if (row.seed <= PLAYOFF_SPOTS) {
    return n === 0 ? "Tied with the first team out" : `${n} ${games} clear of the cutoff`;
  }
  return n === 0 ? "Tied with the cutoff" : `${n} ${games} back of the cutoff`;
}

export default function HuntPage() {
  const [loading, setLoading] = useState(true);
  const [roster, setRoster] = useState([]);
  const [weeksData, setWeeksData] = useState([]);

  useEffect(() => {
    async function init() {
      const rosterRes = await fetch("/api/roster").then((r) => r.json());
      setRoster(rosterRes.roster || []);
      const weekNums = Array.from({ length: 18 }, (_, i) => i + 1);
      const results = await Promise.all(
        weekNums.map(async (week) => {
          const [scheduleRes, picksRes] = await Promise.all([
            fetch(`/api/schedule?week=${week}&readonly=1`).then((r) => r.json()),
            fetch(`/api/picks?week=${week}`).then((r) => r.json()),
          ]);
          return { week, games: scheduleRes.games || [], picks: picksRes.picks || {} };
        })
      );
      setWeeksData(results);
      setLoading(false);
    }
    init();
  }, []);

  if (loading) {
    return (
      <main className="board">
        <div className="board-panel">
          <p className="subtitle">Scouting the playoff race, hang tight…</p>
        </div>
      </main>
    );
  }

  const { rows, remaining, gamesPlayed } = computeHunt(weeksData, roster, FAMILIES);
  const topScore = rows[0] ? rows[0].correct : 0;

  return (
    <main className="board">
      <div className="board-panel">
        <h1 className="title" style={{ fontSize: "2rem" }}>The Playoff Hunt</h1>
        <p className="subtitle" style={{ fontSize: "0.95rem" }}>
          Top {PLAYOFF_SPOTS} make the playoffs · Top {BYE_SPOTS} get a first-round bye
          {gamesPlayed ? ` · ${remaining} regular-season games left` : ""}
        </p>

        {!gamesPlayed && (
          <p className="spread-tbd">No games graded yet, so the hunt starts once scores are in.</p>
        )}

        <div className="game-list">
          {rows.map((row) => (
            <div key={row.name}>
              <div className="standing-row">
                <div className="standing-rank">{row.seed}</div>
                <div className="standing-main">
                  <div className="standing-name">{row.name}</div>
                  <div style={{ fontSize: "0.85rem", color: STATUS_COLOR[row.status], fontWeight: 700 }}>
                    {row.status}
                    <span style={{ color: "var(--chalk-dim)", fontWeight: 400 }}>
                      {gapText(row) ? ` · ${gapText(row)}` : ""}
                      {row.tied ? " · tiebreaker applied" : ""}
                    </span>
                  </div>
                  <div className="standing-bar-track">
                    <div
                      className="standing-bar-fill"
                      style={{ width: topScore > 0 ? `${(row.correct / topScore) * 100}%` : "0%" }}
                    />
                  </div>
                </div>
                <div className="standing-score">{row.correct}/{row.made}</div>
              </div>
              {row.seed === BYE_SPOTS && (
                <div style={{ textAlign: "center", color: "var(--chalk-yellow)", fontSize: "0.8rem", letterSpacing: 2, margin: "10px 0" }}>
                  ── BYE LINE ──
                </div>
              )}
              {row.seed === PLAYOFF_SPOTS && (
                <div style={{ textAlign: "center", color: "var(--chalk-red)", fontSize: "0.8rem", letterSpacing: 2, margin: "10px 0" }}>
                  ── PLAYOFF CUTOFF ──
                </div>
              )}
            </div>
          ))}
        </div>

        <p className="subtitle" style={{ fontSize: "0.8rem", marginTop: 20 }}>
          Ties are broken by weekly head-to-head record, then record against family, then correct picks in the most recent week.
        </p>

        <p className="footer-link"><a href="/">Back to the pool</a></p>
      </div>
    </main>
  );
}
