"use client"

import { useEffect, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Eye, Edit, Trash2 } from "lucide-react"
import { bookingService, type Booking } from "@/lib/supabase"
import { format } from "date-fns"

const statusConfig = {
  confirmed: { variant: "default" as const, label: "Confirmed" },
  "checked-in": { variant: "secondary" as const, label: "Checked In" },
  "checked-out": { variant: "outline" as const, label: "Checked Out" },
  pending: { variant: "destructive" as const, label: "Pending" },
}

export function RecentBookings() {
  const [bookings, setBookings] = useState<Booking[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function fetchBookings() {
      try {
        setError(null)
        const data = await bookingService.getBookings()
        setBookings(data.slice(0, 5)) // Show only recent 5 bookings
      } catch (error) {
        console.error("Error fetching bookings:", error)
        setError("Failed to load bookings")
      } finally {
        setLoading(false)
      }
    }

    fetchBookings()
  }, [])

  if (loading) {
    return <div className="text-center py-4 text-muted-foreground">Loading bookings...</div>
  }

  if (error) {
    return <div className="text-center py-4 text-red-600">{error}</div>
  }

  if (bookings.length === 0) {
    return <div className="text-center py-4 text-muted-foreground">No bookings found</div>
  }

  return (
    <div className="space-y-4">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="text-foreground">Booking ID</TableHead>
            <TableHead className="text-foreground">Guest</TableHead>
            <TableHead className="text-foreground">Room</TableHead>
            <TableHead className="text-foreground">Check-in</TableHead>
            <TableHead className="text-foreground">Check-out</TableHead>
            <TableHead className="text-foreground">Status</TableHead>
            <TableHead className="text-foreground">Amount</TableHead>
            <TableHead className="text-foreground">Staff</TableHead>
            <TableHead className="text-foreground">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {bookings.map((booking) => (
            <TableRow key={booking.id}>
              <TableCell className="font-medium text-foreground">{booking.booking_number}</TableCell>
              <TableCell className="text-foreground">{booking.guest?.name || "Unknown Guest"}</TableCell>
              <TableCell className="text-foreground">{booking.room?.number || "N/A"}</TableCell>
              <TableCell className="text-foreground">{format(new Date(booking.check_in), "MMM dd, yyyy")}</TableCell>
              <TableCell className="text-foreground">{format(new Date(booking.check_out), "MMM dd, yyyy")}</TableCell>
              <TableCell>
                <Badge variant={statusConfig[booking.status as keyof typeof statusConfig]?.variant || "outline"}>
                  {statusConfig[booking.status as keyof typeof statusConfig]?.label || booking.status}
                </Badge>
              </TableCell>
              <TableCell className="text-foreground">₹{booking.total_amount.toLocaleString()}</TableCell>
              <TableCell className="text-foreground">{booking.staff?.name || "N/A"}</TableCell>
              <TableCell>
                <div className="flex gap-2">
                  <Button variant="ghost" size="icon">
                    <Eye className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon">
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
