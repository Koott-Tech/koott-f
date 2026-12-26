/** koott-b's own words for a couple's session that pays one person's rate, under its type; nothing for any other. */
export default function RateReason({ session }) {
  if (!session?.rate_reason) return null;
  return (
    <div className="mt-0.5 min-w-[180px] max-w-[260px] whitespace-normal normal-case text-caption-1-regular text-text-tertiary">
      {session.rate_reason}
    </div>
  );
}
