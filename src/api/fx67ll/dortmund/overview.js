import request from "@/utils/common/request";

// 查询 Dortmund 总览统计、AI组合命中率、方案执行口径与最近回报组合批次。
export function getDortmundOverviewStatistics() {
  return request({
    url: "/dortmund/overview/statistics",
    method: "get",
    silentError: true,
  });
}
