'use client'

import type { ServiceRequest } from '@/lib/types'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Empty } from '@/components/ui/empty'
import { Wrench, Calendar, Clock, CheckCircle2, XCircle } from 'lucide-react'
import { format } from 'date-fns'

interface ResidentRequestsListProps {
  requests: ServiceRequest[]
}

const statusConfig = {
  pending: { label: 'Pending', color: 'bg-yellow-100 text-yellow-800', icon: Clock },
  in_progress: { label: 'In Progress', color: 'bg-blue-100 text-blue-800', icon: Wrench },
  completed: { label: 'Completed', color: 'bg-accent/20 text-accent', icon: CheckCircle2 },
  cancelled: { label: 'Cancelled', color: 'bg-muted text-muted-foreground', icon: XCircle },
}

const priorityColors = {
  low: 'bg-muted text-muted-foreground',
  medium: 'bg-blue-100 text-blue-800',
  high: 'bg-orange-100 text-orange-800',
  emergency: 'bg-destructive text-destructive-foreground',
}

export function ResidentRequestsList({ requests }: ResidentRequestsListProps) {
  if (requests.length === 0) {
    return (
      <Empty>
        <Empty.Icon>
          <Wrench className="h-10 w-10" />
        </Empty.Icon>
        <Empty.Title>No service requests</Empty.Title>
        <Empty.Description>
          Submit a request when you need maintenance or repairs
        </Empty.Description>
      </Empty>
    )
  }

  return (
    <div className="space-y-4">
      {requests.map((request) => {
        const status = statusConfig[request.status]
        const StatusIcon = status.icon
        
        return (
          <Card key={request.id}>
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-4 mb-3">
                <div>
                  <h3 className="font-semibold">{request.title}</h3>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                    <Calendar className="h-3 w-3" />
                    <span>Submitted {format(new Date(request.created_at), 'MMM d, yyyy')}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className={priorityColors[request.priority]}>
                    {request.priority}
                  </Badge>
                  <Badge className={status.color}>
                    <StatusIcon className="h-3 w-3 mr-1" />
                    {status.label}
                  </Badge>
                </div>
              </div>

              {request.description && (
                <p className="text-sm text-muted-foreground mb-3">
                  {request.description}
                </p>
              )}

              {request.manager_notes && (
                <div className="pt-3 border-t border-border">
                  <p className="text-xs font-medium text-muted-foreground mb-1">Manager Notes:</p>
                  <p className="text-sm">{request.manager_notes}</p>
                </div>
              )}

              {request.completed_at && (
                <div className="pt-3 border-t border-border">
                  <p className="text-sm text-muted-foreground flex items-center gap-1">
                    <CheckCircle2 className="h-4 w-4 text-accent" />
                    Completed on {format(new Date(request.completed_at), 'MMMM d, yyyy')}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
