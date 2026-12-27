
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { colors } from "../../common/Colors";

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <nav
      className="w-full"
      style={{
        backgroundColor: colors.surface,
        borderBottom: `1px solid ${colors.border}`,
      }}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4">
        <Link
          to="/"
          className="shrink-0 text-xl font-extrabold sm:text-2xl"
          style={{ color: colors.primary }}
        >
          KrikBuzz <span style={{ color: colors.gold }}>🏏</span>
        </Link>

        <div className="flex min-w-0 items-center gap-2 sm:gap-5">
          {isAuthenticated ? (
            <>
              <span
                className="max-w-24 truncate text-xs sm:max-w-none sm:text-sm"
                style={{ color: colors.textSecondary }}
                title={user?.name}
              >
                Hi, {user?.name}
              </span>

              <button
                onClick={handleLogout}
                className="shrink-0 rounded-lg px-3 py-2 text-xs font-semibold transition-colors sm:px-4 sm:text-sm"
                style={{
                  backgroundColor: colors.primary,
                  color: colors.textLight,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor =
                    colors.primaryHover;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor =
                    colors.primary;
                }}
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="text-xs font-semibold sm:text-sm"
                style={{ color: colors.textPrimary }}
              >
                Login
              </Link>

              <Link
                to="/signup"
                className="shrink-0 rounded-lg px-3 py-2 text-xs font-semibold sm:px-4 sm:text-sm"
                style={{
                  backgroundColor: colors.primary,
                  color: colors.textLight,
                }}
              >
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
