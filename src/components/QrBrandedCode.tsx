import QRCode from 'react-qr-code';

const MARK_RATIO = 0.17;

export type QrAppearanceOptions = {
  fgColor?: string;
  bgColor?: string;
  showCenterLogo?: boolean;
  logoUrl?: string | null;
};

type QrBrandedCodeProps = {
  value: string;
  size: number;
  level?: 'L' | 'M' | 'Q' | 'H';
  className?: string;
  appearance?: QrAppearanceOptions | null;
};

/** QR with transparent center Q mark (level H for logo clearance). */
export function QrBrandedCode({ value, size, level = 'H', className, appearance }: QrBrandedCodeProps) {
  const mark = Math.max(16, Math.round(size * MARK_RATIO));
  const fg = appearance?.fgColor || '#101828';
  const bg = appearance?.bgColor || '#ffffff';
  const showLogo = appearance?.showCenterLogo !== false;
  const logoSrc =
    showLogo && appearance?.logoUrl ? appearance.logoUrl : showLogo ? '/logo-q.png' : null;

  return (
    <div className={className ? `relative ${className}` : 'relative'}>
      <QRCode value={value} size={size} level={level} bgColor={bg} fgColor={fg} />
      {logoSrc ? (
        <img
          src={logoSrc}
          alt=""
          width={mark}
          height={mark}
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 object-contain"
        />
      ) : null}
    </div>
  );
}
