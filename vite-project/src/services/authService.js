async function readJson(response) {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error || "Authentication request failed.");
  }
  return body;
}

export async function signIn(credentials) {
  const response = await fetch("/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify(credentials),
  });
  const body = await readJson(response);
  return body.employee;
}

export async function getCurrentSession() {
  const response = await fetch("/api/session", {
    credentials: "same-origin",
  });
  const body = await readJson(response);
  return body.employee;
}

export async function signOut() {
  const response = await fetch("/api/logout", {
    method: "POST",
    credentials: "same-origin",
  });
  await readJson(response);
}
