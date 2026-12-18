export default function Erreur({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-600 dark:bg-red-950 dark:text-red-300">{message}</p>
  )
}
