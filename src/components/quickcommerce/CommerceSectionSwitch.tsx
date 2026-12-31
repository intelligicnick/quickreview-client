import { NavLink } from 'react-router-dom';
import { Repeat, ShoppingBag } from 'lucide-react';

const links = [
  { to: '/app/quickcommerce', label: 'Catalogue', icon: ShoppingBag },
  { to: '/app/quickcommerce/revisit', label: 'Quick Revisit', icon: Repeat },
];

export function CommerceSectionSwitch() {
  return (
    <nav className="hidden h-9 gap-0.5 rounded-lg bg-line p-[3px] md:inline-flex" aria-label="QuickPick pages">
      {links.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} end className={({ isActive }) =>
          `group inline-flex items-center gap-1.5 rounded-md px-3 text-[13px] font-semibold whitespace-nowrap ${isActive ? 'bg-white text-ink' : 'text-body hover:text-ink'}`}>
          <Icon size={15} aria-hidden className="text-muted group-aria-[current=page]:text-brand" />{label}
        </NavLink>
      ))}
    </nav>
  );
}
