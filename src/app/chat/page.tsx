import { redirect } from 'next/navigation'

export default function LegacyChatRedirectPage() {
  redirect('/patient/chat')
}
