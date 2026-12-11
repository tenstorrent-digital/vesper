import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { getModel } from "../data/models";
import { simulateGeneration } from "../lib/simulate";
import {
  type ChatMessage,
  countPromptTokens,
  createId,
  type SamplingParams,
} from "../lib/types";

export interface LaneContext {
  modelId: string;
  params: SamplingParams;
  systemPrompt: string;
}

export interface Lane {
  messages: ChatMessage[];
  isGenerating: boolean;
  send: (prompt: string, context: LaneContext) => void;
  /** Replaces the last reply; returns the thread as it was, for undo */
  regenerate: (context: LaneContext) => ChatMessage[] | null;
  /** Stops any generation and puts back a previous thread */
  restore: (messages: ChatMessage[]) => void;
  stop: () => void;
  clear: () => void;
  setMessages: (messages: ChatMessage[]) => void;
}

/**
 * One conversation thread against one model. Compare mode runs two lanes
 * side by side with the same prompts
 */
export function useLane(): Lane {
  const [messages, setMessagesState] = useState<ChatMessage[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const cancelRef = useRef<(() => void) | null>(null);
  // Mirrors `messages` so callbacks can read the latest value synchronously
  const messagesRef = useRef<ChatMessage[]>([]);

  useEffect(() => () => cancelRef.current?.(), []);

  const setMessages = useCallback((next: ChatMessage[]) => {
    messagesRef.current = next;
    setMessagesState(next);
  }, []);

  const updateMessage = useCallback(
    (id: string, patch: Partial<ChatMessage>) => {
      setMessages(
        messagesRef.current.map((message) =>
          message.id === id ? { ...message, ...patch } : message,
        ),
      );
    },
    [setMessages],
  );

  const generate = useCallback(
    (history: ChatMessage[], context: LaneContext) => {
      const model = getModel(context.modelId);
      const prompt = history[history.length - 1]?.content ?? "";
      const assistantId = createId();
      const assistant: ChatMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
        modelId: model.id,
        status: "waiting",
        params: {
          temperature: context.params.temperature,
          topP: context.params.topP,
          maxTokens: context.params.maxTokens,
        },
      };
      setMessages([...history, assistant]);
      setIsGenerating(true);

      cancelRef.current = simulateGeneration(
        {
          model,
          params: context.params,
          prompt,
          inputTokens: countPromptTokens(context.systemPrompt, history),
        },
        {
          onStart: () => updateMessage(assistantId, { status: "streaming" }),
          onText: (text) => updateMessage(assistantId, { content: text }),
          onDone: ({ text, finishReason, stopSequence, stats }) => {
            cancelRef.current = null;
            setIsGenerating(false);
            updateMessage(assistantId, {
              content: text,
              status: "done",
              finishReason,
              stopSequence,
              stats,
            });
          },
          onError: (error) => {
            cancelRef.current = null;
            setIsGenerating(false);
            updateMessage(assistantId, {
              status: "error",
              finishReason: "error",
              error,
            });
          },
        },
      );
    },
    [setMessages, updateMessage],
  );

  const send = useCallback(
    (prompt: string, context: LaneContext) => {
      cancelRef.current?.();
      const user: ChatMessage = {
        id: createId(),
        role: "user",
        content: prompt,
      };
      const history = [
        ...messagesRef.current.filter((message) => message.status !== "error"),
        user,
      ];
      generate(history, context);
    },
    [generate],
  );

  const regenerate = useCallback(
    (context: LaneContext) => {
      cancelRef.current?.();
      const current = messagesRef.current;
      const lastUser = current.findLastIndex(
        (message) => message.role === "user",
      );
      if (lastUser < 0) return null;
      generate(current.slice(0, lastUser + 1), context);
      return current;
    },
    [generate],
  );

  const stop = useCallback(() => cancelRef.current?.(), []);

  const clear = useCallback(() => {
    cancelRef.current?.();
    setMessages([]);
  }, [setMessages]);

  const restore = useCallback(
    (previous: ChatMessage[]) => {
      cancelRef.current?.();
      setMessages(previous);
    },
    [setMessages],
  );

  return useMemo(
    () => ({
      messages,
      isGenerating,
      send,
      regenerate,
      restore,
      stop,
      clear,
      setMessages,
    }),
    [
      messages,
      isGenerating,
      send,
      regenerate,
      restore,
      stop,
      clear,
      setMessages,
    ],
  );
}
