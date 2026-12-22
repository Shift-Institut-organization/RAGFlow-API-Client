import "@testing-library/jest-dom/vitest"
import { cleanup } from "@testing-library/react"
import { toast } from "sonner"
import { afterEach } from "vitest"

import { DEFAULT_SETTINGS, updateSettings } from "@/lib/settings"

afterEach(() => {
  cleanup()
  toast.dismiss()
  window.location.hash = ""
  updateSettings(DEFAULT_SETTINGS)
  localStorage.clear()
})
