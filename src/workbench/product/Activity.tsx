import { Icon } from '@douglas-agent/kijun'
import { ranges } from '../data'
import { Picker } from '../ui'

const choices = ranges.map((label, i) => ({ label, value: String(i) }))

export function RangePicker({ range, change }: { range: number; change: (v: number) => void }) {
  return (
    <Picker
      className="btn range-picker"
      label={`时间范围，${ranges[range]}`}
      align="right"
      options={choices}
      value={String(range)}
      onSelect={(val) => change(+val)}
      width={168}
    >
      <Icon name="CalendarDays" size={16} />
      {ranges[range]}
      <Icon name="ChevronDown" size={14} />
    </Picker>
  )
}
