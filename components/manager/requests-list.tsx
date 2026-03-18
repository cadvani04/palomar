'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import type { ServiceRequest, Unit, Profile } from '@/lib/types'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Empty } from '@/components/ui/empty'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { FieldGroup, Field, FieldLabel } from '@/components/ui/field'
import { Search, Wrench, User, Home, Phone, Mail, Calendar, Loader2 } from 'lucide-react'
import { format } from 'date-fns'

interface RequestWithDetails extends ServiceRequest {
  unit: Pick<Unit, 'unit_number'>
  resident: Pick<Profile, 'first_name' | 'last_name' | 'phone' | 'email'>
}

interface RequestsListProps {
  requests: RequestWithDetails[]
}

const statusColors = {
  pending: 'bg-yellow-100 text-yellow-800',
  in_progress: 'bg-blue-100 text-blue-800',
  completed: 'bg-accent/20 text-accent',
  cancelled: 'bg-muted text-muted-foreground',
}

const priorityColors = {
  low: 'bg-muted text-muted-foreground',
  medium: 'bg-blue-100 text-blue-800',
  high: 'bg-orange-100 text-orange-800',
  emergency: 'bg-destructive text-destructive-foreground',
}

export function RequestsList({ requests }: RequestsListProps) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [selectedRequest, setSelectedRequest] = useState<RequestWithDetails | null>(null)
  const [loading, setLoading] = useState(false)
  const [managerNotes, setManagerNotes] = useState('')
  const [newStatus, setNewStatus] = useState('')
  const router = useRouter()
  const supabase = createClient()

  const filteredRequests = requests.filter((request) => {
    const searchLower = search.toLowerCase()
    const matchesSearch = 
      request.title.toLowerCase().includes(searchLower) ||
      request.unit?.unit_number?.toLowerCase().includes(searchLower) ||
      `${request.resident?.first_name || ''} ${request.resident?.last_name || ''}`.toLowerCase().includes(searchLower)
    const matchesStatus = statusFilter === 'all' || request.status === statusFilter
    return matchesSearch && matchesStatus
  })

  const handleOpenRequest = (request: RequestWithDetails) => {
    setSelectedRequest(request)
    setManagerNotes(request.manager_notes || '')
    setNewStatus(request.status)
  }

  const handleUpdateRequest = async () => {
    if (!selectedRequest) return
    setLoading(true)

    const updates: Record<string, unknown> = {
      status: newStatus,
      manager_notes: managerNotes,
    }

    if (newStatus === 'completed' && selectedRequest.status !== 'completed') {
      updates.completed_at = new Date().toISOString()
    }

    const { error } = await supabase
      .from('service_requests')
      .update(updates)
      .eq('id', selectedRequest.id)

    if (!error) {
      setSelectedRequest(null)
      router.refresh()
    }
    setLoading(false)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search requests..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {filteredRequests.length === 0 ? (
        <Empty>
          <Empty.Icon>
            <Wrench className="h-10 w-10" />
          </Empty.Icon>
          <Empty.Title>No requests found</Empty.Title>
          <Empty.Description>
            {search || statusFilter !== 'all' 
              ? 'Try different filters' 
              : 'Service requests from residents will appear here'}
          </Empty.Description>
        </Empty>
      ) : (
        <div className="grid gap-4">
          {filteredRequests.map((request) => (
            <Card 
              key={request.id} 
              className="hover:bg-muted/50 transition-colors cursor-pointer"
              onClick={() => handleOpenRequest(request)}
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="font-semibold truncate">{request.title}</h3>
                      <Badge className={priorityColors[request.priority]}>
                        {request.priority}
                      </Badge>
                      <Badge className={statusColors[request.status]}>
                        {request.status.replace('_', ' ')}
                      </Badge>
                    </div>
                    {request.description && (
                      <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                        {request.description}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Home className="h-4 w-4" />
                        <span>Unit {request.unit?.unit_number}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <User className="h-4 w-4" />
                        <span>{request.resident?.first_name} {request.resident?.last_name}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Calendar className="h-4 w-4" />
                        <span>{format(new Date(request.created_at), 'MMM d, yyyy')}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!selectedRequest} onOpenChange={(open) => !open && setSelectedRequest(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{selectedRequest?.title}</DialogTitle>
          </DialogHeader>
          {selectedRequest && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Badge className={priorityColors[selectedRequest.priority]}>
                  {selectedRequest.priority} priority
                </Badge>
                <Badge className={statusColors[selectedRequest.status]}>
                  {selectedRequest.status.replace('_', ' ')}
                </Badge>
              </div>

              {selectedRequest.description && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Description</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <p className="text-sm">{selectedRequest.description}</p>
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Resident Info</CardTitle>
                </CardHeader>
                <CardContent className="pt-0 space-y-2">
                  <div className="flex items-center gap-2 text-sm">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span>{selectedRequest.resident?.first_name} {selectedRequest.resident?.last_name}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Home className="h-4 w-4 text-muted-foreground" />
                    <span>Unit {selectedRequest.unit?.unit_number}</span>
                  </div>
                  {selectedRequest.resident?.phone && (
                    <div className="flex items-center gap-2 text-sm">
                      <Phone className="h-4 w-4 text-muted-foreground" />
                      <a href={`tel:${selectedRequest.resident.phone}`} className="text-primary hover:underline">
                        {selectedRequest.resident.phone}
                      </a>
                    </div>
                  )}
                  {selectedRequest.resident?.email && (
                    <div className="flex items-center gap-2 text-sm">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      <a href={`mailto:${selectedRequest.resident.email}`} className="text-primary hover:underline">
                        {selectedRequest.resident.email}
                      </a>
                    </div>
                  )}
                </CardContent>
              </Card>

              <FieldGroup>
                <Field>
                  <FieldLabel>Status</FieldLabel>
                  <Select value={newStatus} onValueChange={setNewStatus}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="in_progress">In Progress</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                      <SelectItem value="cancelled">Cancelled</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel>Manager Notes</FieldLabel>
                  <Textarea
                    value={managerNotes}
                    onChange={(e) => setManagerNotes(e.target.value)}
                    placeholder="Add notes about this request..."
                    rows={3}
                  />
                </Field>
              </FieldGroup>

              <div className="flex justify-end gap-3">
                <Button variant="outline" onClick={() => setSelectedRequest(null)}>
                  Cancel
                </Button>
                <Button onClick={handleUpdateRequest} disabled={loading}>
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Updating...
                    </>
                  ) : (
                    'Update Request'
                  )}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
