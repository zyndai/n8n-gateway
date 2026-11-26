import { redirect } from 'next/navigation';

/** Analytics and the activity feed now live in Home's Overview. */
export default function ActivityPage() {
  redirect('/home?view=overview');
}
