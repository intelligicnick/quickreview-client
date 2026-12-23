type Props = {
  value: string;
  onChange: (value: string) => void;
  compact?: boolean;
  placeholder?: string;
  className?: string;
};

export function MenuCatalogSearch({
  value,
  onChange,
  compact = false,
  placeholder = 'Search menu…',
  className = '',
}: Props) {
  return (
    <label className={`block ${className}`.trim()}>
      <span className="sr-only">Search menu</span>
      <input
        type="search"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full rounded-xl border border-line bg-white px-3 outline-none focus:border-brand ${
          compact ? 'py-2 text-xs' : 'py-2.5 text-sm'
        }`}
      />
    </label>
  );
}