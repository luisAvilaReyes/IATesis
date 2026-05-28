import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/hooks/useAuth'
import {
  useAdminUsers,
  useCreateUser,
  useUpdateUser,
  useDeactivateUser,
  type AdminProfile,
  type UserRole,
} from '@/hooks/useAdminUsers'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  Users, Loader2, Plus, Pencil, UserX, AlertTriangle, CheckCircle2,
} from 'lucide-react'



const ROLES: UserRole[] = ['estudiante', 'asesor', 'coordinador', 'admin']

type FormState = {
  full_name: string
  role: UserRole
  academic_program: string
  is_active: boolean
  email: string
  password: string
}

const emptyForm: FormState = {
  full_name: '',
  role: 'estudiante',
  academic_program: '',
  is_active: true,
  email: '',
  password: '',
}

function UserFormFields({
  form,
  setForm,
  isCreate,
  orcidId,
}: {
  form: FormState
  setForm: React.Dispatch<React.SetStateAction<FormState>>
  isCreate: boolean
  orcidId?: string | null
}) {
  const { t } = useTranslation()
  return (
    <div className="space-y-4 py-2">
      {isCreate && (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="user-email">{t('admin.email_label')}</Label>
            <Input
              id="user-email"
              type="email"
              value={form.email}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="user-password">{t('admin.password_label')}</Label>
            <Input
              id="user-password"
              type="password"
              minLength={6}
              value={form.password}
              onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
              required
            />
          </div>
        </>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="user-name">{t('admin.name_label')}</Label>
        <Input
          id="user-name"
          value={form.full_name}
          onChange={e => setForm(f => ({ ...f, full_name: e.target.value }))}
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label>{t('admin.program_label')}</Label>
        <Input
          value={form.academic_program}
          onChange={e => setForm(f => ({ ...f, academic_program: e.target.value }))}
          placeholder={t('admin.program_placeholder')}
        />
      </div>
      <div className="space-y-1.5">
        <Label>{t('admin.role_label')}</Label>
        <Select
          value={form.role}
          onValueChange={v => v && setForm(f => ({ ...f, role: v as UserRole }))}
        >
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            {ROLES.map(r => (
              <SelectItem key={r} value={r}>{t(`roles.${r}`)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {orcidId && (
        <div className="flex items-center justify-between rounded-lg border border-green-300 dark:border-green-800 bg-green-50 dark:bg-green-950/30 p-3">
          <div>
            <p className="text-sm font-medium text-green-700 dark:text-green-400">{t('admin.orcid_badge')}</p>
            <p className="text-xs text-green-600 dark:text-green-500">{orcidId}</p>
          </div>
          <Badge variant="outline" className="bg-green-100 text-green-700 border-green-300 dark:bg-green-900 dark:text-green-400">
            {t('admin.orcid_badge')}
          </Badge>
        </div>
      )}
      <div className="flex items-center justify-between rounded-lg border p-3">
        <div>
          <p className="text-sm font-medium">{t('admin.active_label')}</p>
          <p className="text-xs text-muted-foreground">
            {t('admin.active_desc')}
          </p>
        </div>
        <Button
          type="button"
          variant={form.is_active ? 'default' : 'outline'}
          size="sm"
          className={form.is_active ? 'bg-emerald-600 hover:bg-emerald-700' : ''}
          onClick={() => setForm(f => ({ ...f, is_active: !f.is_active }))}
        >
          {form.is_active ? (
            <><CheckCircle2 className="h-4 w-4 mr-1" /> {t('admin.active_button')}</>
          ) : (
            <><UserX className="h-4 w-4 mr-1" /> {t('admin.inactive_button')}</>
          )}
        </Button>
      </div>
    </div>
  )
}

export default function AdminPage() {
  const { role, user: currentUser } = useAuth()
  const { t } = useTranslation()
  const { data: users, isLoading, isError } = useAdminUsers()
  const createUser = useCreateUser()
  const updateUser = useUpdateUser()
  const deactivateUser = useDeactivateUser()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<AdminProfile | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [error, setError] = useState<string | null>(null)
  const [confirmDeactivate, setConfirmDeactivate] = useState<string | null>(null)

  const isAdmin = role === 'admin'

  const openCreate = () => {
    setEditing(null)
    setForm(emptyForm)
    setError(null)
    setDialogOpen(true)
  }

  const openEdit = (u: AdminProfile) => {
    setEditing(u)
    setForm({
      full_name: u.full_name,
      role: u.role,
      academic_program: u.academic_program ?? '',
      is_active: u.is_active ?? true,
      email: '',
      password: '',
    })
    setError(null)
    setDialogOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    try {
      if (editing) {
        await updateUser.mutateAsync({
          id: editing.id,
          full_name: form.full_name.trim(),
          role: form.role,
          academic_program: form.academic_program.trim() || null,
          is_active: form.is_active,
        })
      } else {
        if (!form.email || !form.password) {
          setError(t('admin.error_required'))
          return
        }
        await createUser.mutateAsync({
          email: form.email.trim(),
          password: form.password,
          full_name: form.full_name.trim(),
          role: form.role,
          academic_program: form.academic_program.trim() || undefined,
          is_active: form.is_active,
        })
      }
      setDialogOpen(false)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('admin.error_unknown'))
    }
  }

  const handleDeactivate = async () => {
    if (!confirmDeactivate) return
    try {
      await deactivateUser.mutateAsync(confirmDeactivate)
      setConfirmDeactivate(null)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('admin.error_unknown'))
    }
  }

  if (!isAdmin && role !== 'coordinador') {
    return <p className="text-muted-foreground p-4">{t('admin.restricted')}</p>
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Users className="h-5 w-5 text-violet-500 inline mr-2" />
          <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{t('app.administration')}</span>
          <h1 className="text-3xl font-bold mt-2">{t('admin.title')}</h1>
          <p className="text-muted-foreground">
            {isAdmin ? t('admin.desc_admin') : t('admin.desc_readonly')}
          </p>
        </div>
        {isAdmin && (
          <Button onClick={openCreate} className="bg-violet-600 hover:bg-violet-700 text-white gap-2">
            <Plus className="h-4 w-4" />
            {t('admin.new_user_button')}
          </Button>
        )}
      </div>

      <div className="rounded-xl border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40">
              <TableHead>{t('admin.col_name')}</TableHead>
              <TableHead>{t('admin.col_program')}</TableHead>
              <TableHead>{t('admin.col_role')}</TableHead>
              <TableHead>ORCID</TableHead>
              <TableHead>{t('admin.col_status')}</TableHead>
              <TableHead>{t('admin.col_created')}</TableHead>
              {isAdmin && <TableHead className="w-[120px] text-right">{t('admin.col_actions')}</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={isAdmin ? 7 : 6} className="h-32 text-center">
                  <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                </TableCell>
              </TableRow>
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={isAdmin ? 7 : 6} className="h-32 text-center text-red-500">
                  {t('admin.error_load')}
                </TableCell>
              </TableRow>
            ) : users?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={isAdmin ? 7 : 6} className="h-32 text-center text-muted-foreground">
                  {t('admin.empty')}
                </TableCell>
              </TableRow>
            ) : (
              users?.map(u => (
                <TableRow key={u.id} className={!u.is_active ? 'opacity-60' : ''}>
                  <TableCell className="font-medium">{u.full_name}</TableCell>
                  <TableCell className="text-muted-foreground">{u.academic_program ?? '—'}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{t(`roles.${u.role}`)}</Badge>
                  </TableCell>
                  <TableCell>
                    {u.orcid_id ? (
                      <Badge variant="outline" className="bg-green-50 text-green-700 border-green-300 dark:bg-green-950 dark:text-green-400">
                        {t('admin.orcid_badge')}
                      </Badge>
                    ) : (
                      <span className="text-sm text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {u.is_active !== false ? (
                      <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                        {t('admin.status_active')}
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="text-muted-foreground">{t('admin.status_inactive')}</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {new Date(u.created_at).toLocaleDateString('es-PE')}
                  </TableCell>
                  {isAdmin && (
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(u)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        {u.is_active !== false && u.id !== currentUser?.id && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-red-500 hover:text-red-600"
                            onClick={() => setConfirmDeactivate(u.id)}
                          >
                            <UserX className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Crear / Editar */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <form onSubmit={handleSave}>
            <DialogHeader>
              <DialogTitle>{editing ? t('admin.dialog_edit_title') : t('admin.dialog_create_title')}</DialogTitle>
              <DialogDescription>
                {editing ? t('admin.dialog_edit_desc') : t('admin.dialog_create_desc')}
              </DialogDescription>
            </DialogHeader>
            {error && (
              <div className="flex items-center gap-2 text-sm text-red-500 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 p-3 rounded-lg">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}
            <UserFormFields form={form} setForm={setForm} isCreate={!editing} orcidId={editing?.orcid_id} />
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                {t('admin.cancel')}
              </Button>
              <Button
                type="submit"
                disabled={createUser.isPending || updateUser.isPending}
                className="bg-violet-600 hover:bg-violet-700 text-white"
              >
                {(createUser.isPending || updateUser.isPending) ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : editing ? t('admin.save_changes') : t('admin.create_user')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirmar desactivar */}
      <Dialog open={!!confirmDeactivate} onOpenChange={() => setConfirmDeactivate(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-red-500 flex items-center gap-2">
              <UserX className="h-5 w-5" />
              {t('admin.deactivate_title')}
            </DialogTitle>
            <DialogDescription>
              {t('admin.deactivate_desc')}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirmDeactivate(null)}>{t('admin.cancel_deactivate')}</Button>
            <Button variant="destructive" onClick={handleDeactivate} disabled={deactivateUser.isPending}>
              {deactivateUser.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t('admin.deactivate_confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
