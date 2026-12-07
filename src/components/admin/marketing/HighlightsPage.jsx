'use client';

import { RiLock2Line, RiSparkling2Line } from '@remixicon/react';
import { StatCard } from '@/components/admin/kit';
import { CARD, Pill, Section, TABLE, TableScroll } from '@/components/admin/kit/pageUi';
import { duration, ELEMENT, fmtDay, INR, INRfull, N } from '@/components/marketing/ui';
import { liveCount, liveText } from '@/components/marketing/liveText';
import { cx } from '@/lib/board/cx';
import AnalyticsPage, { LinkButton, ReportState, TextLink, useAnalytics, useAnalyticsReport } from './AnalyticsFrame';
import { reportHref, sectionHref } from './analyticsRange';
import { BarList, ChangeTag, Panel, pctChange, TrendChart } from './charts';
import Heatmap from './Heatmap';
import useLivePulse from './useLivePulse';
import WorldMap from './WorldMap';

/**
 * Highlights (/marketing): the analytics overview, as a kit page (admin
 * redesign S7.2). Data: GET /marketing/highlights for the shared range
 * (totals only, no personal details) and /marketing/live every 10 s while the
 * tab is visible, for the live card.
 */

const GRID3 = 'grid min-w-0 gap-6 lg:grid-cols-3';
const SESSIONS = [{ key: 'sessions', label: 'Sessions' }];

function ReportLink({ name }) {
  const { sel } = useAnalytics();
  return <TextLink href={reportHref(name, sel)}>View report</TextLink>;
}

function KeyStat({ label, stat, fmt = N }) {
  return (
    <StatCard
      label={label}
      value={fmt(stat.value)}
      change={pctChange(stat.value, stat.prev) ?? undefined}
      series={stat.spark}
      hint={`${fmt(stat.today)} today · ${fmt(stat.yesterday)} yesterday`}
    />
  );
}

function LiveCard() {
  const { env, sel } = useAnalytics();
  const live = useLivePulse(env);
  const latest = live.feed.find((e) => e.name !== 'page_view') || live.feed[0];
  return (
    <section aria-labelledby="mk-live" className={cx(CARD, 'flex flex-col gap-3 p-4')}>
      <h2 id="mk-live" className="flex items-center gap-2 text-body-semibold text-text-primary">
        <span className={cx('size-2.5 rounded-full', live.activeNow ? 'bg-state-success-base motion-safe:animate-pulse' : 'bg-chart-neutral')} aria-hidden />
        <span aria-live="polite">{liveCount(live.activeNow)}</span>
      </h2>
      <p className="min-h-10 rounded-lg bg-background-tertiary-default px-3 py-2 text-body-regular text-text-secondary">
        {latest ? liveText(latest) : 'Waiting for the next visitor…'}
      </p>
      <TextLink href={sectionHref('live', sel)} className="self-start">
        View real-time activity
      </TextLink>
    </section>
  );
}

function AskCard() {
  return (
    <section aria-labelledby="mk-ask" className={cx(CARD, 'flex min-w-0 flex-col gap-3 p-4')}>
      <h2 id="mk-ask" className="flex flex-wrap items-center gap-2 text-body-semibold text-text-primary">
        <RiSparkling2Line className="size-4 text-accent-700" aria-hidden />
        Ask a question about your stats
        <Pill tone="gray">Coming soon</Pill>
      </h2>
      <p className="rounded-lg bg-background-tertiary-default px-3 py-2 text-body-regular text-text-tertiary">How much time do people spend on my website?</p>
      <ul className="flex min-w-0 flex-wrap gap-2 text-caption-1-regular text-text-secondary">
        <li className="rounded-lg border border-separator-border px-2.5 py-1.5">What traffic categories result in the shortest visits on my site?</li>
        <li className="rounded-lg border border-separator-border px-2.5 py-1.5">How much did Meta ads bring this month?</li>
      </ul>
    </section>
  );
}

function Empty({ children }) {
  return <p className="text-body-regular text-text-tertiary">{children}</p>;
}

function Centered({ title, icon: Icon, children }) {
  return (
    <div className="flex min-w-0 flex-col items-center justify-center gap-1.5 py-2 text-center">
      {Icon ? <Icon className="size-7 text-text-tertiary" aria-hidden /> : null}
      <h3 className="text-body-medium text-text-primary">{title}</h3>
      {children}
    </div>
  );
}

const Muted = ({ children }) => <p className="max-w-[34ch] text-caption-1-regular text-text-secondary">{children}</p>;

function Highlights({ d }) {
  const { href, sel } = useAnalytics();
  const k = d.keyStats;
  const s = d.engagement.stats;
  const q = d.marketing.search;
  const m = d.marketing.meta;
  return (
    <>
      <div className="grid min-w-0 gap-4 lg:grid-cols-3">
        <LiveCard />
        <div className="min-w-0 lg:col-span-2">
          <AskCard />
        </div>
      </div>

      <section aria-labelledby="mk-key-stats" className="flex min-w-0 flex-col gap-3">
        <h2 id="mk-key-stats" className="text-body-semibold text-text-primary">
          Key stats
        </h2>
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <KeyStat label="Site sessions" stat={k.sessions} />
          <KeyStat label="Clicks to contact" stat={k.contactClicks} />
          <KeyStat label="Total sales" stat={k.totalSales} fmt={INR} />
          <KeyStat label="Total orders" stat={k.totalOrders} />
          <KeyStat label="Unique visitors" stat={k.uniqueVisitors} />
          <KeyStat label="Bookings" stat={k.bookings} />
          <KeyStat label="Post views" stat={k.postViews} />
        </div>
      </section>

      <Section title="Track your sales" id="mk-sales">
        <div className={GRID3}>
          <Panel title="Top selling items">
            {d.sales.topSelling.length ? (
              <ul className="flex flex-col gap-3">
                {d.sales.topSelling.map((t) => (
                  <li key={t.name} className="flex min-w-0 items-center gap-3">
                    {t.photo ? (
                      // The site's unlayered img { height: auto } beats utilities: size inline.
                      <img src={t.photo} alt="" className="shrink-0 rounded-full object-cover" style={{ width: 32, height: 32 }} />
                    ) : (
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-50 text-caption-1-semibold text-accent-700" aria-hidden>
                        {t.name[0]}
                      </span>
                    )}
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-body-medium text-text-primary">{t.name}</span>
                      <span className="text-caption-1-regular text-text-tertiary">{N(t.itemsSold)} items sold</span>
                    </span>
                    <ChangeTag now={t.revenue} prev={t.prevRevenue} showZero={false} />
                    <span className="text-body-medium text-text-primary tabular-nums">{INR(t.revenue)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No sales in this period.</Empty>
            )}
          </Panel>
          <Panel title="Sales by source and category">
            <BarList label="Sales by source and category" fmt={INRfull} rows={d.sales.bySource.map((r) => ({ label: r.label, value: r.revenue, prev: r.prev }))} empty="No sales in this period." />
          </Panel>
          <Centered title="Can’t show top paying customers" icon={RiLock2Line}>
            <Muted>Data containing personal details can’t be shown: client identities stay private on Koott.</Muted>
          </Centered>
        </div>
      </Section>

      <Section
        title="Get to know your visitors"
        id="mk-visitors"
        actions={<LinkButton href={href('/marketing/traffic')}>Go to Traffic</LinkButton>}
      >
        <div className={GRID3}>
          <Panel title="Sessions over time" action={<ReportLink name="traffic-over-time" />}>
            <TrendChart label="Sessions over time" rows={d.visitors.sessionsOverTime} series={SESSIONS} height={180} />
          </Panel>
          <Panel title="Top traffic sources" action={<ReportLink name="traffic-sources" />}>
            <BarList label="Top traffic sources" rows={d.visitors.topSources.map((r) => ({ label: r.label, value: r.sessions, prev: r.prev }))} />
          </Panel>
          <Panel title="Sessions by location" action={<ReportLink name="location" />}>
            <WorldMap rows={d.visitors.countries} mode="bubbles" label="Sessions by location" />
          </Panel>
        </div>
      </Section>

      <Section title="Explore visitor engagement" id="mk-engagement">
        <div className={GRID3}>
          <Panel title="Most visited pages by sessions" action={<ReportLink name="page-visits" />}>
            <BarList label="Most visited pages by sessions" rows={d.engagement.topPages.map((p) => ({ label: p.path, value: p.sessions, prev: p.prev }))} />
          </Panel>
          <Panel title="Engagement stats">
            <dl className="flex flex-col divide-y divide-separator-border">
              {[
                { label: 'Avg pages per session', now: s.current.pagesPerSession, prev: s.previous.pagesPerSession, text: s.current.pagesPerSession.toFixed(1) },
                { label: 'Avg session duration', now: s.current.avgDuration, prev: s.previous.avgDuration, text: duration(s.current.avgDuration) },
                { label: 'Bounce rate', now: s.current.bounceRate, prev: s.previous.bounceRate, text: `${(s.current.bounceRate * 100).toFixed(1)}%`, inverse: true },
              ].map((r) => (
                <div key={r.label} className="flex items-center gap-2 py-3 first:pt-0 last:pb-0">
                  <dt className="flex-1 text-body-regular text-text-secondary">{r.label}</dt>
                  <dd className="flex items-center gap-2">
                    <ChangeTag now={r.now} prev={r.prev} inverse={r.inverse} showZero={false} />
                    <span className="text-body-medium text-text-primary tabular-nums">{r.text}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </Panel>
          <Panel title="Most clicked buttons" info="Buttons tagged for tracking, and the page they were clicked on." action={<ReportLink name="button-clicks" />}>
            {d.engagement.buttons.length ? (
              <ul className="flex flex-col gap-3">
                {d.engagement.buttons.map((b) => (
                  <li key={`${b.element}${b.path}`} className="flex min-w-0 items-center gap-3">
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-body-medium text-text-primary">{ELEMENT[b.element] || b.element.replace(/_/g, ' ')}</span>
                      <span className="truncate text-caption-1-regular text-text-tertiary">on {b.path}</span>
                    </span>
                    <span className="text-body-medium text-text-primary tabular-nums">{N(b.clicks)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No button clicks yet.</Empty>
            )}
          </Panel>
        </div>
      </Section>

      <Section title="Analyze marketing performance" id="mk-marketing">
        <div className={GRID3}>
          <Panel title="Clicks by Google searches" action={<ReportLink name="search-queries" />}>
            {!q?.configured ? (
              <Empty>
                Connect Google Search Console to see searches: set SEARCH_CONSOLE_SITE_URL on the backend and add the Google service account as a user on the Search Console property.
              </Empty>
            ) : q.error ? (
              <Empty>Search Console: {q.error}</Empty>
            ) : (
              <div className="flex flex-col gap-3">
                <p className="flex items-center gap-2 text-title-2-semibold text-text-primary tabular-nums">
                  {N(q.clicks)} <ChangeTag now={q.clicks} prev={q.previousClicks} />
                </p>
                <ul className="flex flex-col gap-2">
                  {q.queries.map((r) => (
                    <li key={r.query} className="flex min-w-0 items-center gap-2">
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-body-regular text-text-primary">{r.query}</span>
                        <span className="text-caption-1-regular text-text-tertiary">Avg. position: {r.position}</span>
                      </span>
                      {r.previousClicks != null ? <ChangeTag now={r.clicks} prev={r.previousClicks} showZero={false} /> : null}
                      <span className="text-body-medium text-text-primary tabular-nums">{N(r.clicks)}</span>
                    </li>
                  ))}
                </ul>
                {q.lastReported ? <p className="text-caption-1-regular text-text-tertiary">Google last reported: {fmtDay(q.lastReported)}</p> : null}
              </div>
            )}
          </Panel>
          <Centered title="Meta Conversions API">
            <Muted>{m.sending ? 'Sending verified purchases to Meta.' : 'Set up, not sending yet.'}</Muted>
            <dl className="my-1 flex gap-5">
              {[
                ['prepared', m.prepared],
                ['held', m.held],
                ['sent', m.sent],
              ].map(([l, v]) => (
                <div key={l} className="flex flex-col-reverse">
                  <dt className="text-caption-1-regular text-text-tertiary">{l}</dt>
                  <dd className="text-title-3-semibold text-text-primary tabular-nums">{N(v)}</dd>
                </div>
              ))}
            </dl>
            <p className="text-caption-1-regular text-text-tertiary">{m.holdReason || (m.testMode ? 'Test mode (Events Manager → Test events)' : `Graph API ${m.version}`)}</p>
          </Centered>
          <Centered title="Meta Pixel">
            <Muted>{m.pixelConfigured ? 'Pixel ID set.' : 'Pixel ID not set yet.'} Browser events load only with advertising consent, never on condition or blog pages.</Muted>
            <p className="text-caption-1-regular text-text-tertiary">PageView · ViewContent · Lead · CompleteRegistration · InitiateCheckout · Contact</p>
          </Centered>
        </div>
      </Section>

      <Section
        title="Monitor blog performance"
        id="mk-blog"
        actions={
          <>
            <LinkButton href={reportHref('blog-posts', sel)}>Top blog posts</LinkButton>
            <LinkButton href={reportHref('blog-time', sel)}>Activity by time of day</LinkButton>
          </>
        }
      >
        <div className="grid min-w-0 gap-6 lg:grid-cols-5">
          <div className="min-w-0 lg:col-span-3">
            <Panel title="Blog posts by publish date">
              {d.blog.posts.length ? (
                <TableScroll>
                  <table className={TABLE} aria-label="Blog posts by publish date">
                    <thead>
                      <tr>
                        <th scope="col">Post</th>
                        <th scope="col" className="text-right">Views</th>
                        <th scope="col" className="text-right">Clicks</th>
                        <th scope="col" className="text-right">Avg. read time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.blog.posts.map((p) => (
                        <tr key={p.path}>
                          <td>
                            <span className="flex min-w-0 items-center gap-2.5">
                              {p.image ? (
                                <img src={p.image} alt="" className="shrink-0 rounded-md object-cover" style={{ width: 32, height: 32 }} />
                              ) : (
                                <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-accent-50 text-caption-1-semibold text-accent-700" aria-hidden>
                                  B
                                </span>
                              )}
                              <span className="flex min-w-0 max-w-[28ch] flex-col">
                                <a href={p.path} target="_blank" rel="noreferrer" className="truncate text-text-primary hover:text-accent-700 hover:underline">
                                  {p.title}
                                </a>
                                <span className="text-caption-1-regular text-text-tertiary">
                                  {p.publishedAt ? fmtDay(p.publishedAt.slice(0, 10), { month: 'short', day: 'numeric', year: 'numeric' }) : ''}
                                </span>
                              </span>
                            </span>
                          </td>
                          <td className="text-right tabular-nums">
                            <span className="inline-flex items-center gap-1.5">
                              <ChangeTag now={p.views} prev={p.prevViews} showZero={false} /> {N(p.views)}
                            </span>
                          </td>
                          <td className="text-right tabular-nums">{N(p.clicks)}</td>
                          <td className="text-right tabular-nums">{duration(p.avgReadSeconds)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </TableScroll>
              ) : (
                <Empty>No published posts.</Empty>
              )}
            </Panel>
          </div>
          <div className="min-w-0 lg:col-span-2">
            <Panel title="Post views by time of day">
              <Heatmap grid={d.blog.heatmap} />
            </Panel>
          </div>
        </div>
      </Section>
    </>
  );
}

function HighlightsBody() {
  const report = useAnalyticsReport('highlights');
  return (
    <>
      {report.updating ? (
        <p role="status" className="text-caption-1-medium text-text-tertiary">
          Updating…
        </p>
      ) : null}
      <ReportState report={report}>{(d) => <Highlights d={d} />}</ReportState>
    </>
  );
}

export default function HighlightsPage() {
  return (
    <AnalyticsPage title="Highlights" description="Visits, sales and engagement on the site. Totals only: no client names, phones or journeys.">
      <HighlightsBody />
    </AnalyticsPage>
  );
}
