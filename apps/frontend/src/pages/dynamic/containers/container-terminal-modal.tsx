import { PtyTerminal } from "~/components/extra/pty-terminal"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "~/components/ui/dialog"

export function ContainerTerminalModal({ cid, containerName, open, onOpenChange }: { cid: string; containerName: string | null; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="font-mono text-sm">Container terminal · {containerName}</DialogTitle>
          <DialogDescription>Interactive shell inside the running container.</DialogDescription>
        </DialogHeader>
        {open && containerName && <PtyTerminal cid={cid} containerId={containerName} heightClass="h-[460px]" />}
      </DialogContent>
    </Dialog>
  )
}
