import { Link } from 'react-router-dom';
import { useCrm } from '../../lib/crm/context';
import { Alert } from '../ui';
import { useCrmActions } from './CrmActions';

const retryClass = 'ml-2 font-semibold underline max-md:min-h-11';

/** Save problems and the confirmation for the last action. */
export function CrmNotice({ docId }: { docId?: string }) {
  const { loadFailed, reload, saveFailed, saveNow } = useCrm();
  const { notice } = useCrmActions();
  return (
    <>
      {saveFailed ? (
        <Alert variant="error">
          Your latest changes aren’t saved.
          <button type="button" className={retryClass} onClick={() => void saveNow().catch(() => undefined)}>Try again</button>
        </Alert>
      ) : loadFailed && !docId ? (
        <Alert variant="warning">
          CRM couldn’t load from your account, so you’re seeing the copy on this device.
          <button type="button" className={retryClass} onClick={reload}>Try again</button>
        </Alert>
      ) : null}
      {notice && !saveFailed && (!docId || notice.docId === docId) && (
        <Alert variant="success">
          <span className="flex flex-wrap items-center gap-x-3">
            <span className="min-w-0 flex-1">{notice.text}</span>
            {notice.action && <Link to={notice.action.to} state={{ inApp: true }} className="font-semibold text-brand hover:underline">{notice.action.label}</Link>}
          </span>
        </Alert>
      )}
    </>
  );
}
