import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../ui/Components/Navbar";
import API, { URL_PATH, getMatchWebSocketUrl } from "../common/API";

interface Team {
  name: string;
  shortName: string;
}

interface Match {
  _id: string;
  matchId: string;
  teamA: Team;
  teamB: Team;
  venue: string;
  status: "upcoming" | "live" | "completed";
  score: {
    runs: number;
    wickets: number;
    overs: number;
  };
  currentSeq: number;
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

    socket.onmessage = (message) => {
      try {
        const event = JSON.parse(message.data);

        if (event.type !== "ball") return;

        // Backend sends ball data directly in the event.
        const ball = event;
        const seq = Number(ball.seq);

        if (!Number.isSafeInteger(seq)) return;

        const previousSeq = lastSeqRef.current[matchId] ?? 0;

        if (seq <= previousSeq) return;

        const runs = Number(ball.runs ?? 0);
        const extras = Number(ball.extras ?? 0);
        const wickets = Number(ball.wickets ?? 0);
        const isLegalDelivery = ball.isLegalDelivery !== false;

        setMatches((previousMatches) =>
          previousMatches.map((match) => {
            if (match.matchId !== matchId) return match;
            if (seq <= match.currentSeq) return match;

            const completedOvers = Math.floor(match.score.overs);
            const oldBalls = Math.round(
              (match.score.overs - completedOvers) * 10
            );

            let totalBalls = completedOvers * 6 + oldBalls;

            if (isLegalDelivery) totalBalls += 1;

            const newOvers =
              Math.floor(totalBalls / 6) +
              (totalBalls % 6) / 10;

            return {
              ...match,
              currentSeq: seq,
              score: {
                runs: match.score.runs + runs + extras,
                wickets: match.score.wickets + wickets,
                overs: Number(newOvers.toFixed(1)),
              },
            };
          })
        );

        lastSeqRef.current[matchId] = seq;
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
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-7xl px-6 py-10">
        {/* Hero Section */}
        <section className="mb-10">
          <p className="font-semibold uppercase tracking-wider text-blue-700">
            Your real-time cricket centre
          </p>

          <h1 className="mt-2 text-4xl font-extrabold text-slate-900">
            Every ball. Every moment. Every insight.
          </h1>

          <p className="mt-3 max-w-2xl text-slate-600">
            Follow live scores, make match predictions, chat with fans, and
            explore AI-powered cricket insights.
          </p>
        </section>

        {/* Match Section */}
        <section>
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-2xl font-bold text-slate-900">Live Matches</h2>

            <span className="text-sm text-slate-500">
              {liveMatches.length} Live
            </span>
          </div>

          {/* Loading */}
          {loading && (
            <div className="rounded-xl border bg-white p-10 text-center">
              <p className="text-slate-500">Loading matches...</p>
            </div>
          )}

          {/* Error */}
          {!loading && error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-6">
              <p className="font-medium text-red-600">{error}</p>
            </div>
          )}

          {/* No Live Matches */}
          {!loading && !error && liveMatches.length === 0 && (
            <div className="rounded-xl border bg-white p-10 text-center">
              <h3 className="text-lg font-bold text-slate-800">
                No live matches right now
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                Check back soon for live cricket action.
              </p>
            </div>
          )}

          {/* Match Cards */}
          {!loading &&
            !error &&
            liveMatches.map((match) => (
              <div
                key={match.matchId}
                className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-600">
                    ● LIVE
                  </span>

                  <span className="text-sm text-slate-500">{match.venue}</span>
                </div>

                <h3 className="mt-6 text-xl font-bold text-slate-900">
                  {match.teamA.name} vs {match.teamB.name}
                </h3>

                <div className="mt-6 grid grid-cols-2 gap-6">
                  <div>
                    <p className="text-lg font-semibold text-slate-800">
                      {match.teamA.name} ({match.teamA.shortName})
                    </p>

                    <p className="mt-2 text-3xl font-extrabold text-slate-900">
                      {match.score.runs}/{match.score.wickets}
                    </p>

                    <p className="mt-1 text-sm text-slate-500">
                      {match.score.overs} Overs
                    </p>
                  </div>

                  <div>
                    <p className="text-lg font-semibold text-slate-800">
                      {match.teamB.name} ({match.teamB.shortName})
                    </p>

                    <p className="mt-2 text-2xl font-bold text-slate-700">
                      Yet to bat
                    </p>
                  </div>
                </div>

                <div className="mt-6 border-t border-slate-100 pt-5">
                  <p className="text-sm text-slate-500">
                    Deliveries recorded: {match.currentSeq}
                  </p>

                  <Link
                    to={`/match/${match.matchId}`}
                    className="mt-5 inline-flex rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800"
                  >
                    View Match
                  </Link>
                </div>
              </div>
            ))}
        </section>
      </main>
    </div>
  );
}


