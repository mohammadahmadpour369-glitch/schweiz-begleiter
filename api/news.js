export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "s-maxage=600, stale-while-revalidate=1800");

  const feeds = [
    { source: "SRF News", topic: "سوئیس", url: "https://www.srf.ch/news/bnf/rss/1646" },
    { source: "Swissinfo", topic: "بین‌الملل و قانون", url: "https://www.swissinfo.ch/eng/rss/top-stories" }
  ];

  const items = [];

  for (const feed of feeds) {
    try {
      const response = await fetch(feed.url, { headers: { "User-Agent": "SchweizBegleiter/1.0" } });
      if (!response.ok) continue;
      const xml = await response.text();
      const matches = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 6);

      for (const m of matches) {
        const block = m[1];
        const title = (block.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i)?.[1] || "").trim();
        const link = (block.match(/<link>([\s\S]*?)<\/link>/i)?.[1] || "").trim();
        const pubDate = (block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] || "").trim();
        if (title && link) {
          items.push({ title, link, pubDate, source: feed.source, topic: feed.topic });
        }
      }
    } catch {
      // ادامه با سایر منابع
    }
  }

  return res.status(200).json({
    updatedAt: new Date().toISOString(),
    items
  });
}
