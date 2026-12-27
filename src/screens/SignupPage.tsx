
import { useState, type FormEvent, type ChangeEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { signupUser } from "../common/auth";
import { useAuth } from "../context/AuthContext";
import { colors } from "../common/Colors";

export default function SignupPage() {
  const navigate = useNavigate();
  const { refreshUser } = useAuth();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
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

    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    if (formData.password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }

    try {
      setLoading(true);

      const response = await signupUser({
        name: formData.name,
        email: formData.email,
        password: formData.password,
      });

      if (response.success) {
        await refreshUser();
        navigate("/");
      }
    } catch (err: any) {
      setError(
        err.response?.data?.message || "Signup failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center p-6"
      style={{
        background: `linear-gradient(135deg, ${colors.primary}, ${colors.secondary}, #0F172A)`,
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl p-8 shadow-2xl"
        style={{
          backgroundColor: colors.surface,
          border: `1px solid ${colors.border}`,
        }}
      >
        <h1
          className="text-center text-3xl font-extrabold"
          style={{ color: colors.accent }}
        >
          KrikBuzz 🏏
        </h1>

        <h2
          className="mt-6 text-2xl font-bold"
          style={{ color: colors.textPrimary }}
        >
          Create your account
        </h2>

        <p
          className="mt-2 mb-6 text-sm"
          style={{ color: colors.textSecondary }}
        >
          Join KrikBuzz and experience cricket live.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label
              className="mb-1 block text-sm font-semibold"
              style={{ color: colors.textPrimary }}
            >
              Full Name
            </label>

            <input
              type="text"
              name="name"
              placeholder="Enter your name"
              value={formData.name}
              onChange={handleChange}
              required
              className="w-full rounded-lg border px-4 py-3 outline-none transition"
              style={{
                borderColor: colors.border,
                color: colors.textPrimary,
              }}
            />
          </div>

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
              className="w-full rounded-lg border px-4 py-3 outline-none transition"
              style={{
                borderColor: colors.border,
                color: colors.textPrimary,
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
              placeholder="Minimum 8 characters"
              value={formData.password}
              onChange={handleChange}
              required
              className="w-full rounded-lg border px-4 py-3 outline-none transition"
              style={{
                borderColor: colors.border,
                color: colors.textPrimary,
              }}
            />
          </div>

          <div>
            <label
              className="mb-1 block text-sm font-semibold"
              style={{ color: colors.textPrimary }}
            >
              Confirm Password
            </label>

            <input
              type="password"
              name="confirmPassword"
              placeholder="Confirm your password"
              value={formData.confirmPassword}
              onChange={handleChange}
              required
              className="w-full rounded-lg border px-4 py-3 outline-none transition"
              style={{
                borderColor: colors.border,
                color: colors.textPrimary,
              }}
            />
          </div>

          {error && (
            <p
              className="rounded-lg p-3 text-sm"
              style={{
                backgroundColor: "#FEF2F2",
                color: colors.danger,
              }}
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-2 rounded-lg px-4 py-3 font-bold text-white transition disabled:cursor-not-allowed disabled:opacity-60"
            style={{
              backgroundColor: loading ? colors.disabled : colors.accent,
            }}
          >
            {loading ? "Creating Account..." : "Create Account"}
          </button>
        </form>

        <p
          className="mt-6 text-center text-sm"
          style={{ color: colors.textSecondary }}
        >
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-bold hover:underline"
            style={{ color: colors.accent }}
          >
            Login
          </Link>
        </p>
      </div>
    </div>
  );
}
