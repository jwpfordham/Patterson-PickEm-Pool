import { getCoverWinner } from "@/lib/scoring";

// Playoff seeding and "Playoff Hunt" math.
// weeksData: array of { week, games, picks } for the regular-season weeks.
// Top 10 make the playoffs, top 2 get a first-round bye.
export const PLAYOFF_SPOTS = 10;
export const BYE_SPOTS = 2;

export function computeHunt(weeksData, roster, families) {
  const correct = {};
  const made = {};
  const weekly = {};
  roster.forEach((n) => {
    correct[n] = 0;
    made[n] = 0;
    weekly[n] = [];
  });

  let remaining = 0;
  const played = []; // indexes of weeks with at least one graded game
  weeksData.forEach(({ games, picks }, wi) => {
    const graded = games.filter((g) => getCoverWinner(g) !== null);
    remaining += games.length - graded.length;
    if (graded.length > 0) played.push(wi);
    roster.forEach((name) => {
      let c = 0;
      graded.forEach((g) => {
        const p = picks[name] && picks[name][g.id];
        if (!p) return;
        made[name] += 1;
        if (p.team === getCoverWinner(g)) c += 1;
      });
      weekly[name][wi] = c;
      correct[name] += c;
    });
  });
  const lastPlayed = played.length ? played[played.length - 1] : -1;

  // Net weekly head-to-head record of `a` against the names in `others`.
  function net(a, others) {
    let total = 0;
    played.forEach((wi) => {
      others.forEach((b) => {
        if (b === a) return;
        if (weekly[a][wi] > weekly[b][wi]) total += 1;
        else if (weekly[a][wi] < weekly[b][wi]) total -= 1;
      });
    });
    return total;
  }

  function familyOf(name) {
    const fam = families.find((f) => f.members.includes(name));
    return fam ? fam.members.filter((m) => roster.includes(m)) : [];
  }

  // Group players by correct picks, then break ties inside each group:
  // 1) weekly head-to-head vs the other tied players
  // 2) record against own family
  // 3) correct picks in the most recent week played
  // 4) name (just so the order is stable)
  const byScore = {};
  roster.forEach((n) => {
    (byScore[correct[n]] = byScore[correct[n]] || []).push(n);
  });
  const scores = Object.keys(byScore).map(Number).sort((a, b) => b - a);
  const ordered = [];
  const tiedNames = new Set();
  scores.forEach((s) => {
    const group = byScore[s];
    if (group.length > 1) group.forEach((n) => tiedNames.add(n));
    const keyed = group.map((n) => ({
      n,
      h2h: net(n, group),
      fam: net(n, familyOf(n)),
      last: lastPlayed >= 0 ? weekly[n][lastPlayed] : 0,
    }));
    keyed.sort(
      (a, b) =>
        b.h2h - a.h2h || b.fam - a.fam || b.last - a.last || a.n.localeCompare(b.n)
    );
    keyed.forEach((k) => ordered.push(k.n));
  });

  const cutoffScore = ordered[PLAYOFF_SPOTS - 1] != null ? correct[ordered[PLAYOFF_SPOTS - 1]] : 0;
  const firstOutScore = ordered[PLAYOFF_SPOTS] != null ? correct[ordered[PLAYOFF_SPOTS]] : null;

  const rows = ordered.map((name, i) => {
    const seed = i + 1;
    const c = correct[name];
    // Worst case: this player gets nothing more right and everyone else
    // gets every remaining game right. Ties count against them.
    const worstRank = 1 + roster.filter((o) => o !== name && correct[o] + remaining >= c).length;
    // Best case: this player gets everything right and nobody else gets
    // anything. Only players strictly ahead of that still count.
    const bestRank = 1 + roster.filter((o) => o !== name && correct[o] > c + remaining).length;

    let status;
    if (remaining === 0 && played.length > 0) {
      status = seed <= BYE_SPOTS ? "Clinched a bye" : seed <= PLAYOFF_SPOTS ? "Clinched a spot" : "Eliminated";
    } else if (worstRank <= BYE_SPOTS) status = "Clinched a bye";
    else if (worstRank <= PLAYOFF_SPOTS) status = "Clinched a spot";
    else if (bestRank > PLAYOFF_SPOTS) status = "Eliminated";
    else status = "Still alive";

    let gap;
    if (seed <= PLAYOFF_SPOTS) gap = firstOutScore == null ? null : c - firstOutScore;
    else gap = cutoffScore - c;

    return { seed, name, correct: c, made: made[name], status, gap, tied: tiedNames.has(name) };
  });

  return { rows, remaining, gamesPlayed: played.length > 0 };
}
