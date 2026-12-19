import type { DivePrompt, SubmitAnswerRequest, SubmitAnswerResponse } from '../types/dive';

const API_BASE_URL = 'http://localhost:5000/api/dive';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, init);
  } catch {
    throw new Error('Could not reach the dive server. Is the API running on port 5000?');
  }

  if (!response.ok) {
    let message = `Request failed (HTTP ${response.status}).`;
    try {
      const body = (await response.json()) as { message?: string; title?: string };
      message = body.message ?? body.title ?? message;
    } catch {
      // Keep the status-based message when the body is not JSON.
    }
    throw new Error(message);
  }

  return (await response.json()) as T;
}

export function getTodayDive(): Promise<DivePrompt[]> {
  return request<DivePrompt[]>('/today');
}

export function submitDiveAnswer(payload: SubmitAnswerRequest): Promise<SubmitAnswerResponse> {
  return request<SubmitAnswerResponse>('/submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}
