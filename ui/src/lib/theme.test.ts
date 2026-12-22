import { expect, it } from "vitest"

import { resolveTheme } from "@/lib/theme"

it("follows the system unless the user picked a theme", () => {
  expect(resolveTheme("auto", true)).toBe("dark")
  expect(resolveTheme("auto", false)).toBe("light")
  expect(resolveTheme("light", true)).toBe("light")
  expect(resolveTheme("dark", false)).toBe("dark")
})
