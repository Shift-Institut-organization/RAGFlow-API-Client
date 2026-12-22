import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useState } from "react"
import { describe, expect, it, vi } from "vitest"

import { Composer } from "@/features/chat/Composer"
import { makePersonaViews } from "@/test/factories"

const personas = makePersonaViews("Sandra Keller", "Martin Albrecht")
const [sandra, martin] = personas

function setup({ busy = false, accepted = true } = {}) {
  const onSend = vi.fn(async () => accepted)
  function ComposerWithRecipient() {
    const [recipient, setRecipient] = useState(sandra)
    return (
      <Composer
        personas={personas}
        recipient={recipient}
        onRecipientChange={setRecipient}
        busy={busy}
        onSend={onSend}
      />
    )
  }
  render(<ComposerWithRecipient />)
  return { onSend, user: userEvent.setup(), field: screen.getByRole("textbox") }
}

describe("Composer", () => {
  it("sends with Enter and clears the field", async () => {
    const { onSend, user, field } = setup()
    await user.type(field, "Hello{Enter}")
    expect(onSend).toHaveBeenCalledExactlyOnceWith("Hello", sandra)
    expect(field).toHaveValue("")
  })

  it("keeps the focus in the field after clicking Send", async () => {
    const { user, field } = setup()
    await user.type(field, "Hello")
    await user.click(screen.getByRole("button", { name: "Send" }))
    expect(field).toHaveFocus()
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

  it("changes who answers with the keyboard", async () => {
    const { onSend, user, field } = setup()
    expect(screen.getByText("@Sandra Keller")).toBeInTheDocument()
    await user.type(field, "@mar{Enter}")
    expect(field).toHaveValue("")
    expect(screen.getByText("@Martin Albrecht")).toBeInTheDocument()
    expect(screen.queryByText("@Sandra Keller")).not.toBeInTheDocument()
    expect(onSend).not.toHaveBeenCalled()

    await user.type(field, "agree?{Enter}")
    expect(onSend).toHaveBeenCalledExactlyOnceWith("agree?", martin)
  })

  it("moves a fully typed name in front of the message", async () => {
    const { onSend, user, field } = setup()
    await user.type(field, "@Martin Albrecht do you agree?")
    expect(field).toHaveValue(" do you agree?")
    await user.keyboard("{Enter}")
    expect(onSend).toHaveBeenCalledExactlyOnceWith("do you agree?", martin)
  })

  it("picks another suggestion with the arrow keys", async () => {
    const { user, field } = setup()
    await user.type(field, "@{ArrowDown}")
    const selected = screen.getByRole("option", { selected: true })
    expect(selected).toHaveTextContent("Martin Albrecht")
    expect(field).toHaveAttribute("aria-activedescendant", selected.id)
    await user.keyboard("{Enter}")
    expect(screen.getByText("@Martin Albrecht")).toBeInTheDocument()
  })

  it("closes the suggestions with Escape", async () => {
    const { user, field } = setup()
    await user.type(field, "@")
    expect(screen.getByRole("listbox")).toBeInTheDocument()
    await user.keyboard("{Escape}")
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument()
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

  it("opens and closes the list with the @ button, without changing the text", async () => {
    const { user, field } = setup()
    await user.type(field, "Hi")
    const button = screen.getByRole("button", { name: "Choose who answers" })
    await user.click(button)
    expect(screen.getByRole("listbox")).toBeInTheDocument()
    await user.click(button)
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument()

    await user.click(button)
    await user.click(screen.getByRole("option", { name: /Martin Albrecht/ }))
    expect(field).toHaveValue("Hi")
    expect(field).toHaveFocus()
    expect(screen.getByText("@Martin Albrecht")).toBeInTheDocument()
  })
})
