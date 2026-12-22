import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, it, vi } from "vitest"

import { ErrorBoundary } from "@/components/ErrorBoundary"

it("keeps the rest working and can be retried", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {})
  let broken = true
  const Area = () => {
    if (broken) throw new Error("Unexpected data")
    return <p>Chat</p>
  }
  render(
    <>
      <p>Sidebar</p>
      <ErrorBoundary>
        <Area />
      </ErrorBoundary>
    </>,
  )
  expect(screen.getByRole("alert")).toHaveTextContent("Unexpected data")
  expect(screen.getByText("Sidebar")).toBeInTheDocument()

  broken = false
  await userEvent.click(screen.getByRole("button", { name: "Try again" }))
  expect(screen.getByText("Chat")).toBeInTheDocument()
})
