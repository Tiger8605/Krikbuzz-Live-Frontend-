
import API, { URL_PATH } from "./API";

/* =========================================
   TYPES
========================================= */

export interface User {
  id: string;
  name: string;
  email: string;
  role: "fan" | "admin";
}

export interface AuthResponse {
  success: boolean;
  message: string;
  token: string;
  user: User;
}

export interface SignupData {
  name: string;
  email: string;
  password: string;
}

export interface LoginData {
  email: string;
  password: string;
}

/* =========================================
   SIGNUP
========================================= */

export const signupUser = async (
  data: SignupData
): Promise<AuthResponse> => {
  const response = await API<AuthResponse>(
    "POST",
    URL_PATH.Signup,
    data
  );

  if (response.success && response.token) {
    localStorage.setItem("krikbuzz_token", response.token);
  }

  return response;
};

/* =========================================
   LOGIN
========================================= */

export const loginUser = async (
  data: LoginData
): Promise<AuthResponse> => {
  const response = await API<AuthResponse>(
    "POST",
    URL_PATH.Login,
    data
  );

  if (response.success && response.token) {
    localStorage.setItem("krikbuzz_token", response.token);
  }

  return response;
};

/* =========================================
   CURRENT USER
========================================= */

export interface ProfileResponse {
  success: boolean;
  user: User;
}

export const getCurrentUser = async (): Promise<ProfileResponse> => {
  return await API<ProfileResponse>(
    "GET",
    URL_PATH.GetProfile
  );
};

/* =========================================
   LOGOUT
========================================= */

export const logoutUser = (): void => {
  localStorage.removeItem("krikbuzz_token");
};
