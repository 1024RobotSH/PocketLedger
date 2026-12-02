const PRESET_EMOJIS = [
  '💼', '💰', '💵', '🪙', '📈', '📉', '📊', '🏆', '🎁', '🧧',
  '📣', '📢', '✒️', '✍️', '📝', '📚', '💎', '📦', '🤝', '⭐',
  '🌟', '🏠', '🍜', '🚕', '🛒', '⚡', '📱', '💊', '🎮', '✈️',
  '🧩', '🛠️', '🌱', '🎨', '🎧', '🧾', '🔖', '❤️', '🙌', '✅',
]

interface EmojiPickerProps {
  value: string
  onChange: (emoji: string) => void
}

function EmojiPicker({ value, onChange }: EmojiPickerProps) {
  return (
    <div className="emoji-picker" role="group" aria-label="选择图标表情">
      {PRESET_EMOJIS.map((emoji) => (
        <button
          aria-label={`选择图标 ${emoji}`}
          aria-pressed={value === emoji}
          className={`emoji-option${value === emoji ? ' is-selected' : ''}`}
          key={emoji}
          onClick={() => onChange(emoji)}
          type="button"
        >
          {emoji}
        </button>
      ))}
    </div>
  )
}

export default EmojiPicker
