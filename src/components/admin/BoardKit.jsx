'use client';

// The BoardUI kit page (admin redesign S0.2/S0.3): every component the redesign
// uses, in the Koott theme, so a change to the theme can be checked in one place.
// Rendered at /admin/kit (signed in) and, in development only, at /board-kit.

import { Component, useState } from 'react';
import { Focusable } from 'react-aria-components';
import BoardRoot from '@/components/admin/BoardRoot';
import {
  RiAddLine,
  RiCalendarCheckLine,
  RiDownloadLine,
  RiHome5Line,
  RiMoneyRupeeCircleLine,
  RiSearchLine,
  RiTeamLine,
  RiUserHeartLine,
  RiDeleteBinLine,
} from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { IconButton } from '@/components/board/base/buttons/icon-button';
import { Chip } from '@/components/board/base/badges/chip';
import { Counter } from '@/components/board/base/badges/counter';
import { Input } from '@/components/board/base/input/input';
import { Textarea } from '@/components/board/base/textarea/textarea';
import { SearchField } from '@/components/board/base/search-field/search-field';
import { Select, SelectItem } from '@/components/board/base/select/select';
import { ComboBox, ComboBoxItem } from '@/components/board/base/combobox/combobox';
import { Checkbox } from '@/components/board/base/checkbox/checkbox';
import { Switch } from '@/components/board/base/switch/switch';
import { DatePicker } from '@/components/board/base/date-picker/date-picker';
import { DateRangePicker } from '@/components/board/base/date-picker/date-range-picker';
import { Tabs, TabList, Tab, TabPanel } from '@/components/board/base/tabs/tabs';
import { SegmentedControl, SegmentedControlItem } from '@/components/board/base/segmented-control/segmented-control';
import { Meter } from '@/components/board/base/meter/meter';
import { Kbd } from '@/components/board/base/kbd/kbd';
import { Breadcrumb, BreadcrumbItem } from '@/components/board/base/breadcrumb/breadcrumb';
import { Avatar } from '@/components/board/base/avatar/avatar';
import { Skeleton } from '@/components/board/base/skeleton/skeleton';
import { Tooltip, TooltipTrigger } from '@/components/board/base/tooltip/tooltip';
import { Pagination } from '@/components/board/base/pagination/pagination';
import { Drawer } from '@/components/board/base/drawer/drawer';
import { ModalTrigger, Modal, ModalHeader, ModalBody, AlertDialog } from '@/components/board/base/modal/modal';
import { toast } from '@/components/board/base/toast/toast';
import { CommandPalette, CommandPaletteItem, CommandPaletteSection } from '@/components/board/base/command-palette/command-palette';
import { StatCards } from '@/components/board/application/dashboard/stat-cards';
import { DataTableExample } from '@/components/board/application/data-table/data-table';
import { NotificationCenter } from '@/components/board/application/notification-center/notification-center';
import dynamic from 'next/dynamic';

// BoardUI's two dashboard chart cards load with recharts when the kit shows
// them (story 14.2, CH-15); a skeleton holds their fixed 344px box meanwhile.
const cardSkeleton = () => <Skeleton className="h-[344px] min-w-0 flex-1 rounded-2xl" />;
const RevenueChartCard = dynamic(() => import('@/components/board/application/dashboard/revenue-chart-card').then((m) => m.RevenueChartCard), {
  ssr: false, loading: cardSkeleton,
});
const OrdersChartCard = dynamic(() => import('@/components/board/application/dashboard/orders-chart-card').then((m) => m.OrdersChartCard), {
  ssr: false, loading: cardSkeleton,
});

// One chip per booking status, from the status tokens in koott-theme.css.
const STATUSES = [
  ['upcoming', 'Upcoming'],
  ['needs-marking', 'Needs marking'],
  ['completed', 'Completed'],
  ['no-show', 'No-show'],
  ['cancelled', 'Cancelled'],
];
const STATUS_CLASS = {
  upcoming: 'bg-status-upcoming-bg text-status-upcoming-text',
  'needs-marking': 'bg-status-needs-marking-bg text-status-needs-marking-text',
  completed: 'bg-status-completed-bg text-status-completed-text',
  'no-show': 'bg-status-no-show-bg text-status-no-show-text',
  cancelled: 'bg-status-cancelled-bg text-status-cancelled-text',
};
const DOT_CLASS = {
  upcoming: 'bg-status-upcoming-dot',
  'needs-marking': 'bg-status-needs-marking-dot',
  completed: 'bg-status-completed-dot',
  'no-show': 'bg-status-no-show-dot',
  cancelled: 'bg-status-cancelled-dot',
};

const STATS = [
  { icon: RiCalendarCheckLine, label: 'Sessions this week', value: '148', delta: '+12%', deltaColor: 'lime' },
  { icon: RiMoneyRupeeCircleLine, label: 'Revenue', value: '₹3.2L', delta: '+8%', deltaColor: 'lime' },
  { icon: RiUserHeartLine, label: 'New clients', value: '37', delta: '-4%', deltaColor: 'rose' },
  { icon: RiTeamLine, label: 'Therapist utilisation', value: '71%', delta: '0%', deltaColor: 'neutral' },
];

const NOTIFICATIONS = [
  { id: '1', category: 'system', group: 'Today', title: '3 sessions need marking', description: 'Yesterday’s sessions with Dr. Anu are still open.', timestamp: '9:12 AM', unread: true, status: 'information' },
  { id: '2', category: 'system', group: 'Today', title: 'New lead from Instagram', description: 'Parent asking about child assessment.', timestamp: '8:40 AM', unread: true },
  { id: '3', category: 'system', group: 'Yesterday', title: 'Payout sent', description: 'Payouts for 14 therapists were sent.', timestamp: '6:02 PM', status: 'success' },
];

// One broken component should not blank the whole kit: the section says what
// failed and the rest still renders.
class SectionBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <p role="alert" className="text-body-regular text-text-error-primary">
          This section failed to render: {String(this.state.error.message || this.state.error)}
        </p>
      );
    }
    return this.props.children;
  }
}

function Section({ title, children }) {
  return (
    <section data-kit-section={title} className="rounded-2xl border border-separator-border bg-background-primary-default p-6 shadow-card">
      <h2 className="text-headline-semibold text-text-primary mb-4">{title}</h2>
      <SectionBoundary>
        <div className="flex flex-col gap-4">{children}</div>
      </SectionBoundary>
    </section>
  );
}

function Row({ children }) {
  return <div className="flex flex-wrap items-center gap-3">{children}</div>;
}

export default function BoardKit() {
  const [page, setPage] = useState(3);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  return (
    <BoardRoot className="min-h-screen bg-background-secondary-default">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 p-6">
        <header className="flex flex-col gap-2">
          <Breadcrumb>
            <BreadcrumbItem icon={RiHome5Line} href="/admin">Admin</BreadcrumbItem>
            <BreadcrumbItem current>Kit</BreadcrumbItem>
          </Breadcrumb>
          <h1 className="text-title-1-semibold text-text-primary">BoardUI kit</h1>
          <p className="text-body-regular text-text-secondary">
            Every component the admin redesign uses, in the Koott theme. Figtree, Koott green, light only.
          </p>
        </header>

        <Section title="Buttons">
          <Row>
            <Button leadingIcon={RiAddLine}>New booking</Button>
            <Button variant="secondary" leadingIcon={RiDownloadLine}>Export CSV</Button>
            <Button variant="ghost">Cancel</Button>
            <Button variant="danger" leadingIcon={RiDeleteBinLine}>Delete</Button>
            <Button size="small">Small</Button>
            <Button disabled>Disabled</Button>
            <IconButton aria-label="Search" icon={RiSearchLine} />
          </Row>
        </Section>

        <Section title="Status, chips and counts">
          <Row>
            {STATUSES.map(([key, label]) => (
              <span key={key} className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-caption-1-medium ${STATUS_CLASS[key]}`}>
                <span className={`size-1.5 rounded-full ${DOT_CLASS[key]}`} />
                {label}
              </span>
            ))}
          </Row>
          <Row>
            <Chip color="lime">+12%</Chip>
            <Chip color="rose">-4%</Chip>
            <Chip color="neutral">0%</Chip>
            <Chip variant="subtle" color="blue">Online</Chip>
            <Counter>4</Counter>
            <Counter color="neutral">12</Counter>
            <span className="text-body-regular text-text-secondary">Search <Kbd>⌘K</Kbd></span>
          </Row>
          <Row>
            <Avatar initials="AK" />
            <Avatar initials="JR" color="blue" />
            <Avatar initials="SM" size="lg" />
            <TooltipTrigger>
              <Focusable>
                <Button variant="secondary">Hover for a tooltip</Button>
              </Focusable>
              <Tooltip>Shown on hover and focus</Tooltip>
            </TooltipTrigger>
          </Row>
        </Section>

        <Section title="Form fields">
          <div className="grid gap-4 md:grid-cols-2">
            <Input label="Client name" placeholder="e.g. Anjali Menon" hint="As on the booking" />
            <Input label="Phone" placeholder="+91" errorMessage="Enter a 10-digit number" isInvalid />
            <SearchField aria-label="Search clients" placeholder="Search clients" />
            <Select label="Therapist" placeholder="Choose a therapist">
              <SelectItem id="anu">Dr. Anu Joseph</SelectItem>
              <SelectItem id="jerin">Jerin Abraham K</SelectItem>
              <SelectItem id="meera">Meera Nair</SelectItem>
            </Select>
            <ComboBox label="Service" placeholder="Type to filter">
              <ComboBoxItem id="ind">Individual therapy</ComboBoxItem>
              <ComboBoxItem id="couple">Couple therapy</ComboBoxItem>
              <ComboBoxItem id="child">Child assessment</ComboBoxItem>
            </ComboBox>
            <DatePicker label="Session date" />
            <DateRangePicker label="Date range" />
            <Textarea label="Notes" placeholder="Visible to the admin team only" />
          </div>
          <Row>
            <Checkbox defaultSelected>Send WhatsApp reminder</Checkbox>
            <Switch defaultSelected>Auto-assign leads</Switch>
          </Row>
        </Section>

        <Section title="Tabs, segmented control, meter, pagination">
          <Tabs>
            <TabList aria-label="Booking views">
              <Tab id="today">Today</Tab>
              <Tab id="upcoming">Upcoming</Tab>
              <Tab id="past">Past</Tab>
            </TabList>
            <TabPanel id="today" className="pt-3 text-body-regular text-text-secondary">Today’s sessions</TabPanel>
            <TabPanel id="upcoming" className="pt-3 text-body-regular text-text-secondary">Upcoming sessions</TabPanel>
            <TabPanel id="past" className="pt-3 text-body-regular text-text-secondary">Past sessions</TabPanel>
          </Tabs>
          <Row>
            <SegmentedControl aria-label="Period" defaultSelectedKeys={['week']}>
              <SegmentedControlItem id="day">Day</SegmentedControlItem>
              <SegmentedControlItem id="week">Week</SegmentedControlItem>
              <SegmentedControlItem id="month">Month</SegmentedControlItem>
            </SegmentedControl>
          </Row>
          <div className="max-w-md">
            <Meter label="Therapist utilisation" value={71} showValueLabel />
          </div>
          <Pagination page={page} totalPages={12} onChange={setPage} />
        </Section>

        <Section title="Overlays">
          <Row>
            <Button variant="secondary" onClick={() => setDrawerOpen(true)}>Open side sheet</Button>
            <ModalTrigger>
              <Button variant="secondary">Open modal</Button>
              <Modal>
                <ModalHeader title="Reschedule session" description="The client gets a WhatsApp message." />
                <ModalBody>
                  <p className="text-body-regular text-text-secondary">Modal body.</p>
                </ModalBody>
              </Modal>
            </ModalTrigger>
            <ModalTrigger>
              <Button variant="danger">Delete coupon</Button>
              <AlertDialog title="Delete coupon KOOTT10?" description="It stops working at once." confirmLabel="Delete" />
            </ModalTrigger>
            <Button
              variant="secondary"
              onClick={() =>
                toast('Booking cancelled', {
                  description: 'The slot is free again.',
                  actions: [{ id: 'undo', label: 'Undo' }],
                })
              }
            >
              Show undo toast
            </Button>
            <Button variant="secondary" onClick={() => setPaletteOpen(true)}>Open ⌘K palette</Button>
          </Row>
          <Drawer isOpen={drawerOpen} onOpenChange={setDrawerOpen} aria-label="Client">
            <div className="flex flex-col gap-3 p-6">
              <h3 className="text-title-3-semibold text-text-primary">Anjali Menon</h3>
              <p className="text-body-regular text-text-secondary">The client drawer opens here (decision D11).</p>
              <Button variant="secondary" onClick={() => setDrawerOpen(false)}>Close</Button>
            </div>
          </Drawer>
          <CommandPalette isOpen={paletteOpen} onOpenChange={setPaletteOpen} placeholder="Search pages and actions">
            <CommandPaletteSection title="Pages">
              <CommandPaletteItem id="bookings" icon={RiCalendarCheckLine}>Bookings</CommandPaletteItem>
              <CommandPaletteItem id="clients" icon={RiUserHeartLine}>Clients</CommandPaletteItem>
            </CommandPaletteSection>
            <CommandPaletteSection title="Actions">
              <CommandPaletteItem id="new" icon={RiAddLine} shortcut="N">New booking</CommandPaletteItem>
            </CommandPaletteSection>
          </CommandPalette>
        </Section>

        <Section title="Home: KPIs and charts">
          <StatCards stats={STATS} />
          <div className="grid gap-4 lg:grid-cols-2">
            <RevenueChartCard />
            <OrdersChartCard />
          </div>
        </Section>

        <Section title="Table">
          <DataTableExample />
        </Section>

        <Section title="Loading">
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-3 w-1/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
        </Section>

        <Section title="Inbox">
          <div className="max-w-md">
            <NotificationCenter notifications={NOTIFICATIONS} />
          </div>
        </Section>
      </div>
    </BoardRoot>
  );
}
