import { useState } from "react";
import { Plus, Trash2, Loader2, Users } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/layout/PageHeader";
import { useTeamMembers, useInviteMember, useUpdateMemberRole, useRemoveMember } from "@/hooks/use-team";
import { useAuthStore } from "@/stores/auth.store";
import { formatDate } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { getErrorMessage } from "@/lib/api";
import type { TeamRole } from "@/types";

const inviteSchema = z.object({
  email: z.string().email("Enter a valid email"),
  role: z.enum(["ADMIN", "EDITOR", "VIEWER"]),
});
type InviteForm = z.infer<typeof inviteSchema>;


export default function TeamPage() {
  const { user } = useAuthStore();
  const { data: members, isLoading } = useTeamMembers();
  const inviteMember = useInviteMember();
  const updateRole = useUpdateMemberRole();
  const removeMember = useRemoveMember();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [removeId, setRemoveId] = useState<string | null>(null);

  const { register, handleSubmit, reset, setValue, watch, formState: { errors, isSubmitting } } = useForm<InviteForm>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { role: "VIEWER" },
  });

  async function onInvite(data: InviteForm) {
    try {
      await inviteMember.mutateAsync(data);
      reset();
      setInviteOpen(false);
      toast({ title: "Invitation sent" });
    } catch (err) {
      toast({ variant: "destructive", title: "Failed to invite", description: getErrorMessage(err) });
    }
  }

  async function handleRoleChange(userId: string, role: TeamRole) {
    try {
      await updateRole.mutateAsync({ userId, role });
      toast({ title: "Role updated" });
    } catch (err) {
      toast({ variant: "destructive", title: "Failed to update role", description: getErrorMessage(err) });
    }
  }

  async function handleRemove(userId: string) {
    try {
      await removeMember.mutateAsync(userId);
      setRemoveId(null);
      toast({ title: "Member removed" });
    } catch (err) {
      toast({ variant: "destructive", title: "Failed to remove member", description: getErrorMessage(err) });
    }
  }

  return (
    <div>
      <PageHeader
        title="Team Settings"
        description="Manage members and their access levels"
        action={
          <Button size="sm" onClick={() => setInviteOpen(true)}>
            <Plus className="h-4 w-4" /> Invite member
          </Button>
        }
      />

      <div className="p-6">
        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-lg" />)}
          </div>
        ) : members && members.length > 0 ? (
          <div className="rounded-lg border border-border divide-y divide-border overflow-hidden">
            {members.map((member) => {
              const isMe = member.userId === user?.id;
              const initials = member.user.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
              return (
                <div key={member.userId} className="flex items-center gap-4 px-4 py-3">
                  <Avatar className="h-8 w-8 shrink-0">
                    <AvatarFallback className="text-xs">{initials}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-sm truncate">{member.user.name}</p>
                      {isMe && <Badge variant="outline" className="text-[10px]">you</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground">{member.user.email} · Joined {formatDate(member.joinedAt)}</p>
                  </div>
                  <Select
                    value={member.role}
                    onValueChange={(v) => handleRoleChange(member.userId, v as TeamRole)}
                    disabled={isMe}
                  >
                    <SelectTrigger className="w-28 h-7 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ADMIN">Admin</SelectItem>
                      <SelectItem value="EDITOR">Editor</SelectItem>
                      <SelectItem value="VIEWER">Viewer</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 hover:text-destructive"
                    disabled={isMe}
                    onClick={() => setRemoveId(member.userId)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-16">
            <Users className="h-8 w-8 text-muted-foreground" />
            <p className="mt-2 text-sm font-medium">No team members</p>
            <Button size="sm" className="mt-4" onClick={() => setInviteOpen(true)}>
              <Plus className="h-4 w-4" /> Invite member
            </Button>
          </div>
        )}
      </div>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Invite team member</DialogTitle>
            <DialogDescription>They'll receive an email invitation to join your team.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(onInvite)} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input type="email" placeholder="colleague@company.com" {...register("email")} />
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select value={watch("role")} onValueChange={(v) => setValue("role", v as TeamRole)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ADMIN">Admin — full access</SelectItem>
                  <SelectItem value="EDITOR">Editor — read & write secrets</SelectItem>
                  <SelectItem value="VIEWER">Viewer — read only</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send invite"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!removeId} onOpenChange={() => setRemoveId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove member?</AlertDialogTitle>
            <AlertDialogDescription>They'll immediately lose access to all team projects and secrets.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive hover:bg-destructive/90" onClick={() => removeId && handleRemove(removeId)}>
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
