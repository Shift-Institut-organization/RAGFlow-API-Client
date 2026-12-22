import { useId } from "react"

import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

export interface Option<T extends string> {
  value: T
  label: string
}

interface OptionGroupProps<T extends string> {
  title: string
  options: Option<T>[]
  value: T
  onChange: (value: T) => void
}

/** A setting where one of a few options is chosen. */
export function OptionGroup<T extends string>({ title, options, value, onChange }: OptionGroupProps<T>) {
  const id = useId()
  const select = (next: string) => {
    const option = options.find((o) => o.value === next)
    if (option) onChange(option.value)
  }

  return (
    <div className="grid gap-3">
      <div id={`${id}-title`} className="text-sm font-medium">
        {title}
      </div>
      <RadioGroup value={value} onValueChange={select} aria-labelledby={`${id}-title`}>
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
