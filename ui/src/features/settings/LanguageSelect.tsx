import { OptionGroup } from "@/features/settings/OptionGroup"
import { LANGUAGE_NAMES, settingsTexts } from "@/features/settings/texts"
import { updateSettings, useBrowserLanguage, useSettings, useTexts } from "@/lib/settings"

export function LanguageSelect() {
  const t = useTexts(settingsTexts)
  const { language } = useSettings()
  const browserLanguage = useBrowserLanguage()
  return (
    <OptionGroup
      title={t.language}
      value={language}
      onChange={(value) => updateSettings({ language: value })}
      options={[
        { value: "auto", label: t.browserDefault(LANGUAGE_NAMES[browserLanguage]) },
        { value: "de", label: LANGUAGE_NAMES.de },
        { value: "en", label: LANGUAGE_NAMES.en },
      ]}
    />
  )
}
