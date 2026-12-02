import { Spinner } from "~/components/extra/spinner"

export default function LoadingPage() {
  return (
    <div className="flex min-h-screen w-full items-center justify-center">
      <Spinner size={24} />
    </div>
  )
}
