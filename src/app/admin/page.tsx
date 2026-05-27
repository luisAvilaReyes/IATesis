import { useState } from 'react'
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

const roleLabels: Record<UserRole, string> = {
  estudiante: 'Estudiante',
  asesor: 'Asesor',
  coordinador: 'Coordinador',
  admin: 'Administrador',
}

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
}: {
  form: FormState
  setForm: React.Dispatch<React.SetStateAction<FormState>>
  isCreate: boolean
}) {
  return (
    <div className="space-y-4 py-2">
      {isCreate && (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="user-email">Correo electrónico</Label>
            <Input
              id="user-email"
              type="email"
              value={form.email}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="user-password">Contraseña temporal</Label>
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
        <Label htmlFor="user-name">Nombre completo</Label>
        <Input
          id="user-name"
          value={form.full_name}
          onChange={e => setForm(f => ({ ...f, full_name: e.target.value }))}
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label>Programa académico</Label>
        <Input
          value={form.academic_program}
          onChange={e => setForm(f => ({ ...f, academic_program: e.target.value }))}
          placeholder="Opcional"
        />
      </div>
      <div className="space-y-1.5">
        <Label>Rol</Label>
        <Select
          value={form.role}
          onValueChange={v => v && setForm(f => ({ ...f, role: v as UserRole }))}
        >
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            {ROLES.map(r => (
              <SelectItem key={r} value={r}>{roleLabels[r]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex items-center justify-between rounded-lg border p-3">
        <div>
          <p className="text-sm font-medium">Usuario activo</p>
          <p className="text-xs text-muted-foreground">
            Si está inactivo, no podrá iniciar sesión.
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
            <><CheckCircle2 className="h-4 w-4 mr-1" /> Activo</>
          ) : (
            <><UserX className="h-4 w-4 mr-1" /> Inactivo</>
          )}
        </Button>
      </div>
    </div>
  )
}

export default function AdminPage() {
  const { role, user: currentUser } = useAuth()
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
          setError('Correo y contraseña son obligatorios.')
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
      setError(err instanceof Error ? err.message : 'Error al guardar')
    }
  }

  const handleDeactivate = async () => {
    if (!confirmDeactivate) return
    try {
      await deactivateUser.mutateAsync(confirmDeactivate)
      setConfirmDeactivate(null)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al desactivar')
    }
  }

  if (!isAdmin && role !== 'coordinador') {
    return <p className="text-muted-foreground p-4">Acceso restringido.</p>
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Users className="h-5 w-5 text-violet-500 inline mr-2" />
          <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Administración</span>
          <h1 className="text-3xl font-bold mt-2">Usuarios</h1>
          <p className="text-muted-foreground">
            {isAdmin
              ? 'Crea, edita y desactiva usuarios del sistema.'
              : 'Vista de solo lectura (solo admin puede editar).'}
          </p>
        </div>
        {isAdmin && (
          <Button onClick={openCreate} className="bg-violet-600 hover:bg-violet-700 text-white gap-2">
            <Plus className="h-4 w-4" />
            Nuevo usuario
          </Button>
        )}
      </div>

      <div className="rounded-xl border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40">
              <TableHead>Nombre</TableHead>
              <TableHead>Programa</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Registro</TableHead>
              {isAdmin && <TableHead className="w-[120px] text-right">Acciones</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={isAdmin ? 6 : 5} className="h-32 text-center">
                  <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                </TableCell>
              </TableRow>
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={isAdmin ? 6 : 5} className="h-32 text-center text-red-500">
                  Error al cargar usuarios. ¿Aplicaste la migración 003?
                </TableCell>
              </TableRow>
            ) : users?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={isAdmin ? 6 : 5} className="h-32 text-center text-muted-foreground">
                  No hay usuarios registrados.
                </TableCell>
              </TableRow>
            ) : (
              users?.map(u => (
                <TableRow key={u.id} className={!u.is_active ? 'opacity-60' : ''}>
                  <TableCell className="font-medium">{u.full_name}</TableCell>
                  <TableCell className="text-muted-foreground">{u.academic_program ?? '—'}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{roleLabels[u.role]}</Badge>
                  </TableCell>
                  <TableCell>
                    {u.is_active !== false ? (
                      <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                        Activo
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="text-muted-foreground">Inactivo</Badge>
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
              <DialogTitle>{editing ? 'Editar usuario' : 'Nuevo usuario'}</DialogTitle>
              <DialogDescription>
                {editing
                  ? 'Modifica nombre, rol y estado del usuario.'
                  : 'Se creará la cuenta en Supabase Auth y su perfil.'}
              </DialogDescription>
            </DialogHeader>
            {error && (
              <div className="flex items-center gap-2 text-sm text-red-500 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 p-3 rounded-lg">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}
            <UserFormFields form={form} setForm={setForm} isCreate={!editing} />
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={createUser.isPending || updateUser.isPending}
                className="bg-violet-600 hover:bg-violet-700 text-white"
              >
                {(createUser.isPending || updateUser.isPending) ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : editing ? 'Guardar cambios' : 'Crear usuario'}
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
              Desactivar usuario
            </DialogTitle>
            <DialogDescription>
              El usuario no podrá iniciar sesión. Puedes reactivarlo editando su perfil.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirmDeactivate(null)}>Cancelar</Button>
            <Button variant="destructive" onClick={handleDeactivate} disabled={deactivateUser.isPending}>
              {deactivateUser.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Desactivar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
