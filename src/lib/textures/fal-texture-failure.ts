import 'server-only';

// 仅用于平台明确拒绝请求，或已生成任务明确返回失败。
export class FalTextureFailedError extends Error {}
export class UnsafeTextureOutputError extends FalTextureFailedError {}
