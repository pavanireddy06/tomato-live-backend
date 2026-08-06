const API_URL = import.meta.env.VITE_API_URL || "/api";

export function getToken() {
  return localStorage.getItem("food_token");
}

export function setSession(token, user) {
  localStorage.setItem("food_token", token);
  localStorage.setItem("food_user", JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem("food_token");
  localStorage.removeItem("food_user");
}

export function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("food_user"));
  } catch {
    return null;
  }
}

export async function api(path, options = {}) {
  const token = getToken();
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || "Request failed");
  }

  return data;
}
