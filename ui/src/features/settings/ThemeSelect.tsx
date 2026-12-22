import { OptionGroup } from "@/features/settings/OptionGroup"
import { settingsTexts } from "@/features/settings/texts"
import { updateSettings, useSettings, useTexts } from "@/lib/settings"

export function ThemeSelect() {
  const t = useTexts(settingsTexts)
  const { theme } = useSettings()
  return (
    <OptionGroup
      title={t.theme}
      value={theme}
      onChange={(value) => updateSettings({ theme: value })}
      options={[
        { value: "auto", label: t.systemDefault },
        { value: "light", label: t.light },
        { value: "dark", label: t.dark },
      ]}
    />
  )
}
