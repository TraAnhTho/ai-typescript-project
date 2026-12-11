// AI の答えが、docs/requirements.md と docs/design.md の決まりに合わないときに投げる。
// ルートでは 502（決まった文）にする。本当の内容はサーバーのログにだけ残す。
export class AiOutputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiOutputError";
  }
}
