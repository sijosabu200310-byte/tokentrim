export type IntakeFailureKind =
  | "missing_env"
  | "timeout"
  | "http_error"
  | "invalid_json"
  | "network_error";

export interface IntakeFailure {
  reason: string;
  message: string;
}

export function mapIntakeFailure(kind: IntakeFailureKind): IntakeFailure {
  switch (kind) {
    case "missing_env":
      return { reason: "intake_disabled", message: "AI intake is unavailable right now. You can still fill out the form manually." };
    case "timeout":
      return { reason: "intake_timeout", message: "AI intake took too long. Please try again or fill out the form manually." };
    case "http_error":
      return { reason: "gemini_http_error", message: "The AI intake service is unavailable. You can still fill out the form manually." };
    case "invalid_json":
      return { reason: "intake_invalid_json", message: "The AI returned an unreadable result. Please review the form manually." };
    case "network_error":
      return { reason: "intake_network_error", message: "AI intake could not connect. You can still fill out the form manually." };
  }
}
