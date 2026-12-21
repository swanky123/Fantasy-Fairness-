
"use strict";

const GITHUB_API =
  "https://api.github.com/repos/nflverse/nflverse-data/releases/tags/";

const CACHE_MS = 0;
const FETCH_TIMEOUT_MS = 30000;
const MAX_CSV_BYTES = 80 * 1024 * 1024;

const cache = new Map();

async function fetchText(url, sourceName) {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    FETCH_TIMEOUT_MS
  );

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: "application/vnd.github+json, text/csv, text/plain"
      }
    });

    if (!response.ok) {
      throw new Error(
        `${sourceName} returned HTTP ${response.status}.`
      );
    }

    const length = Number(
      response.headers.get("content-length") || 0
    );

    if (length > MAX_CSV_BYTES) {
      throw new Error(`${sourceName} is too large.`);
    }

    const body = await response.text();

    if (!body || body.length > MAX_CSV_BYTES) {
      throw new Error(`${sourceName} is empty or too large.`);
    }

    return body;
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error(`${sourceName} timed out.`);
    }

    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function getReleaseAsset(tag, filename) {
  const releaseText = await fetchText(
    `${GITHUB_API}${tag}`,
    `GitHub release lookup (${tag})`
  );

  let release;

  try {
    release = JSON.parse(releaseText);
  } catch {
    throw new Error(
      `Invalid GitHub release information for ${tag}.`
    );
  }

  const asset = (release.assets || []).find(
    item => item.name === filename
  );

  if (!asset || !asset.browser_download_url) {
    throw new Error(
      `File ${filename} was not found in release ${tag}.`
    );
  }

  return asset.browser_download_url;
}

async function downloadCSV(tag, filename) {
  const url = await getReleaseAsset(tag, filename);

  return fetchText(url, filename);
}

function parseCSV(input) {
  const rows = [];
  let row = [];
  let value = "";
  let quoted = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];

    if (ch === '"' && quoted && input[i + 1] === '"') {
      value += '"';
      i++;
    } else if (ch === '"') {
      quoted = !quoted;
    } else if (ch === "," && !quoted) {
      row.push(value);
      value = "";
    } else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && input[i + 1] === "\n") i++;

      row.push(value);

      if (row.some(cell => cell.trim() !== "")) {
        rows.push(row);
      }

      row = [];
      value = "";
    } else {
      value += ch;
    }
  }

  row.push(value);

  if (row.some(cell => cell.trim() !== "")) {
    rows.push(row);
  }

  if (!rows.length) return [];

  const headers = rows.shift().map(header =>
    header.trim().replace(/^\uFEFF/, "")
  );

  return rows.map(cells => {
    const item = {};

    headers.forEach((header, index) => {
      item[header] = (cells[index] || "").trim();
    });

    return item;
  });
}

function n(row, key) {
  const value = Number(row[key]);
  return Number.isFinite(value) ? value : 0;
}

function firstNumber(row, keys) {
  for (const key of keys) {
    if (
      row[key] !== undefined &&
      row[key] !== ""
    ) {
      return n(row, key);
    }
  }

  return 0;
}

function scorePlayer(row, receptionPoints) {
  return (
    n(row, "passing_yards") * 0.04 +
    n(row, "passing_tds") * 4 -
    n(row, "passing_interceptions") * 2 +
    (
      n(row, "passing_2pt_conversions") +
      n(row, "rushing_2pt_conversions") +
      n(row, "receiving_2pt_conversions")
    ) * 2 +
    n(row, "rushing_yards") * 0.1 +
    n(row, "rushing_tds") * 6 +
    n(row, "receiving_yards") * 0.1 +
    n(row, "receiving_tds") * 6 +
    n(row, "receptions") * receptionPoints -
    (
      n(row, "sack_fumbles_lost") +
      n(row, "rushing_fumbles_lost") +
      n(row, "receiving_fumbles_lost")
    ) * 2 +
    n(row, "special_teams_tds") * 6 +
    n(row, "fg_made") * 3 +
    n(row, "pat_made")
  );
}

function scoreDefense(stats, pointsAllowed) {
  const allowed = Math.max(0, pointsAllowed);

  const pointsAllowedScore =
    allowed === 0 ? 10 :
    allowed <= 6 ? 7 :
    allowed <= 13 ? 4 :
    allowed <= 20 ? 1 :
    allowed <= 27 ? 0 :
    allowed <= 34 ? -1 : -4;

  return (
    pointsAllowedScore +
    stats.sacks +
    stats.interceptions * 2 +
    stats.fumbleRecoveries * 2 +
    stats.touchdowns * 6 +
    stats.safeties * 2 +
    stats.blocks * 2
  );
}

async function loadSeason(season) {
  const cached = cache.get(season);

  if (cached && Date.now() - cached.at < CACHE_MS) {
    return cached.data;
  }

  const [playerCsv, scheduleCsv, teamCsv] =
    await Promise.all([
      downloadCSV(
        "stats_player",
        `stats_player_week_${season}.csv`
      ),
      downloadCSV(
        "schedules",
        "games.csv"
      ),
      downloadCSV(
        "stats_team",
        `stats_team_week_${season}.csv`
      )
    ]);

  const playerRows = parseCSV(playerCsv);
  const scheduleRows = parseCSV(scheduleCsv);
  const teamRows = parseCSV(teamCsv);

  if (!playerRows.length) {
    throw new Error("Weekly player statistics are empty.");
  }

  if (!teamRows.length) {
    throw new Error("Weekly team statistics are empty.");
  }

  const games = new Map();

  scheduleRows.forEach(game => {
    if (Number(game.season) !== season) return;
    if (String(game.game_type || "REG") !== "REG") return;
    if (!game.week) return;

    if (game.home_score === "" || game.away_score === "") {
      return;
    }

    games.set(
      `${game.week}:${game.home_team}`,
      n(game, "away_score")
    );

    games.set(
      `${game.week}:${game.away_team}`,
      n(game, "home_score")
    );
  });

  const weekly = new Map();

  playerRows.forEach(row => {
    if (Number(row.season) !== season) return;
    if (Number(row.week) < 1) return;
    if (String(row.season_type || "REG") !== "REG") return;

    const week = Number(row.week);
    const id = String(row.player_id || "").trim();

    const team = String(
      row.team || row.recent_team || ""
    ).trim().toUpperCase();

    if (!id) return;

    const key = `${week}:${id}`;

    weekly.set(key, {
      player_id: id,
      week,
      name:
        row.player_display_name ||
        row.player_name ||
        "Unknown player",
      position: row.position || "",
      team,
      standard: Number(scorePlayer(row, 0).toFixed(2)),
      half_ppr: Number(scorePlayer(row, 0.5).toFixed(2)),
      full_ppr: Number(scorePlayer(row, 1).toFixed(2))
    });
  });

  const teamStats = new Map();

  teamRows.forEach(row => {
    if (Number(row.season) !== season) return;
    if (Number(row.week) < 1) return;
    if (String(row.season_type || "REG") !== "REG") return;

    const team = String(row.team || "")
      .trim()
      .toUpperCase();

    if (!team) return;

    const week = Number(row.week);
    const key = `${week}:${team}`;

    teamStats.set(key, {
      team,
      week,
      sacks: firstNumber(row, ["def_sacks", "sacks"]),
      interceptions: firstNumber(
        row,
        ["def_interceptions", "interceptions"]
      ),
      fumbleRecoveries: firstNumber(
        row,
        ["fumble_recovery_opp", "def_fumble_recovery_opp"]
      ),
      touchdowns:
        firstNumber(row, ["def_tds"]) +
        firstNumber(row, ["special_teams_tds"]),
      safeties: firstNumber(
        row,
        ["def_safeties", "def_safety"]
      ),
      blocks:
        firstNumber(row, ["def_punt_blocks"]) +
        firstNumber(row, ["def_fg_blocks"]) +
        firstNumber(row, ["def_pat_blocks"])
    });
  });

  const defenseOutput = [];

  games.forEach((pointsAllowed, key) => {
    const [weekText, team] = key.split(":");

    const stats = teamStats.get(key) || {
      team,
      week: Number(weekText),
      sacks: 0,
      interceptions: 0,
      fumbleRecoveries: 0,
      touchdowns: 0,
      safeties: 0,
      blocks: 0
    };

    const score = Number(
      scoreDefense(stats, pointsAllowed).toFixed(2)
    );

    defenseOutput.push({
      player_id: `DST-${team}`,
      name: `${team} D/ST`,
      position: "D/ST",
      team,
      week: stats.week,
      points_allowed: pointsAllowed,
      standard: score,
      half_ppr: score,
      full_ppr: score
    });
  });

  const data = {
    season,
    updatedAt: new Date().toISOString(),
    stats: Array.from(weekly.values()),
    defenses: defenseOutput
  };

  cache.set(season, {
    at: Date.now(),
    data
  });

  return data;
}

module.exports = async function statsHandler(req, res) {
  res.setHeader(
    "Cache-Control",
    "no-store, no-cache, must-revalidate"
  );

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");

    return res.status(405).json({
      success: false,
      message: "Method not allowed."
    });
  }

  const url = new URL(
    req.url || "/",
    "http://localhost"
  );

  const currentYear = new Date().getUTCFullYear();

  const defaultSeason =
    new Date().getUTCMonth() < 2
      ? currentYear - 1
      : currentYear;

  const season = Number(
    url.searchParams.get("season") || defaultSeason
  );

  const week = Number(
    url.searchParams.get("week") || 1
  );

  if (
    !Number.isInteger(season) ||
    season < 2001 ||
    season > currentYear ||
    !Number.isInteger(week) ||
    week < 1 ||
    week > 18
  ) {
    return res.status(400).json({
      success: false,
      message: "Choose a valid NFL season and regular-season week."
    });
  }

  try {
    const data = await loadSeason(season);

    const stats = data.stats.filter(
      row => row.week === week
    );

    const defenses = data.defenses.filter(
      row => row.week === week
    );

    return res.status(200).json({
      success: true,
      source: "nflverse",
      season,
      week,
      updatedAt: data.updatedAt,
      playerCount: stats.length,
      defenseCount: defenses.length,
      stats,
      defenses
    });
  } catch (error) {
    console.error(
      "Fantasy Fairness weekly stats error:",
      error.message
    );

    return res.status(502).json({
      success: false,
      message: error.message
    });
  }
};
