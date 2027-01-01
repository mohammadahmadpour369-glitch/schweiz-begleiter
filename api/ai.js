const LANG_NAMES = {
  en: "English",
  de: "German",
  gsw: "Swiss German",
  fa: "Persian (Farsi)",
  fr: "French",
  it: "Italian",
  ar: "Arabic",
  tr: "Turkish",
  es: "Spanish",
  pt: "Portuguese",
  ru: "Russian",
  uk: "Ukrainian",
  zh: "Chinese",
  ja: "Japanese",
  ko: "Korean",
  hi: "Hindi",
  ur: "Urdu",
  nl: "Dutch",
  sv: "Swedish",
  pl: "Polish",
  ku: "Kurdish"
};

function toLangName(val, fallback = "English") {
  if (!val) return fallback;
  const key = String(val).trim().toLowerCase();
  return LANG_NAMES[key] || String(val).trim();
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Missing GEMINI_API_KEY in Vercel" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const {
      mode,
      text,
      prompt,
      targetLang,
      sourceLang,
      imageBase64,
      audioBase64,
      profile
    } = body;

    const parts = [];
    let finalText = (text || prompt || "").trim();

    const sourceLabel = toLangName(sourceLang, "auto-detected language");
    const targetLabel = toLangName(targetLang, "English");

    if (mode === "translate" || mode === "image_translate") {
      const instruction =
        `Translate strictly into ${targetLabel} (from ${sourceLabel}). ` +
        `Do NOT translate into English unless ${targetLabel} is English. ` +
        `Return ONLY the translated text.`;
      finalText = finalText ? `${instruction}\n\n${finalText}` : instruction;
    } else if (profile?.canton) {
      finalText = `Canton: ${profile.canton}, Level: ${profile.level || "A2"}.\n${finalText}`;
    }

    if (finalText) {
      parts.push({ text: finalText });
    }

    if (typeof imageBase64 === "string" && imageBase64.startsWith("data:")) {
      const [meta, base64Data] = imageBase64.split(",");
      const mimeType = meta.match(/data:(.*);base64/)?.[1] || "image/jpeg";
      if (base64Data) parts.push({ inlineData: { mimeType, data: base64Data } });
    }

    if (typeof audioBase64 === "string" && audioBase64.startsWith("data:")) {
      const [meta, base64Data] = audioBase64.split(",");
      const mimeType = meta.match(/data:(.*);base64/)?.[1] || "audio/webm";
      if (base64Data) parts.push({ inlineData: { mimeType, data: base64Data } });
    }

    if (!parts.length) {
      return res.status(400).json({ error: "Empty request" });
    }

    const model = "gemini-3.5-flash-lite";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts }] })
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({
        error: data?.error?.message || "Gemini API error"
      });
    }

    const reply =
      data?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim() ||
      "No response";

    return res.status(200).json({ text: reply, reply, translation: reply });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Server error" });
  }
}
