export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: "Missing GEMINI_API_KEY" });

  try {
    const { text, sourceLang = "fa", targetLang = "de", prompt } = req.body || {};
    const finalPrompt =
      prompt ||
      `Translate accurately from ${sourceLang} to ${targetLang}. Return only the translation:\n${text}`;

    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: finalPrompt }] }]
        })
      }
    );

    const data = await r.json();
    if (!r.ok) {
      return res.status(r.status).json({ error: data?.error?.message || "Gemini API error" });
    }

    const parts = data?.candidates?.[0]?.content?.parts || [];
    const translation = parts
      .map((p) => (typeof p?.text === "string" ? p.text : ""))
      .join("")
      .trim();

    if (!translation) {
      return res.status(502).json({
        error: "Empty model output",
        finishReason: data?.candidates?.[0]?.finishReason || null
      });
    }

    return res.status(200).json({ translation });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
