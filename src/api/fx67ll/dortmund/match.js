import request from "@/utils/common/request";

// 查询比赛记录列表
export function listMatch(query) {
  return request({
    url: "/dortmund/match/list",
    method: "get",
    params: query,
  });
}

// 查询比赛记录详细
export function getMatch(matchId) {
  return request({
    url: "/dortmund/match/" + matchId,
    method: "get",
  });
}

// 新增比赛记录
export function addMatch(data) {
  return request({
    url: "/dortmund/match",
    method: "post",
    data: data,
  });
}

// 修改比赛记录
export function updateMatch(data) {
  return request({
    url: "/dortmund/match",
    method: "put",
    data: data,
  });
}

// 快捷补录比赛赛果与倍率赛果；复用移动端同一服务方法，不覆盖比赛编排字段
export function updateMatchResult(data) {
  return request({
    url: "/dortmund/match/updateMatchResult",
    method: "post",
    data,
  });
}

// 删除比赛记录
export function delMatch(matchId) {
  return request({
    url: "/dortmund/match/" + matchId,
    method: "delete",
  });
}

// 导入用户在预览中确认勾选的标准化比赛 JSON；后端执行当前用户引用解析、全局唯一性校验和整批事务写入。
export function importMatchJson(matches) {
  return request({
    url: "/dortmund/match/importJson",
    method: "post",
    data: matches,
    timeout: 120000,
    repeatSubmit: false,
  });
}

// 只读校验比赛记录 JSON；返回自动采用的赛季与逐行错误，不写入任何数据。
export function validateMatchJson(matches) {
  return request({
    url: "/dortmund/match/importJson/validate",
    method: "post",
    data: matches,
    timeout: 120000,
    repeatSubmit: false,
  });
}

// 导入既有比赛的赛果与倍率记录；matchCode 唯一定位当前账号可维护的比赛，后端整批事务校验。
export function importMatchResultJson(rows) {
  return request({
    url: "/dortmund/match/importResultJson",
    method: "post",
    data: rows,
    timeout: 120000,
    repeatSubmit: false,
  });
}

// 只读校验既有比赛的赛果与倍率记录 JSON，不更新比赛、方案或组合核验状态。
export function validateMatchResultJson(rows) {
  return request({
    url: "/dortmund/match/importResultJson/validate",
    method: "post",
    data: rows,
    timeout: 120000,
    repeatSubmit: false,
  });
}
