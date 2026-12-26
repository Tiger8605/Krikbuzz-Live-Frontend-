
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Navbar from "../ui/Components/Navbar";
import API, { URL_PATH, getMatchWebSocketUrl  } from "../common/API";

interface Team {
  name: string;
  shortName: string;
}

interface Match {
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

interface Ball {
  _id: string;
  seq: number;
  over: number;
  ball: number;
  batter: string;
  bowler: string;
  runs: number;
  extras: number;
  wickets: number;
  commentary: string;
  aiCommentary?: string;
  eventType: string;
  isLegalDelivery: boolean;
}

interface MatchResponse {
  success: boolean;
  match: Match;
}

interface BallsResponse {
  success: boolean;
  balls: Ball[];
}

export default function MatchDetailsPage() {
  const { id } = useParams<{ id: string }>();

  const [match, setMatch] = useState<Match | null>(null);
  const [balls, setBalls] = useState<Ball[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const lastSeqRef = useRef(0);


  // 1. Fetch initial match details
  useEffect(() => {
    if (!id) return;

    let isActive = true;

    const fetchMatchDetails = async () => {
      try {
        setLoading(true);
        setError("");

        const [matchResponse, ballsResponse] = await Promise.all([
          API<MatchResponse>("GET", URL_PATH.MatchById(id)),
          API<BallsResponse>("GET", URL_PATH.MatchBalls(id, 0)),
        ]);

        if (!isActive) return;

        setMatch(matchResponse.match);
        setBalls(ballsResponse.balls || []);
        lastSeqRef.current = matchResponse.match.currentSeq;
      } catch (err) {
        console.error("Failed to load match details:", err);
        if (isActive) setError("Unable to load match details.");
      } finally {
        if (isActive) setLoading(false);
      }
    };

    void fetchMatchDetails();

    return () => {
      isActive = false;
    };
  }, [id]);

  // 2. Connect to WebSocket for live updates
  useEffect(() => {
    if (!match?.matchId) return;

    let socket: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let isActive = true;

    const connectWebSocket = () => {
      if (!isActive) return;

      socket = new WebSocket(
        getMatchWebSocketUrl(match.matchId, lastSeqRef.current)
      );

      socket.onopen = () => {
        console.log("Match Details WebSocket connected");
      };

      socket.onmessage = async (message) => {
        try {
          const event = JSON.parse(message.data);

          if (event.type === "ball") {
            const ball = event as Ball;

            if (typeof ball.seq !== "number") return;
            if (ball.seq <= lastSeqRef.current) return;

            lastSeqRef.current = ball.seq;

            setBalls((previousBalls) => {
              if (previousBalls.some((item) => item.seq === ball.seq)) {
                return previousBalls;
              }

              return [...previousBalls, ball];
            });

            // Get the latest authoritative scoreboard
            const response = await API<MatchResponse>(
              "GET",
              URL_PATH.MatchById(match.matchId)
            );

            if (isActive) {
              setMatch(response.match);
            }
          }

          if (event.type === "ai_commentary") {
            setBalls((previousBalls) =>
              previousBalls.map((ball) =>
                ball.seq === event.seq
                  ? { ...ball, aiCommentary: event.commentary }
                  : ball
              )
            );
          }
        } catch (error) {
          console.error("WebSocket message error:", error);
        }
      };

      socket.onerror = (error) => {
        console.error("Match Details WebSocket error:", error);
      };

      socket.onclose = () => {
        if (isActive) {
          reconnectTimer = setTimeout(connectWebSocket, 2000);
        }
      };
    };

    connectWebSocket();

    return () => {
      isActive = false;

      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (socket) socket.close();
    };
  }, [match?.matchId]);


  // 3. Helper functions
  const getBallLabel = (ball: Ball) => {
    if (ball.wickets > 0) return "W";
    if (ball.eventType === "wide") return "Wd";
    if (ball.eventType === "no-ball") return "Nb";
    if (ball.runs === 4) return "4";
    if (ball.runs === 6) return "6";
    return String(ball.runs + ball.extras);
  };

  const getBallStyle = (ball: Ball) => {
    if (ball.wickets > 0) return "bg-red-600 text-white";
    if (ball.runs === 6) return "bg-green-600 text-white";
    if (ball.runs === 4) return "bg-blue-600 text-white";
    return "bg-slate-100 text-slate-800";
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <div className="p-10 text-center text-slate-600">
          Loading match details...
        </div>
      </div>
    );
  }

  if (error || !match) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <div className="p-10 text-center">
          <p className="text-red-600">{error || "Match not found."}</p>
          <Link to="/" className="mt-4 inline-block text-blue-700">
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-6xl px-6 py-8">
        <Link to="/" className="text-sm font-semibold text-blue-700">
          ← Back to Home
        </Link>

        {/* Match Header */}
        <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-600">
              {match.status.toUpperCase()}
            </span>

            <span className="text-sm text-slate-500">
              {match.venue}
            </span>
          </div>

          <h1 className="mt-6 text-2xl font-extrabold text-slate-900">
            {match.teamA.name} vs {match.teamB.name}
          </h1>

          {/* Scoreboard */}
          <div className="mt-8 grid grid-cols-2 gap-6">
            <div>
              <p className="font-semibold text-slate-700">
                {match.teamA.name}
              </p>

              <p className="mt-2 text-4xl font-extrabold text-slate-900">
                {match.score.runs}/{match.score.wickets}
              </p>

              <p className="mt-2 text-sm text-slate-500">
                Overs: {match.score.overs}
              </p>
            </div>

            <div>
              <p className="font-semibold text-slate-700">
                {match.teamB.name}
              </p>

              <p className="mt-3 text-xl font-bold text-slate-500">
                Yet to bat
              </p>
            </div>
          </div>

          <div className="mt-6 border-t pt-4 text-sm text-slate-500">
            Total deliveries recorded: {match.currentSeq}
          </div>
        </section>

        {/* Ball by Ball */}
        <section className="mt-8 rounded-2xl bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-900">
              Ball-by-Ball Commentary
            </h2>

            <span className="text-sm text-slate-500">
              {balls.length} Deliveries
            </span>
          </div>

          {balls.length === 0 ? (
            <p className="mt-6 text-slate-500">
              No deliveries recorded yet.
            </p>
          ) : (
            <div className="mt-6 space-y-4">
              {[...balls].reverse().map((ball) => (
                <div
                  key={ball._id}
                  className="flex gap-4 border-b border-slate-100 pb-4"
                >
                  <div className="flex-shrink-0">
                    <span
                      className={`flex h-10 min-w-10 items-center justify-center rounded-full px-2 font-bold ${getBallStyle(ball)}`}
                    >
                      {getBallLabel(ball)}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-800">
                      Over {ball.over + 1}.{ball.ball}
                    </p>

                    <p className="mt-1 text-sm text-slate-600">
                      {ball.batter} vs {ball.bowler}
                    </p>

                    <p className="mt-2 text-sm text-slate-700">
                      {ball.commentary}
                    </p>

                    {ball.aiCommentary && (
                      <div className="mt-3 rounded-lg bg-blue-50 p-3">
                        <p className="text-xs font-bold text-blue-700">
                          AI COMMENTARY
                        </p>
                        <p className="mt-1 text-sm text-blue-900">
                          {ball.aiCommentary}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
