import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import HomePage from "./screens/HomePage";
import SignupPage from "./screens/SignupPage";
import LoginPage from "./screens/LoginPage";
import ProtectedRoute from "./ui/Components/ProtectedRoute";
import MatchDetailsPage from "./screens/MatchDetailsPage";
import LeaderboardPage from "./screens/LeaderboardPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<HomePage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/match/:id" element={<MatchDetailsPage />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />

        {/* Protected Routes */}
        <Route element={<ProtectedRoute />}>
        <Route path="/profile" element={<h1>My Profile</h1>} />
          {/* We'll add protected pages here */}
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}