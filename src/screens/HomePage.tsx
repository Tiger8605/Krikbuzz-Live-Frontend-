
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../ui/Components/Navbar";
import API, { URL_PATH, getMatchWebSocketUrl } from "../common/API";
import { colors } from "../common/Colors";

interface Team {
  name: string;
  shortName: string;
}

interface InningsScore {
  innings: number;
  battingTeam: "teamA" | "teamB";
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  completed: boolean;
}

interface Match {
  _id?: string;
  matchId: string;
  teamA: Team;
  teamB: Team;
  venue: string;
  format: "T20";
  status: "upcoming" | "live" | "completed";
  currentInnings: number;
  battingTeam: "teamA" | "teamB";
  target: number | null;
  inningsScores: InningsScore[];
  score: {
    runs: number;
    wickets: number;
    overs: string;
  };
  currentSeq: number;
  winner: string | null;
  result: string;
}

interface MatchesResponse {
  success: boolean;
  matches: Match[];
}

export default function HomePage() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const lastSeqRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const fetchMatches = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await API<MatchesResponse>("GET", URL_PATH.Matches);

        setMatches(response.matches || []);

        response.matches?.forEach((match) => {
          lastSeqRef.current[match.matchId] = match.currentSeq;
        });
      } catch (err) {
        console.error("Failed to fetch matches:", err);
        setError("Unable to load matches. Please check your backend.");
      } finally {
        setLoading(false);
      }
    };

    void fetchMatches();
  }, []);

  const liveMatchIds = matches
    .filter((match) => match.status === "live")
    .map((match) => match.matchId)
    .join(",");

  useEffect(() => {
    if (!liveMatchIds) return;

    const matchIds = liveMatchIds.split(",");
    const sockets: WebSocket[] = [];
    const reconnectTimers: ReturnType<typeof setTimeout>[] = [];

    let isActive = true;

    const connect = (matchId: string) => {
      if (!isActive) return;

      const since = lastSeqRef.current[matchId] ?? 0;

      const socket = new WebSocket(
        getMatchWebSocketUrl(matchId, since)
      );

      sockets.push(socket);

  
socket.onmessage = async (message) => {
  try {
    const event = JSON.parse(message.data);

    if (event.type !== "ball") return;

    const seq = Number(event.seq);

    if (!Number.isSafeInteger(seq)) return;

    const previousSeq = lastSeqRef.current[matchId] ?? 0;

    // Ignore duplicate or old ball events.
    if (seq <= previousSeq) return;

    // Fetch the latest authoritative match state from backend.
    const response = await API<{
      success: boolean;
      match: Match;
    }>("GET", URL_PATH.MatchById(matchId));

    if (!response.success || !response.match) return;

    const updatedMatch = response.match;

    // Update the match card with the latest innings and score.
    setMatches((previousMatches) =>
      previousMatches.map((match) =>
        match.matchId === matchId ? updatedMatch : match
      )
    );

    lastSeqRef.current[matchId] = Math.max(
      seq,
      updatedMatch.currentSeq
    );
  } catch (error) {
    console.error("WebSocket message processing failed:", error);
  }
};


      socket.onclose = () => {
        if (isActive) {
          const timer = setTimeout(() => {
            connect(matchId);
          }, 2000);

          reconnectTimers.push(timer);
        }
      };

      socket.onerror = (error) => {
        console.error("WebSocket connection error:", error);
      };
    };

    matchIds.forEach(connect);

    return () => {
      isActive = false;

      reconnectTimers.forEach(clearTimeout);

      sockets.forEach((socket) => {
        socket.close();
      });
    };
  }, [liveMatchIds]);

  const liveMatches = matches.filter(
    (match) => match.status === "live"
  );

  return (
    <div
      className="min-h-screen"
      style={{ backgroundColor: colors.background }}
    >
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10">
        {/* Hero Section */}
        <section className="mb-10">
          <p
            className="font-semibold uppercase tracking-wider"
            style={{ color: colors.accent }}
          >
            Your real-time cricket centre
          </p>

          <h1
            className="mt-2 text-2xl font-extrabold sm:text-3xl sm:text-4xl"
            style={{ color: colors.textPrimary }}
          >
            Every ball. Every moment. Every insight.
          </h1>

          <p
            className="mt-3 max-w-2xl"
            style={{ color: colors.textSecondary }}
          >
            Follow live scores, make match predictions, chat with fans, and
            explore AI-powered cricket insights.
          </p>
        </section>

        {/* Match Section */}
        <section>
          <div className="mb-5 flex items-center justify-between">
            <h2
              className="text-xl font-bold sm:text-2xl"
              style={{ color: colors.textPrimary }}
            >
              Live Matches
            </h2>

            <span
              className="text-sm font-medium"
              style={{ color: colors.textSecondary }}
            >
              {liveMatches.length} Live
            </span>
          </div>

          {/* Loading */}
          {loading && (
            <div
              className="rounded-xl border p-10 text-center"
              style={{
                backgroundColor: colors.surface,
                borderColor: colors.border,
              }}
            >
              <p style={{ color: colors.textSecondary }}>
                Loading matches...
              </p>
            </div>
          )}

          {/* Error */}
          {!loading && error && (
            <div
              className="rounded-xl border p-6"
              style={{
                backgroundColor: colors.surface,
                borderColor: colors.danger,
              }}
            >
              <p
                className="font-medium"
                style={{ color: colors.danger }}
              >
                {error}
              </p>
            </div>
          )}

          {/* No Live Matches */}
          {!loading && !error && liveMatches.length === 0 && (
            <div
              className="rounded-xl border p-10 text-center"
              style={{
                backgroundColor: colors.surface,
                borderColor: colors.border,
              }}
            >
              <h3
                className="text-lg font-bold"
                style={{ color: colors.textPrimary }}
              >
                No live matches right now
              </h3>

              <p
                className="mt-2 text-sm"
                style={{ color: colors.textSecondary }}
              >
                Check back soon for live cricket action.
              </p>
            </div>
          )}

          {/* Match Cards */}
          {!loading &&
            !error &&
            liveMatches.map((match) => {
              // const firstInnings = match.inningsScores.find(
              //   (innings) => innings.innings === 1
              // );

              // const secondInnings = match.inningsScores.find(
              //   (innings) => innings.innings === 2
              // );

              const currentInnings = match.inningsScores.find(
                (innings) => innings.innings === match.currentInnings
              );

              const legalBalls = currentInnings?.legalBalls ?? 0;

              const currentRunRate =
                legalBalls > 0
                  ? match.score.runs / (legalBalls / 6)
                  : 0;

              const runsRequired =
                match.target !== null
                  ? Math.max(0, match.target - match.score.runs)
                  : null;

              const ballsRemaining = Math.max(0, 120 - legalBalls);

              const requiredRunRate =
                runsRequired !== null && ballsRemaining > 0
                  ? runsRequired / (ballsRemaining / 6)
                  : null;

              return (
              <div
                key={match.matchId}
                className="mb-6 rounded-2xl border p-4 shadow-sm sm:p-6"
                style={{
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                }}
              >
                <div className="flex items-center justify-between">
                  <span
                    className="rounded-full px-3 py-1 text-xs font-bold"
                    style={{
                      backgroundColor: `${colors.live}18`,
                      color: colors.live,
                    }}
                  >
                    ● LIVE
                  </span>

                  <span
                    className="text-sm"
                    style={{ color: colors.textSecondary }}
                  >
                    {match.venue}
                  </span>
                </div>

                <h3
                  className="mt-6 text-xl font-bold"
                  style={{ color: colors.textPrimary }}
                >
                  {match.teamA.name} vs {match.teamB.name}
                </h3>

                <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6">
                  {[match.teamA, match.teamB].map((team, index) => {
                    const teamKey = index === 0 ? "teamA" : "teamB";

                    const innings = match.inningsScores.find(
                      (item) => item.battingTeam === teamKey
                    );

                    const isBatting = match.battingTeam === teamKey;

                    return (
                      <div
                        key={teamKey}
                        className="rounded-xl border p-4"
                        style={{ borderColor: colors.border }}
                      >
                        <p
                          className="text-base font-semibold sm:text-lg"
                          style={{ color: colors.textPrimary }}
                        >
                          {team.name} ({team.shortName})
                          {isBatting && (
                            <span
                              className="ml-2 text-xs font-bold"
                              style={{ color: colors.live }}
                            >
                              BATTING
                            </span>
                          )}
                        </p>

                        <p
                          className="mt-2 text-2xl font-extrabold sm:text-3xl"
                          style={{
                            color: innings ? colors.primary : colors.textMuted,
                          }}
                        >
                          {innings
                            ? `${innings.runs}/${innings.wickets}`
                            : "Yet to bat"}
                        </p>

                        {innings && (
                          <p
                            className="mt-1 text-sm"
                            style={{ color: colors.textSecondary }}
                          >
                            {innings.overs} Overs
                            {innings.completed ? " · Innings completed" : ""}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div
                  className="mt-5 rounded-xl p-4"
                  style={{ backgroundColor: colors.background }}
                >
                  <p
                    className="font-semibold"
                    style={{ color: colors.textPrimary }}
                  >
                    {match.currentInnings === 1 ? "1st Innings" : "2nd Innings"}
                    {" · "}
                    {match.battingTeam === "teamA"
                      ? match.teamA.name
                      : match.teamB.name}{" "}
                    batting
                  </p>

                  <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
                    <span style={{ color: colors.textSecondary }}>
                      CRR: {currentRunRate.toFixed(2)}
                    </span>

                    {match.target !== null && (
                      <>
                        <span style={{ color: colors.textSecondary }}>
                          Target: {match.target}
                        </span>

                        <span style={{ color: colors.textSecondary }}>
                          Need {runsRequired} runs from {ballsRemaining} balls
                        </span>

                        {requiredRunRate !== null && (
                          <span style={{ color: colors.textSecondary }}>
                            RRR: {requiredRunRate.toFixed(2)}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div
                  className="mt-6 border-t pt-5"
                  style={{ borderColor: colors.border }}
                >
                  <p
                    className="text-sm"
                    style={{ color: colors.textSecondary }}
                  >
                    Deliveries recorded: {match.currentSeq}
                  </p>

                  <div className="mt-5 flex flex-wrap gap-3">
                    <Link
                      to={`/match/${match.matchId}`}
                      className="inline-flex rounded-lg px-5 py-3 font-semibold transition-opacity hover:opacity-90"
                      style={{
                        backgroundColor: colors.primary,
                        color: colors.textLight,
                      }}
                    >
                      View Match
                    </Link>

                    <Link
                      to="/leaderboard"
                      className="inline-flex rounded-lg border px-5 py-3 font-semibold transition-colors"
                      style={{
                        borderColor: colors.primary,
                        color: colors.primary,
                      }}
                    >
                      View Leaderboard
                    </Link>
                  </div>
                </div>
              </div>
              );
            })}
        </section>
      </main>
    </div>
  );
}
