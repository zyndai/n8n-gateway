import { redirect } from 'next/navigation';

/** The list of assistants is Home now (PRD §5). */
export default function AgentsRedirect() {
  redirect('/home');
}
