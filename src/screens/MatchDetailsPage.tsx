import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { colors } from "../common/Colors";
import Navbar from "../ui/Components/Navbar";
import API, { URL_PATH, getMatchWebSocketUrl } from "../common/API";
import { useAuth } from "../context/AuthContext";
import ChatPanel from "../ui/Components/ChatPanel";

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

interface Ball {
  _id: string;
  seq: number;
  innings: number;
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

interface Prediction {
  _id: string;
  matchId: string;
  targetSeq: number;
  predictedRuns: number;
  predictedWicket: boolean;
  points: number;
  isScored: boolean;
}

export default function MatchDetailsPage() {
  const { id } = useParams<{ id: string }>();

  const [match, setMatch] = useState<Match | null>(null);
  const [balls, setBalls] = useState<Ball[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const lastSeqRef = useRef(0);

  const { isAuthenticated } = useAuth();

  const [predictedRuns, setPredictedRuns] = useState<number | null>(null);
  const [predictedWicket, setPredictedWicket] = useState(false);
  const [predictionLoading, setPredictionLoading] = useState(false);
  const [predictionMessage, setPredictionMessage] = useState("");
  const [predictionError, setPredictionError] = useState("");

  const [myPredictions, setMyPredictions] = useState<Prediction[]>([]);

  // AI Match Q&A state
  const [question, setQuestion] = useState("");
  const [aiAnswer, setAiAnswer] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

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
        getMatchWebSocketUrl(match.matchId, lastSeqRef.current),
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

            setBalls((previousBalls) => {
              if (previousBalls.some((item) => item.seq === ball.seq)) {
                return previousBalls;
              }

              return [...previousBalls, ball];
            });

            // Fetch the latest authoritative match state, as on Home.ts.
            const response = await API<MatchResponse>(
              "GET",
              URL_PATH.MatchById(match.matchId),
            );

            if (isActive && response.success && response.match) {
              setMatch(response.match);
              lastSeqRef.current = Math.max(
                lastSeqRef.current,
                ball.seq,
                response.match.currentSeq,
              );
            }
          }

          // Refresh predictions after a new ball arrives
          if (isAuthenticated) {
            try {
              const predictionResponse = await API<{
                success: boolean;
                predictions: Prediction[];
              }>("GET", URL_PATH.MyPredictions);

              if (isActive) {
                setMyPredictions(
                  predictionResponse.predictions.filter(
                    (prediction) => prediction.matchId === match.matchId,
                  ),
                );
              }
            } catch (error) {
              console.error("Failed to refresh predictions:", error);
            }
          }

          if (event.type === "ai_commentary") {
            setBalls((previousBalls) =>
              previousBalls.map((ball) =>
                ball.seq === event.seq
                  ? { ...ball, aiCommentary: event.commentary }
                  : ball,
              ),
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

  const handleSubmitPrediction = async () => {
    if (!match) return;

    if (!isAuthenticated) {
      setPredictionError("Please log in to submit a prediction.");
      return;
    }

    if (predictedRuns === null) {
      setPredictionError("Please select your predicted runs.");
      return;
    }

    try {
      setPredictionLoading(true);
      setPredictionError("");
      setPredictionMessage("");

      const response = await API<{
        success: boolean;
        message?: string;
        prediction?: unknown;
      }>("POST", URL_PATH.Predictions, {
        matchId: match.matchId,
        predictedRuns,
        predictedWicket,
      });

      setPredictionMessage(
        response.message || "Your prediction was submitted successfully!",
      );

      // Refresh predictions from backend
      const predictionResponse = await API<{
        success: boolean;
        predictions: Prediction[];
      }>("GET", URL_PATH.MyPredictions);

      setMyPredictions(
        predictionResponse.predictions.filter(
          (prediction) => prediction.matchId === match.matchId,
        ),
      );

      setPredictedRuns(null);
      setPredictedWicket(false);
    } catch (error: any) {
      console.error("Prediction submission failed:", error);

      setPredictionError(
        error.response?.data?.message ||
          "Unable to submit prediction. Please try again.",
      );
    } finally {
      setPredictionLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated || !match?.matchId) {
      setMyPredictions([]);
      return;
    }

    const fetchMyPredictions = async () => {
      try {
        const response = await API<{
          success: boolean;
          predictions: Prediction[];
        }>("GET", URL_PATH.MyPredictions);

        setMyPredictions(
          response.predictions.filter(
            (prediction) => prediction.matchId === match.matchId,
          ),
        );
      } catch (error) {
        console.error("Failed to fetch predictions:", error);
      }
    };

    void fetchMyPredictions();
  }, [isAuthenticated, match?.matchId]);

  const existingPrediction = myPredictions.find(
    (prediction) => prediction.targetSeq === (match?.currentSeq ?? 0) + 1,
  );

  const latestPrediction = [...myPredictions].sort(
    (a, b) => b.targetSeq - a.targetSeq,
  )[0];

  const handleAskAI = async (selectedQuestion?: string) => {
    if (!match) return;

    const finalQuestion = (selectedQuestion ?? question).trim();

    if (finalQuestion.length < 3) {
      setAiError("Please enter a question.");
      return;
    }

    try {
      setAiLoading(true);
      setAiError("");
      setAiAnswer("");

      const response = await API<{
        success: boolean;
        answer: string;
      }>("POST", URL_PATH.Ask, {
        matchId: match.matchId,
        question: finalQuestion,
      });

      setAiAnswer(response.answer);
      setQuestion(finalQuestion);
    } catch (error: any) {
      console.error("AI question failed:", error);

      setAiError(
        error.response?.data?.message ||
          "Unable to get an answer. Please try again.",
      );
    } finally {
      setAiLoading(false);
    }
  };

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
    if (ball.wickets > 0) {
      return {
        backgroundColor: colors.danger,
        color: colors.textLight,
      };
    }

    if (ball.runs === 6) {
      return {
        backgroundColor: colors.success,
        color: colors.textLight,
      };
    }

    if (ball.runs === 4) {
      return {
        backgroundColor: colors.info,
        color: colors.textLight,
      };
    }

    return {
      backgroundColor: colors.surfaceSecondary,
      color: colors.textPrimary,
    };
  };

  // Use inningsScores as the source of truth for each team's scoreboard,
  // matching the data model and rendering logic used on Home.ts.
  const teamAInnings = match?.inningsScores.find(
    (innings) => innings.battingTeam === "teamA",
  );
  const teamBInnings = match?.inningsScores.find(
    (innings) => innings.battingTeam === "teamB",
  );
  const currentInningsScore = match
    ? match.inningsScores.find(
        (innings) => innings.innings === match.currentInnings,
      )
    : undefined;
  const legalBalls = currentInningsScore?.legalBalls ?? 0;
  const currentRunRate =
    match && legalBalls > 0 ? match.score.runs / (legalBalls / 6) : 0;
  const runsRequired =
    match?.target !== null && match?.target !== undefined
      ? Math.max(0, match.target - (match.score?.runs ?? 0))
      : null;
  const ballsRemaining = Math.max(0, 120 - legalBalls);
  const requiredRunRate =
    runsRequired !== null && ballsRemaining > 0
      ? runsRequired / (ballsRemaining / 6)
      : null;

  if (loading) {
    return (
      <div
        className="min-h-screen"
        style={{ backgroundColor: colors.background }}
      >
        <Navbar />
        <div className="p-10 text-center text-slate-600">
          Loading match details...
        </div>
      </div>
    );
  }

  if (error || !match) {
    return (
      <div
        className="min-h-screen"
        style={{ backgroundColor: colors.background }}
      >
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
    <div
      className="min-h-screen"
      style={{ backgroundColor: colors.background }}
    >
      <Navbar />

      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <Link to="/" className="text-sm font-semibold text-blue-700">
          ← Back to Home
        </Link>


{/* Match Header */}
<section
  className="mt-6 rounded-2xl border p-4 shadow-sm sm:p-6"
  style={{
    backgroundColor: colors.surface,
    borderColor: colors.border,
  }}
>
  <div className="flex flex-wrap items-center justify-between gap-3">
    <span
      className="rounded-full px-3 py-1 text-xs font-bold"
      style={{
        backgroundColor: `${colors.live}18`,
        color: colors.live,
      }}
    >
      {match.status.toUpperCase()}
    </span>

    <span
      className="max-w-full break-words text-sm sm:text-right"
      style={{ color: colors.textSecondary }}
    >
      {match.venue}
    </span>
  </div>

  <h1
    className="mt-5 break-words text-xl font-extrabold sm:text-2xl"
    style={{ color: colors.textPrimary }}
  >
    {match.teamA.name} vs {match.teamB.name}
  </h1>

  {/* Scoreboard: both team totals come from inningsScores */}
  <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-6">
    {[{ team: match.teamA, innings: teamAInnings, key: "teamA" },
      { team: match.teamB, innings: teamBInnings, key: "teamB" }].map(
      ({ team, innings, key }) => (
        <div key={key} className="min-w-0 rounded-xl border p-3 sm:p-4" style={{ borderColor: colors.border }}>
          <p
            className="break-words text-sm font-semibold sm:text-base"
            style={{ color: colors.textSecondary }}
          >
            {team.name} ({team.shortName})
            {match.battingTeam === key && match.status === "live" && (
              <span className="ml-2 text-xs font-bold" style={{ color: colors.live }}>
                BATTING
              </span>
            )}
          </p>

          <p
            className="mt-2 whitespace-nowrap text-2xl font-extrabold sm:text-4xl"
            style={{ color: innings ? colors.primary : colors.textMuted }}
          >
            {innings ? `${innings.runs}/${innings.wickets}` : "Yet to bat"}
          </p>

          {innings && (
            <p className="mt-2 text-xs sm:text-sm" style={{ color: colors.textSecondary }}>
              Overs: {innings.overs}
              {innings.completed ? " · Innings completed" : ""}
            </p>
          )}
        </div>
      ),
    )}
  </div>

  {match.status === "live" && (
    <div className="mt-6 rounded-xl p-4" style={{ backgroundColor: colors.background }}>
      <p className="font-semibold" style={{ color: colors.textPrimary }}>
        {match.currentInnings === 1 ? "1st Innings" : "2nd Innings"}
        {" · "}
        {match.battingTeam === "teamA" ? match.teamA.name : match.teamB.name} batting
      </p>
      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm" style={{ color: colors.textSecondary }}>
        <span>CRR: {currentRunRate.toFixed(2)}</span>
        {match.target !== null && (
          <>
            <span>Target: {match.target}</span>
            <span>Need {runsRequired} runs from {ballsRemaining} balls</span>
            {requiredRunRate !== null && <span>RRR: {requiredRunRate.toFixed(2)}</span>}
          </>
        )}
      </div>
    </div>
  )}

  {match.status === "completed" && (
    <div className="mt-6 rounded-xl p-4" style={{ backgroundColor: colors.background }}>
      <p className="font-semibold" style={{ color: colors.textPrimary }}>
        {match.result || (match.winner ? `${match.winner} won the match` : "Match completed")}
      </p>
    </div>
  )}

  <div
    className="mt-6 border-t pt-4 text-sm"
    style={{ borderColor: colors.border, color: colors.textSecondary }}
  >
    Total deliveries recorded: {match.currentSeq}
  </div>
</section>


        {/* Prediction Panel */}
        <section
          className="mt-8 rounded-2xl p-6 shadow-sm"
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
          }}
        >
          <div className="flex items-center justify-between">
  <h2 className="text-lg font-bold sm:text-xl" style={{ color: colors.textPrimary }}>
  Predict the Next Ball
</h2>

            <span
              className="rounded-full px-3 py-1 text-xs font-bold"
              style={{ backgroundColor: `${colors.live}18`, color: colors.live }}
            >
              {match.status.toUpperCase()}
            </span>
          </div>

          {!isAuthenticated ? (
            <div className="mt-5 rounded-xl bg-slate-50 p-5 text-center">
              <p className="text-slate-600">
                Log in to participate in match predictions.
              </p>

              <Link
                to="/login"
                state={{ from: `/match/${match.matchId}` }}
                className="mt-3 inline-block font-bold text-blue-600 hover:underline"
              >
                Login to Predict
              </Link>
            </div>
          ) : match.status !== "live" ? (
            <p className="mt-5 text-slate-500">
              Predictions are available only during live matches.
            </p>
          ) : (
            <>
              {/* Previous Prediction */}
              {latestPrediction && (
                <div className="mt-5 rounded-xl border border-blue-200 bg-blue-50 p-3 sm:p-4">
                  <h3 className="font-bold text-blue-800">
                    Your Previous Prediction
                  </h3>

                  <p className="mt-2 text-sm text-slate-700">
                    Runs: {latestPrediction.predictedRuns} | Wicket:{" "}
                    {latestPrediction.predictedWicket ? "Yes" : "No"}
                  </p>

                  <p className="mt-2 text-sm text-blue-700">
                    {latestPrediction.isScored
                      ? `Points earned: ${latestPrediction.points}`
                      : "Waiting for prediction scoring..."}
                  </p>
                </div>
              )}

              {/* Current Delivery Prediction */}
              {existingPrediction ? (
                <div className="mt-5 rounded-xl border border-green-200 bg-green-50 p-5">
                  <h3 className="font-bold text-green-800">
                    Prediction Submitted!
                  </h3>

                  <p className="mt-2 text-sm text-slate-700">
                    Runs: {existingPrediction.predictedRuns}
                  </p>

                  <p className="text-sm text-slate-700">
                    Wicket: {existingPrediction.predictedWicket ? "Yes" : "No"}
                  </p>

                  <p className="mt-3 text-sm text-green-700">
                    Waiting for the delivery...
                  </p>
                </div>
              ) : (
                <>
                  <div className="mt-6">
                    <p className="mb-3 font-semibold text-slate-700">
                      How many runs will the next delivery score?
                    </p>

                    <div className="grid grid-cols-4 gap-3 sm:grid-cols-7">
                      {[0, 1, 2, 3, 4, 5, 6].map((runs) => (
                        <button
                          key={runs}
                          type="button"
                          onClick={() => setPredictedRuns(runs)}
                          className={`rounded-xl border py-3 font-bold transition ${
                            predictedRuns === runs
                              ? "border-blue-600 bg-blue-600 text-white"
                              : "border-slate-200 bg-white text-slate-700 hover:border-blue-400"
                          }`}
                        >
                          {runs}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-6">
                    <p className="mb-3 font-semibold text-slate-700">
                      Will the next delivery result in a wicket?
                    </p>

                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setPredictedWicket(false)}
                        className={`rounded-xl border py-3 font-semibold ${
                          !predictedWicket
                            ? "border-green-600 bg-green-600 text-white"
                            : "border-slate-200 text-slate-700"
                        }`}
                      >
                        No
                      </button>

                      <button
                        type="button"
                        onClick={() => setPredictedWicket(true)}
                        className={`rounded-xl border py-3 font-semibold ${
                          predictedWicket
                            ? "border-red-600 bg-red-600 text-white"
                            : "border-slate-200 text-slate-700"
                        }`}
                      >
                        Yes
                      </button>
                    </div>
                  </div>

                  {predictionError && (
                    <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                      {predictionError}
                    </p>
                  )}

                  {predictionMessage && (
                    <p className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-700">
                      {predictionMessage}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={handleSubmitPrediction}
                    disabled={predictionLoading || predictedRuns === null}
                    className="mt-6 w-full rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-400"
                  >
                    {predictionLoading ? "Submitting..." : "Submit Prediction"}
                  </button>

                  <p className="mt-3 text-center text-xs text-slate-500">
                    Runs prediction: 10 points · Wicket prediction: 5 points
                  </p>
                </>
              )}
            </>
          )}
        </section>


{/* Ball by Ball */}
<section
  className="mt-8 rounded-2xl p-6 shadow-sm"
  style={{
    backgroundColor: colors.surface,
    border: `1px solid ${colors.border}`,
  }}
>
  <div className="flex items-center justify-between">
    <div>
      <h2
        className="text-xl font-bold"
        style={{ color: colors.textPrimary }}
      >
        Ball-by-Ball Commentary
      </h2>

      <p className="mt-1 text-sm" style={{ color: colors.textSecondary }}>
        Live delivery updates
      </p>
    </div>

    <span
      className="rounded-full px-3 py-1 text-sm font-semibold"
      style={{
        backgroundColor: "#FEE2E2",
        color: colors.danger,
      }}
    >
      {balls.length} Deliveries
    </span>
  </div>

  {balls.length === 0 ? (
    <p className="mt-6 text-sm" style={{ color: colors.textSecondary }}>
      No deliveries recorded yet.
    </p>
  ) : (
    <div
      className="mt-6 max-h-[450px] overflow-y-auto pr-3"
      style={{
        scrollbarWidth: "thin",
        scrollbarColor: `${colors.disabled} transparent`,
      }}
    >
      <div className="space-y-4">
        {[...balls].reverse().map((ball) => (
          <div
            key={ball._id}
            className="flex gap-4 border-b pb-4"
            style={{ borderColor: colors.border }}
          >
            <div className="flex-shrink-0">
              <span
                className="flex h-10 min-w-10 items-center justify-center rounded-full px-2 font-bold"
                style={getBallStyle(ball)}
              >
                {getBallLabel(ball)}
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p
                  className="font-semibold"
                  style={{ color: colors.textPrimary }}
                >
                  Over {ball.over + 1}.{ball.ball}
                </p>

                <span
                  className="text-xs"
                  style={{ color: colors.textMuted }}
                >
                  Ball #{ball.seq}
                </span>
              </div>

              <p
                className="mt-1 text-sm"
                style={{ color: colors.textSecondary }}
              >
                {ball.batter} vs {ball.bowler}
              </p>

              <p
                className="mt-2 text-sm leading-6"
                style={{ color: colors.textPrimary }}
              >
                {ball.commentary}
              </p>

              {ball.aiCommentary && (
                <div
                  className="mt-3 rounded-lg p-3"
                  style={{ backgroundColor: "#EFF6FF" }}
                >
                  <p
                    className="text-xs font-bold"
                    style={{ color: colors.info }}
                  >
                    AI COMMENTARY
                  </p>

                  <p
                    className="mt-1 text-sm leading-6"
                    style={{ color: "#1E3A8A" }}
                  >
                    {ball.aiCommentary}
                  </p>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )}
</section>

        {/* AI Match Q&A */}
        <section
          className="mt-8 rounded-2xl p-6 shadow-sm"
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
          }}
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-100 text-xl">
              🤖
            </div>

            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Ask KrikBuzz AI
              </h2>
              <p className="text-sm text-slate-500">
                Ask questions about this cricket match.
              </p>
            </div>
          </div>

          <form
            className="mt-6 flex flex-col gap-3 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              void handleAskAI();
            }}
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g. What happened in the last few deliveries?"
              maxLength={500}
              className="min-w-0 flex-1 rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100"
            />

            <button
              type="submit"
              disabled={aiLoading || question.trim().length < 3}
              className="rounded-xl bg-purple-600 px-6 py-3 font-bold text-white hover:bg-purple-700 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {aiLoading ? "Thinking..." : "Ask AI"}
            </button>
          </form>

          <div className="mt-5">
            <p className="mb-3 text-sm font-semibold text-slate-600">
              Suggested questions
            </p>

            <div className="flex flex-wrap gap-2">
              {[
                "What happened in the last few deliveries?",
                "What is the current match score?",
                "Who are the current batter and bowler?",
                "How many wickets have fallen?",
              ].map((item) => (
                <button
                  key={item}
                  type="button"
                  disabled={aiLoading}
                  onClick={() => void handleAskAI(item)}
                  className="rounded-full border border-slate-200 px-3 py-2 text-sm text-slate-700 hover:border-purple-400 hover:bg-purple-50 disabled:opacity-50"
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          {aiError && (
            <div className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">
              {aiError}
            </div>
          )}

          {aiLoading && (
            <div className="mt-5 rounded-xl bg-purple-50 p-4 text-sm text-purple-700">
              KrikBuzz AI is analyzing the match...
            </div>
          )}

          {aiAnswer && !aiLoading && (
            <div className="mt-5 rounded-xl border border-purple-100 bg-purple-50 p-5">
              <h3 className="mb-3 font-bold text-purple-800">
                KrikBuzz AI Answer
              </h3>

              <div className="whitespace-pre-wrap text-sm leading-7 text-slate-800">
                {aiAnswer}
              </div>
            </div>
          )}
        </section>

        {match && (
          <ChatPanel matchId={match.matchId} currentSeq={match.currentSeq} />
        )}
      </main>
    </div>
  );
}
