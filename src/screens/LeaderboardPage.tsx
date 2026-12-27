
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../ui/Components/Navbar";
import API, { URL_PATH } from "../common/API";
import { colors } from "../common/Colors";

interface LeaderboardUser {
  userId: string;
  name: string;
  totalPoints: number;
  totalPredictions: number;
  rank: number;
}

interface LeaderboardResponse {
  success: boolean;
  leaderboard: LeaderboardUser[];
}

export default function LeaderboardPage() {
  const [users, setUsers] = useState<LeaderboardUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchLeaderboard = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await API<LeaderboardResponse>(
          "GET",
          URL_PATH.Leaderboard
        );

        setUsers(response.leaderboard || []);
      } catch (err) {
        console.error("Leaderboard fetch failed:", err);
        setError("Unable to load leaderboard. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    void fetchLeaderboard();
  }, []);

  return (
    <div
      className="min-h-screen"
      style={{ backgroundColor: colors.background }}
    >
      <Navbar />

      <main className="mx-auto max-w-5xl px-6 py-10">
        <Link
          to="/"
          className="text-sm font-semibold hover:underline"
          style={{ color: colors.primary }}
        >
          ← Back to Home
        </Link>

        <section className="mt-6">
          <p
            className="font-semibold uppercase tracking-wider"
            style={{ color: colors.accent }}
          >
            KrikBuzz Live
          </p>

          <h1
            className="mt-2 text-4xl font-extrabold"
            style={{ color: colors.textPrimary }}
          >
            Prediction Leaderboard
          </h1>

          <p
            className="mt-3"
            style={{ color: colors.textSecondary }}
          >
            Compete with other cricket fans and climb the rankings.
          </p>
        </section>

        {/* Leaderboard */}
        <section
          className="mt-8 overflow-hidden rounded-2xl border shadow-sm"
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
          }}
        >
          <div
            className="border-b p-5"
            style={{ borderColor: colors.border }}
          >
            <h2
              className="text-xl font-bold"
              style={{ color: colors.textPrimary }}
            >
              Top Players
            </h2>

            <p
              className="mt-1 text-sm"
              style={{ color: colors.textSecondary }}
            >
              Rankings based on prediction points.
            </p>
          </div>

          {loading && (
            <div
              className="p-10 text-center"
              style={{ color: colors.textSecondary }}
            >
              Loading leaderboard...
            </div>
          )}

          {!loading && error && (
            <div
              className="p-6 text-center"
              style={{ color: colors.danger }}
            >
              {error}
            </div>
          )}

          {!loading && !error && users.length === 0 && (
            <div className="p-10 text-center">
              <h3
                className="font-bold"
                style={{ color: colors.textPrimary }}
              >
                No rankings available yet
              </h3>

              <p
                className="mt-2 text-sm"
                style={{ color: colors.textSecondary }}
              >
                Submit predictions to become the first player on the leaderboard.
              </p>
            </div>
          )}

          {!loading && !error && users.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[550px] text-left">
                <thead
                  className="text-sm"
                  style={{
                    backgroundColor: colors.surfaceSecondary,
                    color: colors.textSecondary,
                  }}
                >
                  <tr>
                    <th className="px-5 py-4">Rank</th>
                    <th className="px-5 py-4">Player</th>
                    <th className="px-5 py-4 text-center">
                      Predictions
                    </th>
                    <th className="px-5 py-4 text-right">
                      Points
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {users.map((user) => (
                    <tr
                      key={user.userId}
                      className="border-t"
                      style={{ borderColor: colors.border }}
                    >
                      <td
                        className="px-5 py-4 font-bold"
                        style={{ color: colors.textPrimary }}
                      >
                        {user.rank === 1
                          ? "🥇"
                          : user.rank === 2
                            ? "🥈"
                            : user.rank === 3
                              ? "🥉"
                              : `#${user.rank}`}
                      </td>

                      <td
                        className="px-5 py-4 font-semibold"
                        style={{ color: colors.textPrimary }}
                      >
                        {user.name}
                      </td>

                      <td
                        className="px-5 py-4 text-center"
                        style={{ color: colors.textSecondary }}
                      >
                        {user.totalPredictions}
                      </td>

                      <td
                        className="px-5 py-4 text-right font-extrabold"
                        style={{ color: colors.primary }}
                      >
                        {user.totalPoints}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
