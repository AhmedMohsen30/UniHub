export async function request(url: string, method = "GET", body?: object) {
  return fetch("/api/v1" + url, {
    method,
    cache: "no-store",
    credentials: "same-origin",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
}
