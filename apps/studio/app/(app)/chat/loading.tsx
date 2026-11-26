import { ChatLoading } from '@/components/chat-loading';

/** Covers /chat and /chat/<id>: a click shows the chat's layout (and the question just sent) at once, before the page is ready. */
export default function Loading() {
  return <ChatLoading />;
}
