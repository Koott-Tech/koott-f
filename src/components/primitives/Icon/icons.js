// The public icon set (story 1.3): Untitled UI's free Line icons through
// `@untitledui/icons` (MIT; user Decision 2026-12-08). One import per icon so
// a page only ships the icons it names. Names are Untitled UI's own, in kebab
// case (DESIGN.md › Components › Icons, core set). To add one: import it from
// `@untitledui/icons/<PascalName>` and add a line here.

import { AlertCircle } from '@untitledui/icons/AlertCircle';
import { ArrowLeft } from '@untitledui/icons/ArrowLeft';
import { ArrowRight } from '@untitledui/icons/ArrowRight';
import { Asterisk01 } from '@untitledui/icons/Asterisk01';
import { Award01 } from '@untitledui/icons/Award01';
import { Bell01 } from '@untitledui/icons/Bell01';
import { Briefcase01 } from '@untitledui/icons/Briefcase01';
import { Calendar } from '@untitledui/icons/Calendar';
import { CalendarPlus01 } from '@untitledui/icons/CalendarPlus01';
import { Certificate01 } from '@untitledui/icons/Certificate01';
import { Check } from '@untitledui/icons/Check';
import { CheckCircle } from '@untitledui/icons/CheckCircle';
import { ChevronDown } from '@untitledui/icons/ChevronDown';
import { ChevronLeft } from '@untitledui/icons/ChevronLeft';
import { ChevronRight } from '@untitledui/icons/ChevronRight';
import { ChevronUp } from '@untitledui/icons/ChevronUp';
import { Clock } from '@untitledui/icons/Clock';
import { ClockRefresh } from '@untitledui/icons/ClockRefresh';
import { Copy01 } from '@untitledui/icons/Copy01';
import { CreditCard01 } from '@untitledui/icons/CreditCard01';
import { CreditCardRefresh } from '@untitledui/icons/CreditCardRefresh';
import { DotsVertical } from '@untitledui/icons/DotsVertical';
import { Download01 } from '@untitledui/icons/Download01';
import { Edit02 } from '@untitledui/icons/Edit02';
import { File06 } from '@untitledui/icons/File06';
import { FilterLines } from '@untitledui/icons/FilterLines';
import { Globe01 } from '@untitledui/icons/Globe01';
import { Headphones01 } from '@untitledui/icons/Headphones01';
import { Heart } from '@untitledui/icons/Heart';
import { HelpCircle } from '@untitledui/icons/HelpCircle';
import { Home01 } from '@untitledui/icons/Home01';
import { InfoCircle } from '@untitledui/icons/InfoCircle';
import { Lock01 } from '@untitledui/icons/Lock01';
import { LogOut01 } from '@untitledui/icons/LogOut01';
import { Mail01 } from '@untitledui/icons/Mail01';
import { MarkerPin01 } from '@untitledui/icons/MarkerPin01';
import { Menu01 } from '@untitledui/icons/Menu01';
import { MessageCircle01 } from '@untitledui/icons/MessageCircle01';
import { MessageTextCircle01 } from '@untitledui/icons/MessageTextCircle01';
import { Pencil01 } from '@untitledui/icons/Pencil01';
import { Phone } from '@untitledui/icons/Phone';
import { Play } from '@untitledui/icons/Play';
import { Plus } from '@untitledui/icons/Plus';
import { Receipt } from '@untitledui/icons/Receipt';
import { RefreshCw01 } from '@untitledui/icons/RefreshCw01';
import { SearchMd } from '@untitledui/icons/SearchMd';
import { Share07 } from '@untitledui/icons/Share07';
import { ShieldTick } from '@untitledui/icons/ShieldTick';
import { Star01 } from '@untitledui/icons/Star01';
import { Tag01 } from '@untitledui/icons/Tag01';
import { Translate01 } from '@untitledui/icons/Translate01';
import { User01 } from '@untitledui/icons/User01';
import { VideoRecorder } from '@untitledui/icons/VideoRecorder';
import { XClose } from '@untitledui/icons/XClose';

/** name → Untitled UI Line component. */
export const ICONS = {
  'alert-circle': AlertCircle,
  'arrow-left': ArrowLeft,
  'arrow-right': ArrowRight,
  'asterisk-01': Asterisk01,
  'award-01': Award01,
  'bell-01': Bell01,
  'briefcase-01': Briefcase01,
  calendar: Calendar,
  'calendar-plus-01': CalendarPlus01,
  'certificate-01': Certificate01,
  check: Check,
  'check-circle': CheckCircle,
  'chevron-down': ChevronDown,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  'chevron-up': ChevronUp,
  clock: Clock,
  'clock-refresh': ClockRefresh,
  'copy-01': Copy01,
  'credit-card-01': CreditCard01,
  'credit-card-refresh': CreditCardRefresh,
  'dots-vertical': DotsVertical,
  'download-01': Download01, // story 5.1: Receipts' download
  'edit-02': Edit02,
  'file-06': File06, // story 5.1: Packages' and Reports' empty states
  'filter-lines': FilterLines,
  'globe-01': Globe01,
  'headphones-01': Headphones01,
  heart: Heart,
  'help-circle': HelpCircle,
  'home-01': Home01,
  'info-circle': InfoCircle,
  'lock-01': Lock01,
  'log-out-01': LogOut01,
  'mail-01': Mail01, // D11.4: the contact button's Email us
  'marker-pin-01': MarkerPin01, // Booking's in-person place (31 Dec design)
  'menu-01': Menu01,
  'message-circle-01': MessageCircle01,
  'message-text-circle-01': MessageTextCircle01,
  'pencil-01': Pencil01,
  phone: Phone,
  play: Play,
  plus: Plus,
  receipt: Receipt, // story 5.1: Receipts' empty state
  'refresh-cw-01': RefreshCw01,
  'search-md': SearchMd,
  'share-07': Share07,
  'shield-tick': ShieldTick,
  'star-01': Star01,
  'tag-01': Tag01,
  'translate-01': Translate01,
  'user-01': User01,
  'video-recorder': VideoRecorder,
  'x-close': XClose,
};

export const ICON_NAMES = Object.keys(ICONS);
