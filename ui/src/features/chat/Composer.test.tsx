import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { Composer, extractMentions } from "@/features/chat/Composer"
import { makePersonaViews } from "@/test/factories"

const personas = makePersonaViews("Sandra Keller", "Martin Albrecht")

function setup({ busy = false, accepted = true } = {}) {
  const onSend = vi.fn(async () => accepted)
  render(<Composer personas={personas} activePersona="sandra_keller" busy={busy} onSend={onSend} />)
  return { onSend, user: userEvent.setup(), field: screen.getByRole("textbox") }
}

describe("extractMentions", () => {
  it("returns personas in the order they are tagged", () => {
    expect(extractMentions("@Martin Albrecht and @Sandra Keller, agree?", personas)).toEqual([
      "martin_albrecht",
      "sandra_keller",
    ])
  })

  it("ignores names without @", () => {
    expect(extractMentions("What did Sandra Keller say?", personas)).toEqual([])
  })
})

describe("Composer", () => {
  it("sends with Enter and clears the field", async () => {
    const { onSend, user, field } = setup()
    await user.type(field, "Hello{Enter}")
    expect(onSend).toHaveBeenCalledExactlyOnceWith("Hello", [])
    expect(field).toHaveValue("")
  })

  it("puts the text back if it was not accepted", async () => {
    const { user, field } = setup({ accepted: false })
    await user.type(field, "Hello{Enter}")
    expect(field).toHaveValue("Hello")
  })

  it("adds a line with Shift + Enter", async () => {
    const { onSend, user, field } = setup()
    await user.type(field, "One{Shift>}{Enter}{/Shift}Two")
    expect(field).toHaveValue("One\nTwo")
    expect(onSend).not.toHaveBeenCalled()
  })

  it("tags a persona with the keyboard", async () => {
    const { onSend, user, field } = setup()
    await user.type(field, "@mar{Enter}")
    expect(field).toHaveValue("@Martin Albrecht ")
    expect(onSend).not.toHaveBeenCalled()

    await user.type(field, "agree?{Enter}")
    expect(onSend).toHaveBeenCalledExactlyOnceWith("@Martin Albrecht agree?", ["martin_albrecht"])
  })

  it("picks another suggestion with the arrow keys", async () => {
    const { user, field } = setup()
    await user.type(field, "@{ArrowDown}{Enter}")
    expect(field).toHaveValue("@Martin Albrecht ")
  })

  it("closes the suggestions with Escape", async () => {
    const { user, field } = setup()
    await user.type(field, "@")
    expect(screen.getByText("Tag a participant")).toBeInTheDocument()
    await user.keyboard("{Escape}")
    expect(screen.queryByText("Tag a participant")).not.toBeInTheDocument()
  })

  it("does not send a message that is only a tag", async () => {
    const { onSend, user, field } = setup()
    await user.type(field, "@Martin Albrecht {Enter}")
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled()
    expect(onSend).not.toHaveBeenCalled()
  })

  it("lets you type but not send while personas answer", async () => {
    const { onSend, user, field } = setup({ busy: true })
    await user.type(field, "Hello{Enter}")
    expect(field).toHaveValue("Hello")
    expect(onSend).not.toHaveBeenCalled()
  })
})
