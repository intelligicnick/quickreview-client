import type { ChangeEvent } from 'react';
import { normalizeIndianPhoneInput } from '../../lib/format-phone';
import { Field, Switch } from '../ui';
import type { Profile } from './connect';
import { CopyIconButton, type CardShare } from './ConnectShare';
import { ImageDropZone, ImageUrlField } from './ImageUrlDropZone';

type Props = { draft: Profile; patch: (changes: Partial<Profile>) => void };

/** The field already shows +91, so hide a stored country code. */
const localPhone = (value: string | null) => (value ?? '').replace(/^\+?91[\s-]?(?=\d{5}\s?\d{5}$)/, '');

const grid = 'grid gap-4 md:grid-cols-2';
const bind = ({ draft, patch }: Props, key: keyof Profile) => ({
  value: draft[key] ?? '',
  onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => patch({ [key]: e.target.value }),
});

export function CardLinkField({ share, ...props }: Props & { share: CardShare }) {
  return (
    <div className="relative min-w-0">
      <Field label="Card link" prefix="/c/" maxLength={80} autoCapitalize="none" spellCheck={false} inputClassName="pr-12!"
        value={props.draft.slug}
        onChange={(e) => props.patch({ slug: e.target.value.replace(/\s/g, '-').toLowerCase() })} />
      <CopyIconButton share={share} className="absolute right-0.5 bottom-0.5" />
    </div>
  );
}

export function ProfileFields({ share, ...props }: Props & { share?: CardShare }) {
  return (
    <>
      <div className={grid}>
        <Field label="Display name" maxLength={120} {...bind(props, 'displayName')} />
        <Field label="Role or title" placeholder="Owner" maxLength={120} {...bind(props, 'designation')} />
        <Field label="Company" maxLength={160} {...bind(props, 'companyName')} />
        {share && <CardLinkField share={share} {...props} />}
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="connect-bio" className="text-[13px]/[18px] font-medium text-body">Bio</label>
        <textarea id="connect-bio" aria-describedby="connect-bio-count" rows={2} maxLength={160}
          className="field block min-h-16! resize-y py-2.5!" {...bind(props, 'bio')} />
        <p id="connect-bio-count" className="text-xs/[17px] text-muted">{(props.draft.bio ?? '').length} of 160 characters</p>
      </div>
    </>
  );
}

export function ContactFields({ sameWhatsapp, onSameWhatsapp, ...props }: Props & {
  sameWhatsapp: boolean;
  onSameWhatsapp: (same: boolean) => void;
}) {
  const { draft, patch } = props;
  const phoneProps = { prefix: '+91', type: 'tel', inputMode: 'numeric' as const, placeholder: '98765 43210' };
  return (
    <>
      <div className={grid}>
        <Field label="Phone" {...phoneProps} value={localPhone(draft.phone)} onChange={(e) => {
          const phone = normalizeIndianPhoneInput(e.target.value);
          patch(sameWhatsapp ? { phone, whatsappPhone: phone } : { phone });
        }} />
        <Field label="Email" type="email" placeholder="you@business.com" maxLength={254} {...bind(props, 'email')} />
      </div>
      <div>
        <Switch id="connect-same-wa" label="WhatsApp uses the same number" checked={sameWhatsapp} onChange={(same) => {
          onSameWhatsapp(same);
          if (same) patch({ whatsappPhone: draft.phone });
        }} />
      </div>
      {!sameWhatsapp && (
        <div className={grid}>
          <Field label="WhatsApp number" {...phoneProps} value={localPhone(draft.whatsappPhone)}
            onChange={(e) => patch({ whatsappPhone: normalizeIndianPhoneInput(e.target.value) })} />
        </div>
      )}
    </>
  );
}

export function PhotoFields({ draft, patch }: Props) {
  const photo = { id: 'connect-photo', label: 'Profile photo', value: draft.profileImageUrl ?? '', onChange: (profileImageUrl: string) => patch({ profileImageUrl }) };
  const cover = { id: 'connect-cover', label: 'Cover image', value: draft.coverImageUrl ?? '', onChange: (coverImageUrl: string) => patch({ coverImageUrl }) };
  return (
    <>
      <div className="flex gap-4">
        <ImageDropZone {...photo} addLabel="Add" className="w-24 shrink-0" />
        <ImageDropZone {...cover} addLabel="Add cover image" className="flex-1" />
      </div>
      <div className={grid}>
        <ImageUrlField {...photo} />
        <ImageUrlField {...cover} />
      </div>
    </>
  );
}
