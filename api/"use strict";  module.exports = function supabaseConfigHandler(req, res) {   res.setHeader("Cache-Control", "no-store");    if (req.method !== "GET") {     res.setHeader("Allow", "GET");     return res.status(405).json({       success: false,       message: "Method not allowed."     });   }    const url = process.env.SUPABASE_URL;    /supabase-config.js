"use strict";

module.exports = function supabaseConfigHandler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({
      success: false,
      message: "Method not allowed."
    });
  }

  const url = process.env.SUPABASE_URL;

  // These are public browser keys, never use the Secret key here.
  const publishableKey =
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY;

  if (!url || !publishableKey) {
    return res.status(500).json({
      success: false,
      message: "Supabase configuration is missing."
    });
  }

  return res.status(200).json({
    success: true,
    url: url,
    publishableKey: publishableKey
  });
};
