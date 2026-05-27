import React, { useState, useRef } from 'react'
import { useTemplates, useCreateTemplate, useDeleteTemplate } from '@/hooks/useTemplates'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Dialog, DialogContent, DialogDescription,
  DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import {
  Table, TableBody, TableCell, TableHead,
  TableHeader, TableRow,
} from '@/components/ui/table'
import {
  Plus, BookOpen, Trash2, Upload, FileText,
  AlertTriangle, Loader2, Eye, CalendarDays, Sparkles
} from 'lucide-react'
import { getSignedDocumentUrl } from '@/lib/storage'

// ── Upload Dropzone ────────────────────────────────────────────────
function FileDropzone({
  file, onFile
}: { file: File | null; onFile: (f: File | null) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  const [drag, setDrag] = useState(false)

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDrag(false)
    const f = e.dataTransfer.files[0]
    if (f && (f.type === 'application/pdf' || f.name.endsWith('.docx'))) onFile(f)
  }

  return (
    <div
      onClick={() => ref.current?.click()}
      onDragOver={e => { e.preventDefault(); setDrag(true) }}
      onDragLeave={() => setDrag(false)}
      onDrop={handleDrop}
      className={`relative flex flex-col items-center justify-center gap-3 border-2 border-dashed rounded-xl p-8 cursor-pointer transition-all
        ${drag
          ? 'border-violet-500 bg-violet-50 dark:bg-violet-950/30'
          : 'border-muted-foreground/20 hover:border-violet-400 hover:bg-muted/40'
        }`}
    >
      <input
        ref={ref}
        type="file"
        accept=".pdf,.docx"
        className="hidden"
        onChange={e => onFile(e.target.files?.[0] ?? null)}
      />
      {file ? (
        <>
          <FileText className="h-8 w-8 text-violet-500" />
          <div className="text-center">
            <p className="text-sm font-medium text-foreground truncate max-w-[200px]">{file.name}</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {(file.size / 1024 / 1024).toFixed(2)} MB
            </p>
          </div>
          <Button
            type="button" variant="ghost" size="sm"
            className="text-red-500 hover:text-red-600 text-xs"
            onClick={e => { e.stopPropagation(); onFile(null) }}
          >
            Quitar archivo
          </Button>
        </>
      ) : (
        <>
          <Upload className="h-8 w-8 text-muted-foreground/60" />
          <div className="text-center">
            <p className="text-sm font-medium text-foreground">Arrastra o haz clic para subir</p>
            <p className="text-xs text-muted-foreground mt-0.5">PDF o DOCX • Máx. 50 MB</p>
          </div>
        </>
      )}
    </div>
  )
}

// ── Create Dialog ──────────────────────────────────────────────────
function CreateTemplateDialog() {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [program, setProgram] = useState('')
  const [maxGrade, setMaxGrade] = useState('20')
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)

  const { mutateAsync, isPending } = useCreateTemplate()

  const reset = () => {
    setName(''); setProgram(''); setMaxGrade('20'); setFile(null); setError(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!name.trim() || !program.trim()) {
      setError('El nombre y el programa son obligatorios.')
      return
    }
    try {
      await mutateAsync({
        fields: { name, program, max_grade: parseFloat(maxGrade) },
        file,
      })
      reset()
      setOpen(false)
    } catch (err: any) {
      setError(err.message ?? 'Error al crear la plantilla.')
    }
  }

  return (
    <Dialog open={open} onOpenChange={v => { setOpen(v); if (!v) reset() }}>
      <DialogTrigger asChild>
        <Button className="bg-violet-600 hover:bg-violet-700 text-white gap-2">
          <Plus className="h-4 w-4" />
          Nueva Plantilla
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Nueva Plantilla de Tesis</DialogTitle>
          <DialogDescription>
            Sube el documento base (Word/PDF) con la estructura y rúbrica que usarán los estudiantes.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-5 py-2">
          {error && (
            <div className="flex items-center gap-2 text-sm text-red-500 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 p-3 rounded-lg">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="tpl-name">Nombre de la Plantilla</Label>
              <Input
                id="tpl-name"
                placeholder="Ej: Tesis de Ingeniería 2025"
                value={name}
                onChange={e => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tpl-program">Programa Académico</Label>
              <Input
                id="tpl-program"
                placeholder="Ej: Ingeniería de Sistemas"
                value={program}
                onChange={e => setProgram(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tpl-grade">Nota Máxima</Label>
              <Input
                id="tpl-grade"
                type="number"
                min="1" max="100" step="0.5"
                value={maxGrade}
                onChange={e => setMaxGrade(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Documento Plantilla</Label>
            <FileDropzone file={file} onFile={setFile} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="bg-violet-600 hover:bg-violet-700 text-white"
            >
              {isPending ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Guardando...</>
              ) : 'Guardar Plantilla'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ── Main Page ──────────────────────────────────────────────────────
export default function TemplatesPage() {
  const { data: templates, isLoading, isError } = useTemplates()
  const { mutate: deleteTemplate, isPending: deleting } = useDeleteTemplate()
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  const handleView = async (storagePath: string) => {
    const url = await getSignedDocumentUrl(storagePath)
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  const handleDelete = () => {
    if (!confirmDelete) return
    deleteTemplate(confirmDelete)
    setConfirmDelete(null)
  }

  return (
    <div className="space-y-8 max-w-6xl mx-auto">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <BookOpen className="h-5 w-5 text-violet-500" />
            <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Módulo 02</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Plantillas de Tesis</h1>
          <p className="text-muted-foreground mt-1">
            Gestiona los documentos base, rúbricas y estructuras esperadas por programa académico.
          </p>
        </div>
        <CreateTemplateDialog />
      </div>

      {/* Table */}
      <div className="rounded-xl border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-[35%]">Nombre</TableHead>
              <TableHead>Programa</TableHead>
              <TableHead className="text-center">Versión</TableHead>
              <TableHead className="text-center">Nota Máx.</TableHead>
              <TableHead>Documento</TableHead>
              <TableHead>Estructura IA</TableHead>
              <TableHead className="text-right">Creado</TableHead>
              <TableHead className="w-[100px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={8} className="h-40 text-center">
                  <Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
                </TableCell>
              </TableRow>
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={8} className="h-40 text-center text-red-500">
                  Error al cargar las plantillas.
                </TableCell>
              </TableRow>
            ) : templates?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8}>
                  <div className="flex flex-col items-center justify-center h-40 text-muted-foreground gap-3">
                    <BookOpen className="h-10 w-10 opacity-20" />
                    <p className="text-sm">No hay plantillas creadas todavía.</p>
                    <p className="text-xs opacity-60">Usa el botón "Nueva Plantilla" para empezar.</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              templates?.map(t => (
                <TableRow key={t.id} className="group">
                  <TableCell className="font-medium">{t.name}</TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="font-normal">{t.program}</Badge>
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant="outline">v{t.version}</Badge>
                  </TableCell>
                  <TableCell className="text-center font-mono">{t.max_grade}</TableCell>
                  <TableCell>
                    {t.storage_path ? (
                      <span className="flex items-center gap-1.5 text-sm text-violet-600 dark:text-violet-400">
                        <FileText className="h-3.5 w-3.5" />
                        {t.storage_path.split('/').pop()}
                      </span>
                    ) : (
                      <span className="text-muted-foreground text-sm">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {t.extracted_structure ? (
                      <Badge className="bg-emerald-100 text-emerald-700 text-xs gap-1">
                        <Sparkles className="h-3 w-3" />
                        Extraída
                      </Badge>
                    ) : t.storage_path ? (
                      <Badge variant="outline" className="text-xs">Procesando...</Badge>
                    ) : (
                      <span className="text-muted-foreground text-sm">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right text-sm text-muted-foreground">
                    <span className="flex items-center justify-end gap-1">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {new Date(t.created_at).toLocaleDateString('es-PE')}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {t.storage_path && (
                        <Button
                          variant="ghost" size="icon" className="h-8 w-8"
                          onClick={() => handleView(t.storage_path!)}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      )}
                      <Button
                        variant="ghost" size="icon"
                        className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                        onClick={() => setConfirmDelete(t.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Confirm Delete Dialog */}
      <Dialog open={!!confirmDelete} onOpenChange={() => setConfirmDelete(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-500">
              <AlertTriangle className="h-5 w-5" />
              Eliminar Plantilla
            </DialogTitle>
            <DialogDescription>
              Esta acción es irreversible. ¿Deseas eliminar esta plantilla y su archivo asociado?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>Cancelar</Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Eliminando...</> : 'Sí, eliminar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  )
}
