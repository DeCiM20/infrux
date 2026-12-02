import { useNavigate } from "react-router-dom"
import { InstanceForm } from "~/components/extra/instance-form"
import { PageHeading } from "~/components/extra/page-heading"

export default function AddInstancePage() {
  const navigate = useNavigate()

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <PageHeading
        title="Add server instance"
        description="Configure an SSH connection to manage a VPS instance."
      />
      <InstanceForm onSuccess={() => navigate("/")} />
    </div>
  )
}
