export interface FieldError {
  field: string;
  message: string;
}

/** An API failure, parsed from RFC 9457 Problem Details (SPEC-001 §2.10). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fieldErrors: FieldError[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }

  static async fromResponse(res: Response): Promise<ApiError> {
    try {
      const body = (await res.json()) as { code?: unknown; detail?: unknown; errors?: unknown };
      const errors = Array.isArray(body.errors) ? (body.errors as FieldError[]) : [];
      return new ApiError(
        res.status,
        typeof body.code === "string" ? body.code : "UNKNOWN",
        typeof body.detail === "string" ? body.detail : fallbackMessage(res.status),
        errors,
      );
    } catch {
      return new ApiError(res.status, "UNKNOWN", fallbackMessage(res.status));
    }
  }

  static network(): ApiError {
    return new ApiError(0, "NETWORK_ERROR", "We could not reach the server. Check your connection and try again.");
  }
}

function fallbackMessage(status: number): string {
  if (status === 429) return "Too many attempts. Please wait a minute and try again.";
  if (status >= 500) return "Something went wrong on our side. Please try again.";
  return "The request could not be completed.";
}
