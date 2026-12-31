import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCrm } from '../../../lib/crm/context';
import { formatInr } from '../../../lib/crm/format';
import { crmPath, customerPath } from '../../../lib/crm/paths';
import { quotationTotal } from '../../../lib/crm/store';
import { DEAL_STAGE_LABELS } from '../../../lib/crm/terminology';
import type { DealStage, QuotationLine } from '../../../lib/crm/types';
import { Button, useIsMobile } from '../../ui';
import { useCrmSubmit } from '../CrmForm';
import { SelectField } from '../CrmUi';
import { Totals } from '../QuotationPreview';
import { BuilderPage } from './BuilderPage';
import { CustomerPicker, LineItemsEditor, validateLines } from './LineItemsEditor';

const STAGES: DealStage[] = ['new', 'interested', 'quotation', 'negotiation', 'won'];

function saleTitle(lines: QuotationLine[]): string {
  if (lines.length <= 2) return lines.map((l) => l.name).join(', ');
  return `${lines[0].name} +${lines.length - 1} more`;
}

export function AddSaleForm({ presetCustomerId }: { presetCustomerId?: string }) {
  const { createSale, customerById } = useCrm();
  const navigate = useNavigate();
  const mobile = useIsMobile();
  const form = useCrmSubmit();
  const preset = presetCustomerId ? customerById(presetCustomerId) : undefined;
  const [customerId, setCustomerId] = useState(preset?.id ?? '');
  const [lines, setLines] = useState<QuotationLine[]>([]);
  const [stage, setStage] = useState<DealStage>('interested');
  const [error, setError] = useState<string | null>(null);
  const backTo = preset ? customerPath(preset.id) : crmPath('sales');

  function save() {
    const problem = validateLines(customerId, lines);
    setError(problem);
    if (problem) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    const amount = quotationTotal(lines, 0);
    void form.submit(() => {
      createSale({ customerId, title: saleTitle(lines), amount, stage });
      return () => navigate(backTo, { replace: true, state: { notice: { text: `Sale of ${formatInr(amount)} saved.` } } });
    });
  }

  return (
    <BuilderPage title="Add sale" description="Record something you sold" backTo={backTo} backLabel={preset?.name ?? 'Sales'}
      form={form} error={error} dirty={lines.length > 0}
      actions={<Button loading={form.busy} onClick={save}>{form.busy ? 'Saving…' : 'Save sale'}</Button>}
      sections={[
        <>
          {!mobile && <h2 className="text-base/[23px] font-semibold">Customer</h2>}
          <CustomerPicker value={customerId} onChange={(id) => { setCustomerId(id); setError(null); }} />
        </>,
        <LineItemsEditor allowCustom lines={lines} onChange={(next) => { setLines(next); setError(null); }} />,
        <SelectField label="Stage" className="md:max-w-60" value={stage} onChange={(e) => setStage(e.target.value as DealStage)}>
          {STAGES.map((s) => <option key={s} value={s}>{DEAL_STAGE_LABELS[s]}</option>)}
        </SelectField>,
      ]}
      summary={<Totals roomy lines={lines} />}
    />
  );
}
