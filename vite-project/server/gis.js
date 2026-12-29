// GIS question interpretation shared by the local server and the Netlify function.

export function validateGisRequest(body) {
  if (
    typeof body?.question !== "string" ||
    !body.question.trim() ||
    body.question.length > 500 ||
    !Array.isArray(body.schema) ||
    body.schema.length > 30
  ) {
    throw Object.assign(new Error("Provide a question and a valid feature schema."), {
      statusCode: 400,
    });
  }

  const schema = body.schema.map((field) => {
    if (
      typeof field?.name !== "string" ||
      field.name.length > 80 ||
      !Array.isArray(field.values) ||
      field.values.length > 40 ||
      field.values.some((value) => typeof value !== "string" || value.length > 120)
    ) {
      throw Object.assign(new Error("The feature schema is invalid."), {
        statusCode: 400,
      });
    }
    return { name: field.name, values: field.values };
  });

  return { question: body.question.trim(), schema };
}

export async function interpretGisQuestion(question, schema) {
  const apiKey = process.env.LLM_API_KEY?.trim();
  if (!apiKey) return { configured: false };

  const endpoint =
    process.env.LLM_API_URL?.trim() ||
    "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
  const model = process.env.LLM_MODEL?.trim() || "gemini-3.5-flash-lite";
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(12000),
    body: JSON.stringify({
      model,
      temperature: 0,
      max_tokens: 1024, // headroom: Gemini 2.5 thinking tokens count toward this
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            'Convert the user message into JSON only: {"action":"count|filter|report|chat|unknown","field":"field name or null","value":"exact observed value or null","reply":"string or null"}. Choose field and value only from the provided schema. Use count for numeric questions, filter for requests to show/find/highlight features, report for report/export requests. Never invent field names or values. For data questions do not answer them. Use chat for greetings, small talk, thanks or general questions that are not about the survey data, and put a short, friendly reply (max 2 sentences) in reply; you are the assistant of a web GIS survey map. Set reply to null for every other action.',
        },
        {
          role: "user",
          content: JSON.stringify({ question, schema }),
        },
      ],
    }),
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(
      payload?.error?.message || "The configured LLM provider returned an error.",
    );
  }

  let intent;
  try {
    intent = JSON.parse(payload?.choices?.[0]?.message?.content ?? "");
  } catch {
    throw new Error("The LLM provider returned an invalid interpretation.");
  }

  if (!["count", "filter", "report", "chat", "unknown"].includes(intent?.action)) {
    return { configured: true, intent: { action: "unknown" } };
  }
  if (intent.action === "chat") {
    const reply = typeof intent.reply === "string" ? intent.reply.trim().slice(0, 600) : "";
    return {
      configured: true,
      intent: reply ? { action: "chat", reply } : { action: "unknown" },
    };
  }
  if (intent.field != null) {
    const field = schema.find((candidate) => candidate.name === intent.field);
    if (!field || !field.values.includes(String(intent.value))) {
      return { configured: true, intent: { action: "unknown" } };
    }
    return {
      configured: true,
      intent: { action: intent.action, field: field.name, value: String(intent.value) },
    };
  }
  return { configured: true, intent: { action: intent.action } };
}
