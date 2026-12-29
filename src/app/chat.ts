import { Injectable } from '@angular/core';

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface OrderSummary {
  idea: string;
  bodyPart: string;
  widthCm: number;
  heightCm: number;
  color: boolean;
  shading: boolean;
}

export interface SavedConversation {
  id: string;
  updatedAt: string;
  turns: ChatTurn[];
  summary: OrderSummary | null;
}

export interface ChatEvent {
  type: 'text' | 'summary' | 'error' | 'done';
  text: string | null;
  summary: OrderSummary | null;
}

/** A resposta chega em partes (SSE num POST), o que o HttpClient não entrega: aqui é `fetch`. */
@Injectable({ providedIn: 'root' })
export class Chat {
  async *ask(
    slug: string,
    messages: ChatTurn[],
    signal: AbortSignal,
    conversationId?: string,
    captchaToken?: string,
  ): AsyncGenerator<ChatEvent> {
    const response = await fetch(`/v1/public/${encodeURIComponent(slug)}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF': '1' },
      body: JSON.stringify({ messages, conversationId, captchaToken }),
      signal,
    });
    if (!response.ok || !response.body) {
      // O corpo do erro diz qual 503 é: sem modelo ou limite do dia.
      const problem = await response.json().catch(() => null);
      throw new ChatFailure(response.status, problem?.type);
    }

    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) return;
      buffer += value;
      const lines = buffer.split('\n');
      // A última linha pode ter chegado pela metade.
      buffer = lines.pop()!;
      for (const line of lines) {
        if (line.startsWith('data: ')) yield JSON.parse(line.slice(6)) as ChatEvent;
      }
    }
  }
}

export class ChatFailure extends Error {
  constructor(
    readonly status: number,
    readonly type?: string,
  ) {
    super(`chat ${status}`);
  }
}
