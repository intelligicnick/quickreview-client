import { CalendarClock, FilePlus, IndianRupee, NotebookPen, ShoppingCart, UserPlus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { crmPath } from '../../lib/crm/paths';
import { Button, Dialog, ListRow } from '../ui';
import { useCrmActions } from './CrmActions';
import { CrmList, IconTile } from './CrmUi';

export function QuickAddSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const a = useCrmActions();
  const navigate = useNavigate();
  const items = [
    { title: 'Quotation', subtitle: 'Send a price to a customer', icon: FilePlus, run: () => a.openQuotation() },
    { title: 'Customer', subtitle: 'Name, company and phone', icon: UserPlus, run: a.openCustomer },
    { title: 'Sale', subtitle: 'Record something you sold', icon: ShoppingCart, run: () => a.openSale() },
    { title: 'Payment', subtitle: 'Money you received', icon: IndianRupee, run: () => a.openPayment() },
    { title: 'Follow-up', subtitle: 'A reminder to get in touch', icon: CalendarClock, run: () => a.openFollowUp() },
    { title: 'Note', subtitle: 'What you talked about', icon: NotebookPen, run: () => navigate(crmPath('notes/new')) },
  ];
  return (
    <div className="crm-add-sheet contents">
      <Dialog open={open} onClose={onClose} title="Add new" footer={<Button variant="secondary" onClick={onClose}>Cancel</Button>}>
        <CrmList>
          {items.map(({ title, subtitle, icon: Icon, run }) => (
            <ListRow key={title} leading={<IconTile><Icon /></IconTile>} title={title} subtitle={subtitle}
              onClick={() => { onClose(); run(); }} />
          ))}
        </CrmList>
      </Dialog>
    </div>
  );
}
