/**
 * =KHUMLY(prompt, [range]): ask your Khumly agent from a Google Sheets cell.
 *
 * Setup: Extensions → Apps Script → paste this file → Project Settings → Script properties →
 * add KHUMLY_API_KEY = khk_… (a key from my.khumly.com → "API and SDK", scope "chat" only).
 *
 * Answers are cached for 6 hours per (prompt, data), so recalculating the sheet does not spend credits again.
 * A custom function may run 30 seconds at most: a longer answer shows "⏳" and fills in on the next recalculation.
 */

var KHUMLY_BASE_URL = "https://agent.khumly.com/v1";
var KHUMLY_WAIT_SECONDS = 22; // stays inside the 30-second limit of a custom function
var KHUMLY_CACHE_SECONDS = 21600; // 6 hours, the most CacheService keeps
var KHUMLY_CELL_MAX = 50000; // the most characters a cell holds

/**
 * Ask your Khumly agent. The optional range is sent as CSV.
 *
 * @param {string} prompt What to ask, for example "Summarize sales for this week".
 * @param {A1:F100} range Optional: the cells the question is about.
 * @return The agent's answer.
 * @customfunction
 */
function KHUMLY(prompt, range) {
  if (!prompt) return "";
  var input = String(prompt);
  if (range !== undefined && range !== null && range !== "") input += "\n\nData (CSV):\n" + khumlyCsv_(range);

  var cache = CacheService.getScriptCache();
  var id = "khumly:" + khumlyDigest_(input);
  var hit = cache.get(id);
  if (hit !== null) return hit;

  // An earlier call ran past the time limit: is its answer ready now?
  var pending = cache.get(id + ":pending");
  if (pending !== null) {
    var p = JSON.parse(pending);
    var later = khumlyFollowUp_(p.session_id);
    if (later === null) return "⏳ Still working… (recalculate in a minute)";
    khumlyRemember_(cache, id, later);
    cache.remove(id + ":pending");
    return later;
  }

  // One session per question, so a late answer can be found again.
  var session = khumlyCall_("post", "/sessions", { title: "Google Sheets: " + input.slice(0, 60) }).session;
  var res = khumlyFetch_("post", "/sessions/" + encodeURIComponent(session.id) + "/messages", { content: input, wait: KHUMLY_WAIT_SECONDS });
  if (res.code === 504) {
    cache.put(id + ":pending", JSON.stringify({ session_id: session.id }), KHUMLY_CACHE_SECONDS);
    return "⏳ Still working… (recalculate in a minute)";
  }
  var body = khumlyCheck_(res);
  if (body.state === "failed") return "⚠️ " + (body.error || "the agent could not answer");
  var text = String(body.output_text || "").slice(0, KHUMLY_CELL_MAX);
  khumlyRemember_(cache, id, text);
  return text;
}

/** CacheService keeps at most 100 KB a value: a longer answer is simply not cached. */
function khumlyRemember_(cache, id, text) {
  try {
    cache.put(id, text, KHUMLY_CACHE_SECONDS);
  } catch (e) {
    // too big to cache
  }
}

/** The answer of a session's finished turn (its last assistant text), or null while it still runs. */
function khumlyFollowUp_(sessionId) {
  var events = khumlyCall_("get", "/sessions/" + encodeURIComponent(sessionId) + "/events?limit=1000").events || [];
  var answer = null;
  var ended = false;
  for (var i = 0; i < events.length; i++) {
    var e = events[i];
    if (e.kind === "turn/start") {
      ended = false;
      answer = null;
    }
    if (e.kind === "assistant/message") {
      var text = khumlyText_(e.body);
      if (text) answer = text;
    }
    if (e.kind === "turn/end") ended = true;
  }
  if (!ended) return null;
  return String(answer || "").slice(0, KHUMLY_CELL_MAX);
}

function khumlyText_(body) {
  var content = body && body.data && body.data.message && body.data.message.content;
  if (!content || !content.length) return "";
  var out = "";
  for (var i = 0; i < content.length; i++) if (content[i].type === "text") out += content[i].text;
  return out;
}

function khumlyKey_() {
  var key = PropertiesService.getScriptProperties().getProperty("KHUMLY_API_KEY");
  if (!key) throw new Error("Add the script property KHUMLY_API_KEY (Apps Script → Project Settings → Script properties)");
  return key.trim();
}

function khumlyFetch_(method, path, payload) {
  var options = {
    method: method,
    headers: { Authorization: "Bearer " + khumlyKey_(), Accept: "application/json" },
    muteHttpExceptions: true,
  };
  if (payload !== undefined) {
    options.contentType = "application/json";
    options.payload = JSON.stringify(payload);
  }
  for (var attempt = 0; ; attempt++) {
    var res = UrlFetchApp.fetch(KHUMLY_BASE_URL + path, options);
    var code = res.getResponseCode();
    // 429 / 503: wait a moment and try once more (a custom function has little time).
    if ((code === 429 || code === 503) && attempt < 1) {
      var after = Number(res.getHeaders()["Retry-After"] || res.getHeaders()["retry-after"] || 2);
      Utilities.sleep(Math.min(5, after) * 1000);
      continue;
    }
    return { code: code, text: res.getContentText("UTF-8") };
  }
}

function khumlyCheck_(res) {
  var body = {};
  try {
    body = res.text ? JSON.parse(res.text) : {};
  } catch (e) {
    body = {};
  }
  if (res.code >= 200 && res.code < 300) return body;
  var err = body.error || {};
  throw new Error("Khumly " + res.code + " " + (err.code || "") + ": " + (err.message || res.text.slice(0, 200)));
}

function khumlyCall_(method, path, payload) {
  return khumlyCheck_(khumlyFetch_(method, path, payload));
}

function khumlyCsv_(range) {
  var rows = Array.isArray(range) ? range : [[range]];
  return rows
    .filter(function (row) {
      return row.some(function (v) {
        return v !== "" && v !== null;
      });
    })
    .map(function (row) {
      return row
        .map(function (v) {
          var s = v instanceof Date ? Utilities.formatDate(v, Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm") : String(v);
          return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
        })
        .join(",");
    })
    .join("\n");
}

function khumlyDigest_(text) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8);
  return Utilities.base64EncodeWebSafe(bytes);
}

/** Run once from the editor to check the key: View → Logs shows who it acts for. */
function khumlyCheckKey() {
  var me = khumlyCall_("get", "/me");
  Logger.log("Key '%s' for user %s, scopes %s, agent %s", me.key.name, me.user_id, me.key.scopes.join(", "), me.brain);
}
