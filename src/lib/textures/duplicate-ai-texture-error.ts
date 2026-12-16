/** 相同内容已有任务进行中，尚未创建新任务或扣分。 */
export class DuplicateAiTextureError extends Error {
  constructor(readonly taskId: string) {
    super('This input already has a generation in progress.');
  }
}
