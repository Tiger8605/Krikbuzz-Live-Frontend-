
import { useState, type FormEvent, type ChangeEvent } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { loginUser } from "../common/auth";
import { useAuth } from "../context/AuthContext";
import { colors } from "../common/Colors";

export default function LoginPage() {
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const location = useLocation();

  const redirectTo = location.state?.from || "/";

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    try {
      setLoading(true);

      const response = await loginUser(formData);

      if (response.success) {
        await refreshUser();
        navigate(redirectTo, { replace: true });
      }
    } catch (err: unknown) {
      const message = (
        err as { response?: { data?: { message?: string } } }
      ).response?.data?.message;

      setError(message || "Login failed. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="flex min-h-screen items-center justify-center p-6"
      style={{
        background: `linear-gradient(135deg, ${colors.primary}, ${colors.secondary}, #0F172A)`,
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl p-8 shadow-2xl"
        style={{ backgroundColor: colors.surface }}
      >
        <h1
          className="text-center text-3xl font-extrabold"
          style={{ color: colors.gold }}
        >
          KrikBuzz 🏏
        </h1>

        <h2
          className="mt-6 text-2xl font-bold"
          style={{ color: colors.textPrimary }}
        >
          Welcome Back!
        </h2>

        <p
          className="mb-6 mt-2 text-sm"
          style={{ color: colors.textSecondary }}
        >
          Login to follow live cricket action.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label
              className="mb-1 block text-sm font-semibold"
              style={{ color: colors.textPrimary }}
            >
              Email Address
            </label>

            <input
              type="email"
              name="email"
              placeholder="Enter your email"
              value={formData.email}
              onChange={handleChange}
              required
              className="w-full rounded-lg border px-4 py-3 outline-none focus:ring-2"
              style={{
                backgroundColor: colors.surface,
                borderColor: colors.border,
                color: colors.textPrimary,
                outlineColor: colors.accent,
              }}
            />
          </div>

          <div>
            <label
              className="mb-1 block text-sm font-semibold"
              style={{ color: colors.textPrimary }}
            >
              Password
            </label>

            <input
              type="password"
              name="password"
              placeholder="Enter your password"
              value={formData.password}
              onChange={handleChange}
              required
              className="w-full rounded-lg border px-4 py-3 outline-none focus:ring-2"
              style={{
                backgroundColor: colors.surface,
                borderColor: colors.border,
                color: colors.textPrimary,
                outlineColor: colors.accent,
              }}
            />
          </div>

          {error && (
            <p
              className="rounded-lg p-3 text-sm"
              style={{
                backgroundColor: `${colors.danger}15`,
                color: colors.danger,
              }}
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-2 rounded-lg px-4 py-3 font-bold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            style={{
              backgroundColor: colors.primary,
              color: colors.textLight,
            }}
          >
            {loading ? "Logging in..." : "Login"}
          </button>
        </form>

        <p
          className="mt-6 text-center text-sm"
          style={{ color: colors.textSecondary }}
        >
          Don't have an account?{" "}
          <Link
            to="/signup"
            className="font-bold hover:underline"
            style={{ color: colors.accent }}
          >
            Sign Up
          </Link>
        </p>
      </div>
    </div>
  );
}
