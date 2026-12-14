// 首页视频弹窗与活动提示弹窗的协调状态。
// decided: 视频弹窗是否已决定是否弹出（异步读取配置完成）
// active: 视频弹窗当前是否正在显示
// 活动弹窗需等待视频弹窗完成决策并关闭后再出现。
let state = { decided: false, active: false };
const listeners = new Set();

export function getPromoState() {
  return state;
}

export function setPromoState(patch) {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn(state));
}

export function subscribePromo(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
