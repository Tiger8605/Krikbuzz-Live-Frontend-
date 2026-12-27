
import axios from "axios";
import type { AxiosRequestConfig, AxiosResponse } from "axios";

/* =========================================
   BASE URL CONFIGURATION
========================================= */

export const BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  "https://krikbuzz-live-backend-uhr9.onrender.com/api";

/* =========================================
   WEBSOCKET URL
========================================= */

export const WS_BASE_URL =
  import.meta.env.VITE_WS_BASE_URL ||
  "wss://krikbuzz-live-backend-uhr9.onrender.com/ws";

/* =========================================
   AXIOS INSTANCE
========================================= */

const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: {
    Accept: "application/json",
  },
});

/* =========================================
   JWT TOKEN INTERCEPTOR
========================================= */

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("krikbuzz_token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

/* =========================================
   API ENDPOINTS
========================================= */

export const URL_PATH = {

  // AUTH
  Signup: "/auth/signup",
  Login: "/auth/login",
  GetProfile: "/auth/me",

  // MATCHES
  Matches: "/matches",
  MatchById: (id: string) => `/matches/${id}`,
  MatchBalls: (id: string, since = 0) =>
    `/matches/${id}/balls?since=${since}`,

  // PREDICTIONS
  Predictions: "/predictions",
  MyPredictions: "/predictions/my",

  // LEADERBOARD
  Leaderboard: "/leaderboard",

  // CHAT
  ChatMessages: (matchId: string) => `/chat/${matchId}`,
  SendChatMessage: "/chat",

  // AI ASK
  Ask: "/ask",

} as const;

/* =========================================
   GENERIC API HELPER
========================================= */

type HttpMethod =
  | "GET"
  | "POST"
  | "PUT"
  | "PATCH"
  | "DELETE";

export default async function API<T = any>(
  method: HttpMethod,
  path: string,
  data?: unknown,
  config: AxiosRequestConfig = {}
): Promise<T> {

  const res: AxiosResponse<T> = await apiClient({
    ...config,
    method,
    url: path,
    data,
  });

  return res.data;
}

/* =========================================
   WEBSOCKET URL HELPER
========================================= */

export const getMatchWebSocketUrl = (
  matchId: string,
  since = 0
): string => {
  return `${WS_BASE_URL}?matchId=${encodeURIComponent(matchId)}&since=${since}`;
};
