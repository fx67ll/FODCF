import request from "@/utils/common/request";

// 查询方案计划列表
export function listPlan(query) {
  return request({
    url: "/dortmund/plan/list",
    method: "get",
    params: query,
  });
}

// 查询方案计划详细
export function getPlan(planId) {
  return request({
    url: "/dortmund/plan/" + planId,
    method: "get",
  });
}

// 新增方案计划
export function addPlan(data) {
  return request({
    url: "/dortmund/plan",
    method: "post",
    data: data,
  });
}

// 修改方案计划
export function updatePlan(data) {
  return request({
    url: "/dortmund/plan",
    method: "put",
    data: data,
  });
}

// 删除方案计划
export function delPlan(planId) {
  return request({
    url: "/dortmund/plan/" + planId,
    method: "delete",
  });
}

// 查询方案计划已保存摘要
export function getPlanSummary(planId) {
  return request({
    url: "/dortmund/plan/" + planId + "/summary",
    method: "get",
  });
}

// 刷新并保存方案计划摘要
export function refreshPlanSummary(planId) {
  return request({
    url: "/dortmund/plan/" + planId + "/summary/refresh",
    method: "post",
  });
}

// 删除方案内手动补充组合的凭证图片；图片归属整条轻量组合，不按比赛明细拆分。
export function removeManualCombinationImage(planId, combinationId, imageId) {
  return request({
    url:
      "/dortmund/plan/" +
      planId +
      "/manual-combination/" +
      combinationId +
      "/image/" +
      imageId,
    method: "delete",
  });
}

// 删除尚未绑定方案的临时凭证图片；仅允许当前上传用户操作 T 状态记录。
export function removeManualCombinationTempImage(imageId) {
  return request({
    url: "/dortmund/plan/manual-combination/temp-image/" + imageId,
    method: "delete",
  });
}
