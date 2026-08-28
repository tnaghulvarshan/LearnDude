const Groq = require('groq-sdk');

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Central In-Memory Usage Telemetry Store
const usageTelemetryLogs = [];

/**
 * Records AI operation telemetry
 */
function recordTelemetry(entry) {
  const telemetryRecord = {
    provider: entry.provider || 'unknown',
    model: entry.model || 'unknown',
    operation: entry.operation || 'GENERAL',
    inputTokens: entry.inputTokens || 0,
    outputTokens: entry.outputTokens || 0,
    totalTokens: entry.totalTokens || (entry.inputTokens || 0) + (entry.outputTokens || 0),
    latencyMs: entry.latencyMs || 0,
    success: entry.success !== false,
    userId: entry.userId ? String(entry.userId) : null,
    documentId: entry.documentId ? String(entry.documentId) : null,
    createdAt: new Date()
  };

  usageTelemetryLogs.push(telemetryRecord);
  if (usageTelemetryLogs.length > 500) {
    usageTelemetryLogs.shift();
  }

  console.log(`[Telemetry] ${telemetryRecord.operation} via ${telemetryRecord.provider} (${telemetryRecord.model}): ${telemetryRecord.totalTokens} tokens in ${telemetryRecord.latencyMs}ms (Success: ${telemetryRecord.success})`);
}

/**
 * Returns latest telemetry logs
 */
function getTelemetryLogs(limit = 50) {
  return usageTelemetryLogs.slice(-limit);
}

/**
 * Executes a Chat Completion request with xAI Grok / Groq providers,
 * implementing exponential backoff with jitter and strict grounding (no web search).
 * 
 * @param {Object} params
 * @param {string} [params.systemPrompt]
 * @param {Array<Object>|string} params.messages - Array of { role, content } or prompt string
 * @param {boolean} [params.jsonMode=false] - Whether to enforce strict JSON output
 * @param {number} [params.temperature=0.2] - Low temperature for high grounding accuracy
 * @param {number} [params.maxTokens=2048]
 * @param {string} [params.operation='RAG_CHAT'] - 'RAG_CHAT' | 'QUIZ_GENERATION'
 * @param {string} [params.userId]
 * @param {string} [params.documentId]
 * @param {number} [params.maxRetries=3]
 * @returns {Promise<{ content: string, usage: Object }>}
 */
async function generateChatCompletion({
  systemPrompt,
  messages,
  jsonMode = false,
  temperature = 0.2,
  maxTokens = 2048,
  operation = 'RAG_CHAT',
  userId,
  documentId,
  maxRetries = 3
}) {
  const provider = (process.env.CHAT_PROVIDER || 'groq').toLowerCase();
  const startTime = Date.now();

  // Format messages array
  const formattedMessages = [];
  if (systemPrompt) {
    formattedMessages.push({ role: 'system', content: systemPrompt });
  }

  if (typeof messages === 'string') {
    formattedMessages.push({ role: 'user', content: messages });
  } else if (Array.isArray(messages)) {
    formattedMessages.push(...messages);
  }

  let attempt = 0;
  let lastError = null;

  while (attempt < maxRetries) {
    try {
      // 1. Groq Provider
      if (provider === 'groq' || (!process.env.XAI_API_KEY && process.env.GROQ_API_KEY)) {
        const apiKey = process.env.GROQ_API_KEY;
        if (!apiKey) throw new Error('GROQ_API_KEY is not defined in environment variables');

        const groq = new Groq({ apiKey });
        const model = operation === 'QUIZ_GENERATION'
          ? (process.env.GROQ_QUIZ_MODEL || 'openai/gpt-oss-120b')
          : (process.env.GROQ_CHAT_MODEL || 'openai/gpt-oss-120b');

        const options = {
          messages: formattedMessages,
          model,
          temperature,
          max_tokens: maxTokens
        };

        if (jsonMode) {
          options.response_format = { type: 'json_object' };
        }

        const completion = await groq.chat.completions.create(options);
        const latencyMs = Date.now() - startTime;
        const choice = completion.choices?.[0];
        const content = choice?.message?.content || '';
        const usage = completion.usage || {};

        recordTelemetry({
          provider: 'groq',
          model,
          operation,
          inputTokens: usage.prompt_tokens || 0,
          outputTokens: usage.completion_tokens || 0,
          totalTokens: usage.total_tokens || 0,
          latencyMs,
          success: true,
          userId,
          documentId
        });

        return { content, usage };
      }

      // 2. xAI Grok Provider (Direct REST API)
      if (provider === 'xai' || process.env.XAI_API_KEY) {
        const apiKey = process.env.XAI_API_KEY;
        const baseUrl = (process.env.XAI_BASE_URL || 'https://api.x.ai/v1').replace(/\/$/, '');
        const model = operation === 'QUIZ_GENERATION'
          ? (process.env.XAI_QUIZ_MODEL || 'grok-2-latest')
          : (process.env.XAI_CHAT_MODEL || 'grok-2-latest');

        const requestBody = {
          model,
          messages: formattedMessages,
          temperature,
          max_tokens: maxTokens
        };

        if (jsonMode) {
          requestBody.response_format = { type: 'json_object' };
        }

        const response = await fetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
          const errText = await response.text();
          throw new Error(`xAI Grok API error (${response.status}): ${errText.slice(0, 150)}`);
        }

        const data = await response.json();
        const latencyMs = Date.now() - startTime;
        const content = data.choices?.[0]?.message?.content || '';
        const usage = data.usage || {};

        recordTelemetry({
          provider: 'xai',
          model,
          operation,
          inputTokens: usage.prompt_tokens || 0,
          outputTokens: usage.completion_tokens || 0,
          totalTokens: usage.total_tokens || 0,
          latencyMs,
          success: true,
          userId,
          documentId
        });

        return { content, usage };
      }

      throw new Error(`Unknown CHAT_PROVIDER: "${provider}". Please configure GROQ_API_KEY or XAI_API_KEY.`);
    } catch (err) {
      attempt++;
      lastError = err;
      const status = err.status || 0;
      const isTransient = status === 429 || status >= 500 || err.message?.includes('timeout') || err.message?.includes('fetch failed');

      if (attempt < maxRetries && isTransient) {
        const backoffWithJitter = Math.pow(2, attempt) * 1000 + Math.random() * 500;
        console.warn(`[ChatProvider] Retrying (${attempt}/${maxRetries}) after ${Math.round(backoffWithJitter)}ms: ${err.message}`);
        await delay(backoffWithJitter);
      } else {
        break;
      }
    }
  }

  recordTelemetry({
    provider,
    model: 'unknown',
    operation,
    inputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
    latencyMs: Date.now() - startTime,
    success: false,
    userId,
    documentId
  });

  throw lastError || new Error('Chat generation failed across all provider attempts.');
}

module.exports = {
  generateChatCompletion,
  recordTelemetry,
  getTelemetryLogs
};
