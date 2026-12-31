import { ExternalLink, ShieldCheck } from 'lucide-react';
import { MobileActionBar, MobileHeader, PhonePreview } from '../ui';
import { GuestQuestions, GuestRating, Stars } from './GuestReview';
import { caption, cardClass } from './review-data';

export function ReviewGuestPreview({
  locationName,
  locked = false,
  questions,
}: {
  locationName: string;
  locked?: boolean;
  /** Shows the questions step when given. */
  questions?: string[];
}) {
  return (
    <>
      <section aria-label="Guest preview" className={`${cardClass} flex flex-col gap-4 p-5`}>
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px]/[22px] font-semibold">Guest preview</h2>
            <p className={caption}>What your customers see</p>
          </div>
        </div>
        <PhonePreview footer={false} className={questions ? '[&>div]:h-[540px]' : undefined}>
          {questions ? (
            <GuestQuestions preview header={<Stars value={5} size={18} />} questions={questions} />
          ) : (
            <div className="relative flex flex-1 flex-col">
              <GuestRating preview compact name={locationName} value={4} />
              {locked && (
                <p className="absolute inset-0 flex items-end justify-center bg-white/80 px-4 pb-16 text-center font-semibold text-ink">
                  Activate QuickReview to publish
                </p>
              )}
            </div>
          )}
        </PhonePreview>
      </section>
      {questions && (
        <p className="flex items-start gap-2.5 rounded-lg bg-line/60 px-3.5 py-3 text-[13px]/5 text-body">
          <ShieldCheck aria-hidden size={16} className="mt-0.5" />
          Every guest sees Google and private feedback, at any rating. AI only rewords what they wrote.
        </p>
      )}
    </>
  );
}

/** Full-screen phone view. Render as the page root. */
export function MobileGuestPreview({ locationName, publicPath, onClose }: { locationName: string; publicPath: string; onClose: () => void }) {
  return (
    <div>
      <MobileHeader title="Guest preview" close onBack={onClose} />
      <div className="-mx-4 -mt-3 -mb-24 flex h-[calc(100dvh-129px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] min-h-80 flex-col bg-white">
        <GuestRating preview name={locationName} value={4} />
      </div>
      <MobileActionBar hideNav>
        <a href={publicPath} target="_blank" rel="noreferrer" className="ui-btn">
          <ExternalLink aria-hidden size={18} /> Open guest page
        </a>
      </MobileActionBar>
    </div>
  );
}
