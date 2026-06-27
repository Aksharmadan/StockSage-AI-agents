export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

export async function startResearch(
  ticker: string,
  companyName?: string
): Promise<{ session_id: string; cached: boolean }> {
  const res = await fetch(`${API_BASE}/research/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ticker, company_name: companyName }),
  });
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    throw new Error(detail.detail || `Failed to start research (${res.status})`);
  }
  return res.json();
}

export function streamUrl(sessionId: string) {
  return `${API_BASE}/research/stream/${sessionId}`;
}
