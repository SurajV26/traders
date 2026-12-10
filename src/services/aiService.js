export async function fetchAIAnalysis(
  prompt,
  context = {}
) {
  try {
    const body = {
      model:
        "claude-sonnet-4-20250514",

      max_tokens: 1000,

      messages: [
        {
          role: "user",

          content: `
You are a professional trading analyst AI.

Rules:
- Respond ONLY in valid JSON.
- No markdown.
- No explanation outside JSON.
- Keep responses concise and structured.

Prompt:
${prompt}

Context:
${JSON.stringify(context, null, 2)}
          `.trim(),
        },
      ],
    };

    const response = await fetch(
      "https://api.anthropic.com/v1/messages",
      {
        method: "POST",

        headers: {
          "Content-Type":
            "application/json",

          // IMPORTANT
          // Add your API key in .env
          "x-api-key":
            import.meta.env
              .VITE_ANTHROPIC_API_KEY,

          "anthropic-version":
            "2023-06-01",
        },

        body: JSON.stringify(body),
      }
    );

    // HANDLE FAILED RESPONSE
    if (!response.ok) {
      throw new Error(
        `API Error: ${response.status}`
      );
    }

    const data = await response.json();

    // EXTRACT TEXT
    const text =
      data.content?.find(
        (block) =>
          block.type === "text"
      )?.text || "{}";

    try {
      // CLEAN JSON RESPONSE
      const clean = text
        .replace(/```json/g, "")
        .replace(/```/g, "")
        .trim();

      return JSON.parse(clean);
    } catch (parseError) {
      console.error(
        "JSON Parse Error:",
        parseError
      );

      return {
        summary: text.slice(0, 300),

        raw: text,
      };
    }
  } catch (error) {
    console.error(
      "AI Fetch Error:",
      error
    );

    return {
      error: true,

      message:
        error.message ||
        "Failed to fetch AI analysis",
    };
  }
}

export default fetchAIAnalysis;