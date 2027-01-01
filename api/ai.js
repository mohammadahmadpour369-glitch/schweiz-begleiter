export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Missing GEMINI_API_KEY in Vercel" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const mode = body.mode || (body.text ? "translate" : "chat");
    const sourceLang = body.sourceLang || "fa";
    const targetLang = body.targetLang || "de";
    const text = (body.text || "").toString().trim();
    const prompt = (body.prompt || body.message || "").toString().trim();
    const canton = (body.canton || "Schweiz").toString().trim();
    const history = Array.isArray(body.history) ? body.history.slice(-6) : [];

    let systemInstruction = "";
    let userContent = "";

    if (mode === "translate") {
      if (!text) return res.status(400).json({ error: "متن ترجمه خالی است." });
      systemInstruction =
        "You are a precise translator for immigrants in Switzerland. Return ONLY the translated text without extra commentary.";
      userContent = `Translate from ${sourceLang} to ${targetLang}:\n${text}`;
    } else {
      if (!prompt) return res.status(400).json({ error: "سؤال خالی است." });
      systemInstruction = `You are 'Schweiz Begleiter', a helpful, accurate assistant in Persian for life, asylum/integration steps, language learning, and rules in Switzerland (context canton: ${canton}). Keep answers structured, practical, and add a brief reminder to verify legal/cantonal details with official authorities.`;
      const historyText = history
        .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
        .join("\n");
      userContent = historyText ? `${historyText}\nUser: ${prompt}` : prompt;
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;

    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: "user", parts: [{ text: userContent }] }],
        generationConfig: { temperature: mode === "translate" ? 0.2 : 0.5 }
      })
    });

    const raw = await upstream.text();
    let data = {};
    try { data = JSON.parse(raw); } catch { data = { raw }; }

    if (!upstream.ok) {
      return res.status(upstream.status).json({
        error: data?.error?.message || "خطا از سرویس هوش مصنوعی"
      });
    }

    const outputText =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || "")
        .join("")
        .trim() || "";

    if (!outputText) {
      return res.status(502).json({ error: "پاسخ متنی از مدل دریافت نشد." });
    }

    return res.status(200).json({
      text: outputText,
      reply: outputText,
      translation: outputText,
      result: outputText
    });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "خطای داخلی سرور" });
  }
}
