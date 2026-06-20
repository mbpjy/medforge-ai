import { NextResponse } from "next/server";

type AIStatusResponse =
  | {
      provider: "deepseek" | "mock";
      model: string;
      hasApiKey: boolean;
      status: "connected" | "mock";
    }
  | {
      provider: "deepseek" | "mock";
      model: string;
      hasApiKey: boolean;
      status: "error";
      error: {
        name: string;
        message: string;
        stack?: string;
      };
    };

const defaultModel = "deepseek-chat";

function serializeError(error: unknown) {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: process.env.NODE_ENV === "production" ? undefined : error.stack
    };
  }

  return {
    name: "UnknownError",
    message: String(error)
  };
}

export async function GET() {
  try {
    const hasApiKey = Boolean(process.env.DEEPSEEK_API_KEY?.trim());
    const response: AIStatusResponse = {
      provider: hasApiKey ? "deepseek" : "mock",
      model: process.env.DEEPSEEK_MODEL || defaultModel,
      hasApiKey,
      status: hasApiKey ? "connected" : "mock"
    };

    return NextResponse.json(response);
  } catch (error) {
    const hasApiKey = Boolean(process.env.DEEPSEEK_API_KEY?.trim());
    const response: AIStatusResponse = {
      provider: hasApiKey ? "deepseek" : "mock",
      model: process.env.DEEPSEEK_MODEL || defaultModel,
      hasApiKey,
      status: "error",
      error: serializeError(error)
    };

    return NextResponse.json(response);
  }
}
