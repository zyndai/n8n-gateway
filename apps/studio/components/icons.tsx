// The one icon wrapper (restyle R2). Hugeicons (free set) at a 1.5px stroke; every icon in Studio comes from here, so the
// set can be swapped in one place. Export names are the familiar glyph names, so call sites read the same as before. Icons use currentColor.
import * as React from 'react';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import {
  Activity01Icon,
  ArrowDataTransferHorizontalIcon,
  Book02Icon,
  CommandLineIcon,
  Key01Icon,
  LockPasswordIcon,
  MoreVerticalIcon,
  ServerStack01Icon,
  ViewIcon,
  ViewOffIcon,
  WebhookIcon,
  DashboardSquare01Icon,
  Add01Icon,
  Alert02Icon,
  ArrowDown01Icon,
  ArrowDown02Icon,
  ArrowExpand01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  ArrowShrink01Icon,
  ArrowUp01Icon,
  ArrowUp02Icon,
  ArrowUpRight01Icon,
  AtIcon,
  BookOpen01Icon,
  BrainIcon,
  Briefcase01Icon,
  Building03Icon,
  Compass01Icon,
  Flag01Icon,
  Search01Icon,
  Cancel01Icon,
  ChartColumnIcon,
  CheckmarkBadge01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  CloudOffIcon,
  CodeIcon,
  Copy01Icon,
  DashboardSpeed01Icon,
  Database01Icon,
  Delete02Icon,
  Download01Icon,
  Edit02Icon,
  File01Icon,
  FileLockIcon,
  GlobeIcon,
  Home01Icon,
  IdIcon,
  InboxIcon,
  InformationCircleIcon,
  Loading03Icon,
  Logout01Icon,
  Mail01Icon,
  Menu01Icon,
  Message01Icon,
  Mic01Icon,
  MoreHorizontalIcon,
  NetworkIcon,
  Notification01Icon,
  PauseIcon,
  Refresh01Icon,
  RoboticIcon,
  Rocket01Icon,
  Rotate360Icon,
  SendIcon,
  Settings01Icon,
  Share08Icon,
  Shield01Icon,
  ShieldEnergyIcon,
  StopIcon,
  Task01Icon,
  Tick02Icon,
  UnfoldMoreIcon,
  UserCircleIcon,
  UserIcon,
  Wallet01Icon,
} from '@hugeicons/core-free-icons';

export type IconProps = Omit<React.SVGProps<SVGSVGElement>, 'ref'> & { size?: number | string; strokeWidth?: number };
/** The type of an icon component, for props such as `icon={Home}`. */
export type IconComponent = React.ComponentType<IconProps>;

/** Draw any Hugeicons glyph at Studio's defaults (1.5px stroke, currentColor). */
export function Icon({ icon, strokeWidth = 1.5, ...props }: IconProps & { icon: IconSvgElement }) {
  return <HugeiconsIcon icon={icon} strokeWidth={strokeWidth} {...props} />;
}

function make(icon: IconSvgElement, name: string): IconComponent {
  const Component: IconComponent = (props) => <Icon icon={icon} {...props} />;
  Component.displayName = name;
  return Component;
}

// Navigation and shell
export const Home = make(Home01Icon, 'Home');
export const Compass = make(Compass01Icon, 'Compass');
export const Search = make(Search01Icon, 'Search');
export const Menu = make(Menu01Icon, 'Menu');
export const Bell = make(Notification01Icon, 'Bell');
export const Settings = make(Settings01Icon, 'Settings');
export const LogOut = make(Logout01Icon, 'LogOut');
export const MoreHorizontal = make(MoreHorizontalIcon, 'MoreHorizontal');
export const ChevronsUpDown = make(UnfoldMoreIcon, 'ChevronsUpDown');
export const ChevronDown = make(ArrowDown01Icon, 'ChevronDown');
export const ChevronUp = make(ArrowUp01Icon, 'ChevronUp');
export const ChevronLeft = make(ArrowLeft01Icon, 'ChevronLeft');
export const ChevronRight = make(ArrowRight01Icon, 'ChevronRight');
export const ArrowUp = make(ArrowUp02Icon, 'ArrowUp');
export const ArrowDown = make(ArrowDown02Icon, 'ArrowDown');
export const ArrowRight = make(ArrowRight01Icon, 'ArrowRight');
export const ArrowLeft = make(ArrowLeft01Icon, 'ArrowLeft');
export const ArrowUpRight = make(ArrowUpRight01Icon, 'ArrowUpRight');
export const ExternalLink = ArrowUpRight;
export const SquareArrowOutUpRight = ArrowUpRight;

// Actions
export const Plus = make(Add01Icon, 'Plus');
export const Check = make(Tick02Icon, 'Check');
export const X = make(Cancel01Icon, 'X');
export const Copy = make(Copy01Icon, 'Copy');
export const Pencil = make(Edit02Icon, 'Pencil');
export const RefreshCw = make(Refresh01Icon, 'RefreshCw');
export const RotateCcw = RefreshCw;
export const FlipCard = make(Rotate360Icon, 'FlipCard');
export const Trash2 = make(Delete02Icon, 'Trash2');
export const Download = make(Download01Icon, 'Download');
export const Send = make(SendIcon, 'Send');
export const Square = make(StopIcon, 'Square');
export const Mic = make(Mic01Icon, 'Mic');
export const AtSign = make(AtIcon, 'AtSign');
export const Maximize2 = make(ArrowExpand01Icon, 'Maximize2');
export const Minimize2 = make(ArrowShrink01Icon, 'Minimize2');
export const Pause = make(PauseIcon, 'Pause');
export const Rocket = make(Rocket01Icon, 'Rocket');
export const Share2 = make(Share08Icon, 'Share2');

// Things
export const Bot = make(RoboticIcon, 'Bot');
export const Brain = make(BrainIcon, 'Brain');
export const Database = make(Database01Icon, 'Database');
export const Globe = make(GlobeIcon, 'Globe');
export const Inbox = make(InboxIcon, 'Inbox');
export const Mail = make(Mail01Icon, 'Mail');
export const MessageSquare = make(Message01Icon, 'MessageSquare');
export const Network = make(NetworkIcon, 'Network');
export const FileText = make(File01Icon, 'FileText');
export const Building2 = make(Building03Icon, 'Building2');
export const Briefcase = make(Briefcase01Icon, 'Briefcase');
export const Wallet = make(Wallet01Icon, 'Wallet');
export const Wallet2 = Wallet;
export const Activity = make(Activity01Icon, 'Activity');
export const ChartNoAxesColumnIncreasing = make(ChartColumnIcon, 'ChartNoAxesColumnIncreasing');
export const Gauge = make(DashboardSpeed01Icon, 'Gauge');
export const BookOpenCheck = make(BookOpen01Icon, 'BookOpenCheck');
export const Code2 = make(CodeIcon, 'Code2');
export const FlaskConical = Code2;
export const ClockAlert = make(Clock01Icon, 'ClockAlert');
export const User = make(UserIcon, 'User');
export const UserRound = make(UserCircleIcon, 'UserRound');

// Review and identity
export const ClipboardCheck = make(Task01Icon, 'ClipboardCheck');
export const ListChecks = ClipboardCheck;
export const IdCard = make(IdIcon, 'IdCard');
export const Shield = make(Shield01Icon, 'Shield');
export const ShieldCheck = make(ShieldEnergyIcon, 'ShieldCheck');
export const ShieldAlert = make(Alert02Icon, 'ShieldAlert');
export const Flag = make(Flag01Icon, 'Flag');
export const CloudOff = make(CloudOffIcon, 'CloudOff');
export const FileLock2 = make(FileLockIcon, 'FileLock2');
export const BadgeCheck = make(CheckmarkBadge01Icon, 'BadgeCheck');
export const CircleCheck = make(CheckmarkCircle02Icon, 'CircleCheck');
export const Info = make(InformationCircleIcon, 'Info');
export const AlertCircle = make(Alert02Icon, 'AlertCircle');
export const CircleAlert = AlertCircle;

/** The spinner. Pass `animate-spin` in className. */
export const Loader2 = make(Loading03Icon, 'Loader2');

// Developer portal
export const KeyRound = make(Key01Icon, 'KeyRound');
export const Eye = make(ViewIcon, 'Eye');
export const EyeOff = make(ViewOffIcon, 'EyeOff');
export const Terminal = make(CommandLineIcon, 'Terminal');
export const BookOpen = make(Book02Icon, 'BookOpen');
export const Lock = make(LockPasswordIcon, 'Lock');
export const MoreVertical = make(MoreVerticalIcon, 'MoreVertical');
export const Calls = make(ArrowDataTransferHorizontalIcon, 'Calls');
export const Server = make(ServerStack01Icon, 'Server');
export const Hook = make(WebhookIcon, 'Hook');
export const LayoutDashboard = make(DashboardSquare01Icon, 'LayoutDashboard');
