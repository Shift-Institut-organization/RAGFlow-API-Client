import { useId } from "react"

import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { LANGUAGE_NAMES, settingsTexts } from "@/features/settings/texts"
import type { LanguageSetting } from "@/lib/language"
import { updateSettings, useBrowserLanguage, useSettings, useTexts } from "@/lib/settings"

interface Option {
  value: LanguageSetting
  label: string
}

export function LanguageSelect() {
  const t = useTexts(settingsTexts)
  const { language } = useSettings()
  const browserLanguage = useBrowserLanguage()
  const id = useId()

  const options: Option[] = [
    { value: "auto", label: t.browserDefault(LANGUAGE_NAMES[browserLanguage]) },
    { value: "de", label: LANGUAGE_NAMES.de },
    { value: "en", label: LANGUAGE_NAMES.en },
  ]
  const select = (value: string) => {
    const option = options.find((o) => o.value === value)
    if (option) updateSettings({ language: option.value })
  }

  return (
    <div className="grid gap-3">
      <div id={`${id}-title`} className="text-sm font-medium">
        {t.language}
      </div>
      <RadioGroup value={language} onValueChange={select} aria-labelledby={`${id}-title`}>
        {options.map((option) => (
          <div key={option.value} className="flex items-center gap-2">
            <RadioGroupItem value={option.value} id={`${id}-${option.value}`} />
            <Label htmlFor={`${id}-${option.value}`} className="font-normal">
              {option.label}
            </Label>
          </div>
        ))}
      </RadioGroup>
    </div>
  )
}
