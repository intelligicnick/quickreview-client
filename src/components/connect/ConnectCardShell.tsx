import { ExternalLink, Globe, Instagram, Link as LinkIcon, Mail, MapPin, MessageCircle, Phone, Repeat, UserPlus, type LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';
import { whatsAppHref } from '../../lib/crm/whatsapp';
import { formatIndianPhone } from '../../lib/format-phone';
import { initialsFromName } from '../../lib/initials';
import { safeExternalHref } from '../../lib/safe-external-url';

export type ConnectCardProfile = {
  displayName: string;
  designation: string | null;
  companyName: string | null;
  bio: string | null;
  phone: string | null;
  whatsappPhone: string | null;
  email: string | null;
  coverImageUrl: string | null;
  profileImageUrl: string | null;
};

export type ConnectCardLink = {
  id: string;
  type: string;
  label: string;
  url: string;
};

export const LINK_TYPES: Record<string, { label: string; icon: LucideIcon }> = {
  WEBSITE: { label: 'Website', icon: Globe },
  GOOGLE: { label: 'Google', icon: MapPin },
  INSTAGRAM: { label: 'Instagram', icon: Instagram },
  WHATSAPP: { label: 'WhatsApp', icon: MessageCircle },
  OTHER: { label: 'Other', icon: LinkIcon },
};

export const linkType = (type: string) => LINK_TYPES[type] ?? LINK_TYPES.OTHER;

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

export const cardSubtitle = (profile: ConnectCardProfile) =>
  [profile.designation, profile.companyName].filter(Boolean).join(' · ');

export function CardAvatar({ profile, className }: { profile: ConnectCardProfile; className: string }) {
  return profile.profileImageUrl ? (
    <img src={profile.profileImageUrl} alt="" className={cn('block shrink-0 object-cover', className)} />
  ) : (
    <span aria-hidden className={cn('flex shrink-0 items-center justify-center font-semibold text-brand-dark', className)}>
      {initialsFromName(profile.displayName || '?')}
    </span>
  );
}

type Row = { key: string; icon: LucideIcon; label: string; aria?: string; href: string | null; external?: boolean };

type Props = {
  profile: ConnectCardProfile;
  links: ConnectCardLink[];
  /** Preview in merchant editor — buttons are visual only */
  mode?: 'preview' | 'live';
  /** Tighter sizing for the desktop phone frame. */
  compact?: boolean;
  onExchange?: () => void;
  onSaveContact?: () => void;
  className?: string;
};

export function ConnectCardShell({ profile, links, mode = 'live', compact, onExchange, onSaveContact, className }: Props) {
  const live = mode === 'live';
  const Heading = live ? 'h1' : 'h3';
  const subtitle = cardSubtitle(profile);
  const phone = profile.phone?.trim();
  const whatsapp = profile.whatsappPhone?.trim();
  const email = profile.email?.trim();

  const contacts: Row[] = [];
  if (phone) contacts.push({ key: 'tel', icon: Phone, label: formatIndianPhone(phone), aria: `Call ${formatIndianPhone(phone)}`, href: telHref(phone) });
  if (whatsapp) contacts.push({ key: 'wa', icon: MessageCircle, label: 'WhatsApp', href: whatsAppHref(whatsapp), external: true });
  if (email) contacts.push({ key: 'mail', icon: Mail, label: email, aria: `Email ${email}`, href: `mailto:${email}` });
  const linkRows: Row[] = links.map((link) => ({
    key: link.id, icon: linkType(link.type).icon, label: link.label, href: safeExternalHref(link.url), external: true,
  }));

  const action = cn('inline-flex items-center justify-center gap-1.5 rounded-lg px-2 font-semibold whitespace-nowrap',
    compact ? 'h-9 flex-auto text-[13px]/5' : 'h-11 flex-1 text-sm');
  const rowClass = cn('flex items-center gap-3 px-3 py-2.5', live ? 'min-h-12 text-[15px]/[22px]' : 'text-[13px]/[19px]');

  const renderAction = (Icon: LucideIcon, label: string, colors: string, onClick?: () => void) => {
    const inner = <><Icon size={16} aria-hidden />{label}</>;
    return live
      ? <button type="button" onClick={onClick} className={cn(action, colors, 'cursor-pointer transition-colors')}>{inner}</button>
      : <span className={cn(action, colors)}>{inner}</span>;
  };

  const renderRows = (rows: Row[], isLinks?: boolean) => rows.length > 0 && (
    <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line">
      {rows.map(({ key, icon: Icon, label, aria, href, external }) => {
        const inner = (
          <>
            <Icon size={live ? 18 : 16} aria-hidden className="text-muted" />
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{label}</span>
            {isLinks && (href
              ? <ExternalLink size={14} aria-hidden className="text-muted" />
              : <span className="shrink-0 text-xs text-muted">Link unavailable</span>)}
          </>
        );
        return (
          <li key={key}>
            {live && href ? (
              <a href={href} aria-label={aria} {...(external ? { target: '_blank', rel: 'noreferrer noopener' } : {})}
                className={cn(rowClass, 'text-ink transition-colors hover:bg-paper focus-visible:-outline-offset-2')}>{inner}</a>
            ) : (
              <span className={cn(rowClass, href ? 'text-ink' : 'bg-paper text-muted')}>{inner}</span>
            )}
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className={cn('flex flex-1 flex-col bg-white', className)}>
      {profile.coverImageUrl
        ? <img src={profile.coverImageUrl} alt="" className={cn('w-full shrink-0 object-cover', compact ? 'h-[104px]' : 'aspect-[2.8/1]')} />
        : <div aria-hidden className="h-[104px] shrink-0 bg-brand/15" />}
      <div className="flex flex-1 flex-col gap-3 px-4 pb-4">
        <CardAvatar profile={profile} className="-mt-9 size-[72px] rounded-[14px] bg-white text-[26px]" />
        <div>
          <Heading className={cn('font-semibold text-ink [overflow-wrap:anywhere]', live ? 'text-[22px]/[30px]' : 'text-[19px]/7')}>
            {profile.displayName || 'Your name'}
          </Heading>
          {subtitle && <p className={cn('text-muted [overflow-wrap:anywhere]', live ? 'text-sm' : 'text-[13px]/[19px]')}>{subtitle}</p>}
        </div>
        {profile.bio && <p className={cn('whitespace-pre-line text-body [overflow-wrap:anywhere]', live ? 'text-[15px]/[22px]' : 'text-sm')}>{profile.bio}</p>}
        <div className={cn('flex', compact ? '-mx-1 gap-1.5' : 'gap-2')}>
          {renderAction(UserPlus, 'Save contact', cn('bg-brand text-white', live && 'hover:bg-brand-dark'), onSaveContact)}
          {renderAction(Repeat, 'Exchange', cn('bg-blue-50 text-brand-dark', live && 'hover:bg-brand/15'), onExchange)}
        </div>
        {renderRows(contacts)}
        {renderRows(linkRows, true)}
      </div>
      <footer className="shrink-0 border-t border-line p-3 text-center text-[11px]/4 text-muted">Powered by QuickReview</footer>
    </div>
  );
}
