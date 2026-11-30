/*
 * Dortmund 比赛结果与倍率赛果联动规则。
 * 常规赛果只决定胜平负方向；让分项还受当前让分值影响，不能按固定胜平负族硬绑定。
 */

// 基础倍率项与常规赛果一一对应，选择常规赛果时始终保留对应基础项。
export const MATCH_RESULT_BASE_ODDS = Object.freeze({
  0: "HW",
  1: "DR",
  2: "AW",
});
export const BASE_ODDS = Object.freeze(["HW", "DR", "AW"]);
export const HANDICAP_ODDS = Object.freeze(["HH", "HD", "HA"]);
export const ODDS_RESULT_ORDER = Object.freeze([
  "HW",
  "DR",
  "AW",
  "HH",
  "HD",
  "HA",
]);

const MATCH_RESULTS = Object.freeze(["0", "1", "2"]);
const NUMBER_EPSILON = 1e-8;

// 让分值必须参与判断；未加载到有效版本时返回 null，由界面保留手动选择能力。
function normalizeHandicapValue(value) {
  if (value === null || value === undefined || value === "") return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function normalizeMatchResult(value) {
  const result = String(value || "");
  return MATCH_RESULTS.includes(result) ? result : "";
}

// 整数让分才可能出现让分平局；半球、四分之一球等盘口不存在整数净胜球差。
function isWholeHandicap(value) {
  return Math.abs(value - Math.round(value)) < NUMBER_EPSILON;
}

/**
 * 按常规赛果与当前让分值计算可选择的让分赛果。
 * 例如主队 +1、常规赛果为客胜时，客队净胜一球形成让分平局，净胜两球及以上形成让分客胜，
 * 因此 HD 与 HA 都必须保留。返回全部让分项表示尚未加载让分值，不限制手动选择。
 */
export function getAvailableHandicapOdds(matchResult, handicapValue) {
  const handicap = normalizeHandicapValue(handicapValue);
  if (handicap === null) return HANDICAP_ODDS.slice();

  const result = normalizeMatchResult(matchResult);
  if (!result) {
    if (isWholeHandicap(handicap)) return HANDICAP_ODDS.slice();
    return ["HH", "HA"];
  }

  if (result === "0") {
    const tokens = ["HH"];
    if (isWholeHandicap(handicap) && handicap <= -1) tokens.push("HD");
    if (handicap < -1 - NUMBER_EPSILON) tokens.push("HA");
    return tokens;
  }

  if (result === "1") {
    if (handicap > NUMBER_EPSILON) return ["HH"];
    if (handicap < -NUMBER_EPSILON) return ["HA"];
    return ["HD"];
  }

  const tokens = [];
  if (handicap > 1 + NUMBER_EPSILON) tokens.push("HH");
  if (isWholeHandicap(handicap) && handicap >= 1) tokens.push("HD");
  tokens.push("HA");
  return tokens;
}

/**
 * 反推某个让分赛果可能对应的常规赛果，用于让分项手动选择时避免错误锁定单一方向。
 * 返回多个值时保持常规赛果不变或清空歧义选择；只有一个值时才可安全自动同步。
 */
export function getCompatibleMatchResults(oddsToken, handicapValue) {
  const token = String(oddsToken || "");
  const handicap = normalizeHandicapValue(handicapValue);
  if (handicap === null || !HANDICAP_ODDS.includes(token)) return null;

  const results = [];
  if (token === "HH") {
    results.push("0");
    if (handicap > NUMBER_EPSILON) results.push("1");
    if (handicap > 1 + NUMBER_EPSILON) results.push("2");
  } else if (token === "HD") {
    if (!isWholeHandicap(handicap)) return [];
    if (handicap <= -1) results.push("0");
    if (Math.abs(handicap) < NUMBER_EPSILON) results.push("1");
    if (handicap >= 1) results.push("2");
  } else {
    results.push("2");
    if (handicap < -NUMBER_EPSILON) results.push("1");
    if (handicap < -1 - NUMBER_EPSILON) results.push("0");
  }
  return MATCH_RESULTS.filter((result) => results.includes(result));
}

function orderOddsResult(tokens) {
  return ODDS_RESULT_ORDER.filter((token) => tokens.includes(token));
}

/**
 * 回填或切换后统一收敛草稿：基础项最多一个，让分项最多一个，并移除与当前让分值冲突的让分项。
 * 没有常规赛果时只保留手动选择的让分项，不根据旧固定映射反推常规赛果。
 */
export function normalizeMatchResultDraft(
  matchResult,
  oddsResultList,
  handicapValue
) {
  const selected = Array.from(
    new Set(
      (Array.isArray(oddsResultList) ? oddsResultList : [])
        .map((token) => String(token || ""))
        .filter((token) => ODDS_RESULT_ORDER.includes(token))
    )
  );
  let result = normalizeMatchResult(matchResult);

  if (!result) {
    const baseToken = BASE_ODDS.find((token) => selected.includes(token));
    if (baseToken) {
      result =
        Object.keys(MATCH_RESULT_BASE_ODDS).find(
          (key) => MATCH_RESULT_BASE_ODDS[key] === baseToken
        ) || "";
    }
  }

  if (result) {
    const available = getAvailableHandicapOdds(result, handicapValue);
    const manualHandicap =
      HANDICAP_ODDS.find(
        (token) => selected.includes(token) && available.includes(token)
      ) || "";
    return {
      matchResult: result,
      oddsResultList: [MATCH_RESULT_BASE_ODDS[result], manualHandicap].filter(
        Boolean
      ),
    };
  }

  const available = getAvailableHandicapOdds("", handicapValue);
  const manualHandicap =
    HANDICAP_ODDS.find(
      (token) => selected.includes(token) && available.includes(token)
    ) || "";
  return {
    matchResult: "",
    oddsResultList: manualHandicap ? [manualHandicap] : [],
  };
}

// 选择常规赛果时保留仍然兼容的手动让分项；再次点击仅取消常规赛果与基础项。
export function selectMatchResultDraft(
  matchResult,
  oddsResultList,
  nextResult,
  handicapValue
) {
  const current = normalizeMatchResult(matchResult);
  const next = normalizeMatchResult(nextResult);
  if (current && current === next) {
    // 再次点击同一赛果时先移除对应基础项，避免归一化过程按基础项反推回原赛果。
    const baseToken = MATCH_RESULT_BASE_ODDS[current];
    const remaining = (
      Array.isArray(oddsResultList) ? oddsResultList : []
    ).filter((item) => String(item || "") !== baseToken);
    return normalizeMatchResultDraft("", remaining, handicapValue);
  }
  return normalizeMatchResultDraft(next, oddsResultList, handicapValue);
}

/**
 * 手动切换倍率赛果。
 * 基础项继续同步常规赛果；让分项只在其可能对应的常规赛果唯一时自动同步，
 * 存在多个可能方向时保留人工选择，避免出现“客胜只能让分客胜”的错误锁定。
 */
export function toggleOddsResultDraft(
  matchResult,
  oddsResultList,
  token,
  handicapValue
) {
  const selected = Array.from(
    new Set(
      (Array.isArray(oddsResultList) ? oddsResultList : [])
        .map((item) => String(item || ""))
        .filter((item) => ODDS_RESULT_ORDER.includes(item))
    )
  );
  const nextToken = String(token || "");
  if (!ODDS_RESULT_ORDER.includes(nextToken)) {
    return normalizeMatchResultDraft(matchResult, selected, handicapValue);
  }

  if (selected.includes(nextToken)) {
    const remaining = selected.filter((item) => item !== nextToken);
    if (BASE_ODDS.includes(nextToken)) {
      return normalizeMatchResultDraft("", remaining, handicapValue);
    }
    return normalizeMatchResultDraft(matchResult, remaining, handicapValue);
  }

  if (BASE_ODDS.includes(nextToken)) {
    const nextResult = Object.keys(MATCH_RESULT_BASE_ODDS).find(
      (key) => MATCH_RESULT_BASE_ODDS[key] === nextToken
    );
    return normalizeMatchResultDraft(nextResult, selected, handicapValue);
  }

  const available = getAvailableHandicapOdds(matchResult, handicapValue);
  if (!available.includes(nextToken)) {
    return normalizeMatchResultDraft(matchResult, selected, handicapValue);
  }

  let nextResult = normalizeMatchResult(matchResult);
  const compatibleResults = getCompatibleMatchResults(nextToken, handicapValue);
  if (compatibleResults && compatibleResults.length === 1) {
    nextResult = compatibleResults[0];
  } else if (
    compatibleResults &&
    compatibleResults.length > 1 &&
    !compatibleResults.includes(nextResult)
  ) {
    nextResult = "";
  }

  const withoutHandicap = selected.filter(
    (item) => !HANDICAP_ODDS.includes(item)
  );
  return normalizeMatchResultDraft(
    nextResult,
    [nextToken, ...withoutHandicap],
    handicapValue
  );
}

// 统一按固定顺序拼接，保证列表展示和提交值稳定。
export function buildOddsResultValue(oddsResultList) {
  return orderOddsResult(
    (Array.isArray(oddsResultList) ? oddsResultList : [])
      .map((token) => String(token || ""))
      .filter((token) => ODDS_RESULT_ORDER.includes(token))
  ).join(",");
}
