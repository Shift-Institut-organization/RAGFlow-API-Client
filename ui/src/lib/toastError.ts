import { toast } from "sonner"

export const errorReason = (error: unknown): string => (error instanceof Error ? error.message : String(error))

/** Says what failed in the user's language, with the original reason below. */
export function toastError(message: string, error: unknown): void {
  toast.error(message, { description: errorReason(error) })
}
