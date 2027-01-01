import { GuestPoweredBy } from '../GuestPoweredBy';

export function MenuGuestPoweredBy({ className }: { className?: string }) {
  return <GuestPoweredBy showQuickPick className={className} />;
}