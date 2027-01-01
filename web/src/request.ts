export async function request(url: string, method = "GET", body?: object) {
  const multipart = body instanceof FormData;
  return fetch("/api/v1" + url, {
    method,
    cache: "no-store",
    credentials: "same-origin",
    headers: body && !multipart ? { "Content-Type": "application/json" } : undefined,
    body: multipart ? body : body ? JSON.stringify(body) : undefined,
  });
}
