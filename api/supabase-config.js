"use strict";

module.exports = function supabaseConfigHandler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({
      success: false,
      message: "Method not allowed."
    });
  }

  const url = (
    process.env.SUPABASE_URL ||
    "https://icauuujkpoudprqtcwxm.supabase.co"
  ).trim();

  const key = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    ""
  ).trim();

  if (!url || !key) {
    console.error("Fantasy Fairness: Supabase public configuration is missing.");

    return res.status(500).json({
      success: false,
      message: "The account service is not configured."
    });
  }

  try {
    const parsedUrl = new URL(url);

    if (
      parsedUrl.protocol !== "https:" ||
      !parsedUrl.hostname.endsWith(".supabase.co")
    ) {
      throw new Error("Invalid Supabase project URL.");
    }
  } catch (error) {
    console.error("Fantasy Fairness: invalid Supabase URL.");
    return res.status(500).json({
      success: false,
      message: "The account service configuration is invalid."
    });
  }

  return res.status(200).json({
    success: true,
    url,
    key
  });
};
