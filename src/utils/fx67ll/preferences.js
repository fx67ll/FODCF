/**
 * 读取本地布尔偏好。
 * 仅在明确保存 0/false/off/no 时视为关闭，其余异常值统一回退默认值，避免缓存损坏影响业务查询。
 */
export function readBooleanPreference(key, defaultValue = true) {
  if (typeof window === "undefined" || !window.localStorage) {
    return Boolean(defaultValue);
  }
  try {
    const rawValue = window.localStorage.getItem(key);
    if (rawValue === null) {
      return Boolean(defaultValue);
    }
    const normalizedValue = String(rawValue).trim().toLowerCase();
    if (["0", "false", "off", "no"].includes(normalizedValue)) {
      return false;
    }
    if (["1", "true", "on", "yes"].includes(normalizedValue)) {
      return true;
    }
    return Boolean(defaultValue);
  } catch (error) {
    return Boolean(defaultValue);
  }
}

/** 保存本地布尔偏好；浏览器隐私模式禁用存储时静默忽略，不阻断当前页面交互。 */
export function writeBooleanPreference(key, value) {
  if (typeof window === "undefined" || !window.localStorage) {
    return false;
  }
  try {
    window.localStorage.setItem(key, value ? "1" : "0");
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * 轮询失败退避：连续失败次数越多，间隔按倍率增长，并限制最大等待时间。
 * 成功后调用方将失败次数归零，即可恢复基础周期。
 */
export function calculateBackoffDelay(baseDelayMs, consecutiveErrors, maxDelayMs, multiplier = 2) {
  const safeBaseDelay = Math.max(1, Number(baseDelayMs) || 1);
  const safeMaxDelay = Math.max(safeBaseDelay, Number(maxDelayMs) || safeBaseDelay);
  const safeMultiplier = Math.max(1, Number(multiplier) || 2);
  const errorCount = Math.max(0, Math.floor(Number(consecutiveErrors) || 0));
  if (errorCount === 0) {
    return safeBaseDelay;
  }
  const backoffDelay = safeBaseDelay * Math.pow(safeMultiplier, Math.min(errorCount, 16));
  return Math.min(safeMaxDelay, backoffDelay);
}
