import { useEffect, useState, type ReactNode } from 'react';
import { CheckCheck, Inbox, Mail, MailOpen, RefreshCw, Share2, ShieldCheck, WifiOff } from 'lucide-react';
import { cn } from '../../lib/cn';
import { loadReadMessages, saveReadMessages } from '../../lib/inbox-read';
import { Button, IconButton, MobileHeader, Segmented, useIsMobile } from '../ui';
import { Stars } from './GuestReview';
import { caption, cardClass, sectionTitle, type InboxItem } from './review-data';

/** The server has no read state, so it lives in this browser. */
function useReadMessages(locationId: string, items: InboxItem[] | null) {
  const [read, setRead] = useState(() => loadReadMessages(locationId));
  function setIsRead(id: string, value: boolean) {
    const next = (items ?? []).map((item) => item.id).filter((other) => (other === id ? value : read.includes(other)));
    setRead(next);
    saveReadMessages(locationId, next);
  }
  return { isRead: (id: string) => read.includes(id), setIsRead };
}

function when(iso: string, long = false): string {
  const date = new Date(iso);
  const now = new Date();
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((midnight(now) - midnight(date)) / 86_400_000);
  const time = date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase();
  if (days <= 0) return long ? `Today, ${time}` : time;
  if (days === 1) return long ? `Yesterday, ${time}` : 'Yesterday';
  if (long) return `${date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}, ${time}`;
  if (days < 7) return date.toLocaleDateString('en-IN', { weekday: 'short' });
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}

const text = (item: InboxItem) => item.message?.trim() || 'No message';

function State({ icon, tone, title, children, action, alert }: { icon: ReactNode; tone: string; title: string; children: string; action: ReactNode; alert?: boolean }) {
  return (
    <div className="flex min-h-[250px] flex-col items-center justify-center gap-2 p-5 text-center">
      <span aria-hidden className={`grid size-11 place-items-center rounded-lg [&>svg]:size-[22px] ${tone}`}>{icon}</span>
      <div role={alert ? 'alert' : undefined} className="flex flex-col gap-2">
        <p className={sectionTitle}>{title}</p>
        <p className="text-sm/5 text-muted">{children}</p>
      </div>
      <div className="mt-1.5">{action}</div>
    </div>
  );
}

function Message({ item, action }: { item: InboxItem; action?: ReactNode }) {
  return (
    <article className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {item.stars ? (
            <div className="flex items-center gap-2.5">
              <Stars value={item.stars} size={20} />
              <span aria-hidden className="text-sm/5 font-semibold">{item.stars} of 5</span>
            </div>
          ) : null}
          <time dateTime={item.createdAt} className={caption}>{when(item.createdAt, true)}</time>
        </div>
        {action}
      </div>
      <p className="text-base/[26px] whitespace-pre-wrap [overflow-wrap:anywhere]">{text(item)}</p>
      <p className={`flex items-center gap-2 border-t border-line pt-4 ${caption}`}>
        <ShieldCheck aria-hidden size={16} /> Private feedback is anonymous, so guests can be honest.
      </p>
    </article>
  );
}

export function ReviewInbox({
  locationId,
  items,
  failed,
  openId,
  onOpen,
  onRetry,
  onShare,
  frame,
}: {
  locationId: string;
  items: InboxItem[] | null;
  failed: boolean;
  /** Message opened on a phone. */
  openId: string | null;
  onOpen: (id: string | null) => void;
  onRetry: () => void;
  onShare: () => void;
  /** Page chrome around the list on phones. */
  frame?: (content: ReactNode) => ReactNode;
}) {
  const mobile = useIsMobile();
  const { isRead, setIsRead } = useReadMessages(locationId, items);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const unread = items?.filter((item) => !isRead(item.id)) ?? [];
  // The open message stays listed under Unread until another one is chosen.
  const visible = filter === 'all' ? items ?? [] : (items ?? []).filter((item) => !isRead(item.id) || (!mobile && item.id === selectedId));
  const current = mobile ? items?.find((item) => item.id === openId) : visible.find((item) => item.id === selectedId) ?? visible[0];

  const currentId = mobile ? current?.id : undefined;
  useEffect(() => {
    if (!currentId) return;
    setIsRead(currentId, true);
    window.scrollTo(0, 0);
    // Mark read once per opened message.
  }, [currentId]);

  if (mobile && current) {
    return (
      <div data-hide-nav>
        <MobileHeader
          title="Private feedback"
          onBack={() => onOpen(null)}
          actions={
            <IconButton variant="ghost" aria-label="Mark as unread" onClick={() => { setIsRead(current.id, false); onOpen(null); }}>
              <Mail aria-hidden />
            </IconButton>
          }
        />
        <div className="-mx-4 -mt-3 -mb-4 min-h-[calc(100dvh-56px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] bg-white p-5">
          <Message item={current} />
        </div>
      </div>
    );
  }

  let content: ReactNode;
  if (failed) {
    content = (
      <div className={cardClass}>
        <State alert icon={<WifiOff />} tone="bg-red-50 text-red-700" title="Messages didn’t load" action={<Button variant="secondary" onClick={onRetry}><RefreshCw aria-hidden /> Try again</Button>}>
          Check your connection. Nothing has been lost.
        </State>
      </div>
    );
  } else if (!items) {
    content = (
      <div role="status" aria-label="Loading messages" className={`${cardClass} flex min-h-[250px] flex-col justify-center gap-[22px] p-5`}>
        {[90, 75, 82, 64].map((width) => (
          <div key={width} aria-hidden className="flex flex-col gap-2 motion-safe:animate-pulse">
            <span className="h-3 w-[30%] rounded bg-line" />
            <span className="h-3 rounded bg-line" style={{ width: `${width}%` }} />
          </div>
        ))}
      </div>
    );
  } else if (!items.length) {
    content = (
      <div className={cardClass}>
        <State icon={<Inbox />} tone="bg-blue-50 text-brand-dark" title="No private feedback yet" action={<Button onClick={onShare}><Share2 aria-hidden /> Share your review link</Button>}>
          Messages guests send you will appear here.
        </State>
      </div>
    );
  } else {
    const tabs = (
      <Segmented
        aria-label="Filter messages"
        className="w-full [&>button]:flex-1"
        value={filter}
        onChange={(next) => {
          setFilter(next);
          setSelectedId(null);
        }}
        options={[{ id: 'all', label: `All ${items.length}` }, { id: 'unread', label: `Unread ${unread.length}` }]}
      />
    );
    const list = visible.length ? (
      <ul aria-label="Messages" className={mobile ? `${cardClass} overflow-hidden` : 'max-h-[640px] divide-y divide-line overflow-y-auto border-b border-line'}>
        {visible.map((item) => {
          const fresh = !isRead(item.id);
          const active = !mobile && item.id === current?.id;
          return (
            <li key={item.id} className="max-md:not-first:border-t max-md:border-line">
              <button
                type="button"
                aria-current={active || undefined}
                onClick={() => {
                  if (mobile) return onOpen(item.id);
                  setSelectedId(item.id);
                  setIsRead(item.id, true);
                }}
                className={cn('flex w-full cursor-pointer flex-col gap-1 px-4 py-3.5 text-left focus-visible:-outline-offset-2', active ? 'bg-blue-50' : 'bg-white hover:bg-paper')}
              >
                <span className="flex w-full items-center gap-2">
                  {item.stars ? <Stars value={item.stars} /> : null}
                  <time dateTime={item.createdAt} className="ml-auto text-xs/[17px] text-muted">{when(item.createdAt)}</time>
                  {fresh && <span role="img" aria-label="Unread" className="size-2 shrink-0 rounded-full bg-brand" />}
                </span>
                <span className={cn('line-clamp-2 text-sm/5 [overflow-wrap:anywhere]', fresh ? 'font-medium text-ink' : 'text-body')}>{text(item)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    ) : (
      <div className={mobile ? cardClass : 'flex flex-1 items-center justify-center'}>
        <State icon={<CheckCheck />} tone="bg-green-50 text-green-700" title="You’re all caught up" action={<Button variant="secondary" onClick={() => setFilter('all')}>Show all messages</Button>}>
          Every message has been read.
        </State>
      </div>
    );

    if (mobile) {
      content = <>{tabs}{list}</>;
    } else {
      const read = current && isRead(current.id);
      content = (
        <section className={`${cardClass} flex min-h-[480px] overflow-hidden`}>
          <div className={cn('flex min-w-0 flex-col', current ? 'w-[39%] min-w-[300px] shrink-0 border-r border-line' : 'flex-1')}>
            <div className="flex flex-col gap-3 border-b border-line px-4 py-3.5">
              <div>
                <h2 className={sectionTitle}>Private feedback</h2>
                <p className={caption}>Anonymous messages, sent only to you</p>
              </div>
              {tabs}
            </div>
            {list}
          </div>
          {current && (
            <div className="min-w-0 flex-1 px-7 py-6">
              <Message
                item={current}
                action={
                  <IconButton
                    aria-label={read ? 'Mark as unread' : 'Mark as read'}
                    onClick={() => {
                      setSelectedId(current.id);
                      setIsRead(current.id, !read);
                    }}
                  >
                    {read ? <Mail aria-hidden /> : <MailOpen aria-hidden />}
                  </IconButton>
                }
              />
            </div>
          )}
        </section>
      );
    }
  }

  return frame ? frame(content) : content;
}
