import { toast } from "sonner"

/** Says what failed in the user's language, with the original reason below. */
export function toastError(message: string, error: unknown): void {
  toast.error(message, { description: error instanceof Error ? error.message : String(error) })
}
