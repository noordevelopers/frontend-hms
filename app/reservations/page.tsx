"use client"

import { useState, useEffect } from "react"
import { DashboardLayout } from "@/components/dashboard-layout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import {
  Plus,
  Edit,
  Trash2,
  Eye,
  CalendarIcon,
  Grid,
  Clock,
  CheckCircle,
  Phone,
  Mail,
  User,
  CreditCard,
} from "lucide-react"
import { format, startOfMonth, endOfMonth, eachDayOfInterval, parseISO } from "date-fns"
import { cn } from "@/lib/utils"
import { reservationService, roomService, staffService, type Reservation, type Room, type Staff } from "@/lib/supabase"
import { useToast } from "@/hooks/use-toast"

const statusConfig = {
  confirmed: { variant: "default" as const, label: "Confirmed", icon: CheckCircle },
  pending: { variant: "secondary" as const, label: "Pending", icon: Clock },
  cancelled: { variant: "destructive" as const, label: "Cancelled", icon: Trash2 },
  "checked-in": { variant: "outline" as const, label: "Checked In", icon: CheckCircle },
}

export default function ReservationsPage() {
  const [searchTerm, setSearchTerm] = useState("")
  const [filterStatus, setFilterStatus] = useState("all")
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isDayViewDialogOpen, setIsDayViewDialogOpen] = useState(false)
  const [selectedReservation, setSelectedReservation] = useState<Reservation | null>(null)
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [selectedDateReservations, setSelectedDateReservations] = useState<Reservation[]>([])
  const [checkInDate, setCheckInDate] = useState<Date>()
  const [checkOutDate, setCheckOutDate] = useState<Date>()
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [staff, setStaff] = useState<Staff[]>([])
  const [loading, setLoading] = useState(true)
  const [currentMonth, setCurrentMonth] = useState(new Date())

  const { toast } = useToast()

  useEffect(() => {
    async function fetchData() {
      try {
        const [reservationsData, roomsData, staffData] = await Promise.all([
          reservationService.getReservations(),
          roomService.getRooms(),
          staffService.getStaff(),
        ])
        setReservations(reservationsData)
        setRooms(roomsData)
        setStaff(staffData)
      } catch (error) {
        console.error("Error fetching data:", error)
        toast({
          title: "Error",
          description: "Failed to load data",
          variant: "destructive",
        })
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [toast])

  const filteredReservations = reservations.filter((reservation) => {
    const matchesSearch =
      reservation.guest?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      reservation.reservation_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      reservation.room?.number?.includes(searchTerm)
    const matchesStatus = filterStatus === "all" || reservation.status === filterStatus
    return matchesSearch && matchesStatus
  })

  // Calendar view data
  const monthStart = startOfMonth(currentMonth)
  const monthEnd = endOfMonth(currentMonth)
  const monthDays = eachDayOfInterval({ start: monthStart, end: monthEnd })

  const getReservationsForDay = (day: Date) => {
    return reservations.filter((reservation) => {
      const checkIn = parseISO(reservation.check_in)
      const checkOut = parseISO(reservation.check_out)
      return day >= checkIn && day <= checkOut
    })
  }

  const handleViewReservation = (reservation: Reservation) => {
    setSelectedReservation(reservation)
    setIsViewDialogOpen(true)
  }

  const handleEditReservation = (reservation: Reservation) => {
    setSelectedReservation(reservation)
    setCheckInDate(parseISO(reservation.check_in))
    setCheckOutDate(parseISO(reservation.check_out))
    setIsEditDialogOpen(true)
  }

  const handleDeleteReservation = (reservation: Reservation) => {
    setSelectedReservation(reservation)
    setIsDeleteDialogOpen(true)
  }

  const confirmDeleteReservation = async () => {
    if (!selectedReservation) return

    try {
      // Here you would call the delete API
      // await reservationService.deleteReservation(selectedReservation.id)

      setReservations(reservations.filter((r) => r.id !== selectedReservation.id))
      toast({
        title: "Success",
        description: "Reservation deleted successfully",
      })
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete reservation",
        variant: "destructive",
      })
    } finally {
      setIsDeleteDialogOpen(false)
      setSelectedReservation(null)
    }
  }

  const handleDayClick = (day: Date) => {
    const dayReservations = getReservationsForDay(day)
    setSelectedDate(day)
    setSelectedDateReservations(dayReservations)
    setIsDayViewDialogOpen(true)
  }

  if (loading) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <div className="text-lg text-muted-foreground">Loading reservations...</div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Reservation Management</h1>
            <p className="text-muted-foreground">Manage hotel reservations and advance bookings</p>
          </div>
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="w-4 h-4 mr-2" />
                New Reservation
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[600px]">
              <DialogHeader>
                <DialogTitle>Create New Reservation</DialogTitle>
                <DialogDescription>Add a new reservation to the system.</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4 max-h-[60vh] overflow-y-auto">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="guest-name">Guest Name</Label>
                    <Input id="guest-name" placeholder="John Doe" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone</Label>
                    <Input id="phone" placeholder="+91 9876543210" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" placeholder="john@example.com" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="room">Room</Label>
                    <Select>
                      <SelectTrigger>
                        <SelectValue placeholder="Select room" />
                      </SelectTrigger>
                      <SelectContent>
                        {rooms
                          .filter((r) => r.status === "available")
                          .map((room) => (
                            <SelectItem key={room.id} value={room.id}>
                              {room.number} - {room.type} (₹{room.price})
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="staff">Assigned Staff</Label>
                    <Select>
                      <SelectTrigger>
                        <SelectValue placeholder="Select staff" />
                      </SelectTrigger>
                      <SelectContent>
                        {staff.map((member) => (
                          <SelectItem key={member.id} value={member.id}>
                            {member.name} - {member.role}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Check-in Date</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant={"outline"}
                          className={cn(
                            "w-full justify-start text-left font-normal",
                            !checkInDate && "text-muted-foreground",
                          )}
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {checkInDate ? format(checkInDate, "PPP") : <span>Pick a date</span>}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <Calendar mode="single" selected={checkInDate} onSelect={setCheckInDate} initialFocus />
                      </PopoverContent>
                    </Popover>
                  </div>
                  <div className="space-y-2">
                    <Label>Check-out Date</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant={"outline"}
                          className={cn(
                            "w-full justify-start text-left font-normal",
                            !checkOutDate && "text-muted-foreground",
                          )}
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {checkOutDate ? format(checkOutDate, "PPP") : <span>Pick a date</span>}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <Calendar mode="single" selected={checkOutDate} onSelect={setCheckOutDate} initialFocus />
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="amount">Total Amount</Label>
                    <Input id="amount" type="number" placeholder="12500" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="advance">Advance</Label>
                    <Input id="advance" type="number" placeholder="5000" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="payment-method">Payment Method</Label>
                  <Select>
                    <SelectTrigger>
                      <SelectValue placeholder="Select payment method" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cash">Cash</SelectItem>
                      <SelectItem value="card">Card</SelectItem>
                      <SelectItem value="upi">UPI</SelectItem>
                      <SelectItem value="bank-transfer">Bank Transfer</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="special-requests">Special Requests</Label>
                  <Textarea id="special-requests" placeholder="Any special requests or notes..." />
                </div>
              </div>
              <DialogFooter>
                <Button type="submit" onClick={() => setIsAddDialogOpen(false)}>
                  Create Reservation
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-foreground">Total Reservations</CardTitle>
              <CalendarIcon className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{reservations.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-foreground">Confirmed</CardTitle>
              <CheckCircle className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">
                {reservations.filter((r) => r.status === "confirmed").length}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-foreground">Pending</CardTitle>
              <Clock className="h-4 w-4 text-yellow-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">
                {reservations.filter((r) => r.status === "pending").length}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-foreground">Total Value</CardTitle>
              <CalendarIcon className="h-4 w-4 text-purple-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-purple-600">
                ₹{reservations.reduce((sum, r) => sum + r.total_amount, 0).toLocaleString()}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Reservation Views */}
        <Card>
          <CardHeader>
            <CardTitle className="text-foreground">Reservations</CardTitle>
            <CardDescription>View reservations in table or calendar format</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="table" className="space-y-4">
              <div className="flex items-center justify-between">
                <TabsList>
                  <TabsTrigger value="table">
                    <Grid className="w-4 h-4 mr-2" />
                    Table View
                  </TabsTrigger>
                  <TabsTrigger value="calendar">
                    <CalendarIcon className="w-4 h-4 mr-2" />
                    Calendar View
                  </TabsTrigger>
                </TabsList>

                <div className="flex gap-4">
                  <Input
                    placeholder="Search reservations..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-[300px]"
                  />
                  <Select value={filterStatus} onValueChange={setFilterStatus}>
                    <SelectTrigger className="w-[180px]">
                      <SelectValue placeholder="Filter by status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="confirmed">Confirmed</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="cancelled">Cancelled</SelectItem>
                      <SelectItem value="checked-in">Checked In</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <TabsContent value="table">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-foreground">Reservation ID</TableHead>
                      <TableHead className="text-foreground">Guest</TableHead>
                      <TableHead className="text-foreground">Room</TableHead>
                      <TableHead className="text-foreground">Check-in</TableHead>
                      <TableHead className="text-foreground">Check-out</TableHead>
                      <TableHead className="text-foreground">Status</TableHead>
                      <TableHead className="text-foreground">Amount</TableHead>
                      <TableHead className="text-foreground">Advance</TableHead>
                      <TableHead className="text-foreground">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredReservations.map((reservation) => {
                      const StatusIcon =
                        statusConfig[reservation.status as keyof typeof statusConfig]?.icon || CheckCircle
                      return (
                        <TableRow key={reservation.id}>
                          <TableCell className="font-medium text-foreground">
                            {reservation.reservation_number}
                          </TableCell>
                          <TableCell>
                            <div>
                              <div className="font-medium text-foreground">{reservation.guest?.name || "Unknown"}</div>
                              <div className="text-sm text-muted-foreground">{reservation.guest?.phone}</div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div>
                              <div className="font-medium text-foreground">{reservation.room?.number || "N/A"}</div>
                              <div className="text-sm text-muted-foreground">{reservation.room?.type}</div>
                            </div>
                          </TableCell>
                          <TableCell className="text-foreground">
                            {format(parseISO(reservation.check_in), "MMM dd, yyyy")}
                          </TableCell>
                          <TableCell className="text-foreground">
                            {format(parseISO(reservation.check_out), "MMM dd, yyyy")}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                statusConfig[reservation.status as keyof typeof statusConfig]?.variant || "outline"
                              }
                            >
                              <StatusIcon className="w-3 h-3 mr-1" />
                              {statusConfig[reservation.status as keyof typeof statusConfig]?.label ||
                                reservation.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-foreground">
                            ₹{reservation.total_amount.toLocaleString()}
                          </TableCell>
                          <TableCell className="text-foreground">
                            ₹{reservation.advance_amount.toLocaleString()}
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Button variant="ghost" size="icon" onClick={() => handleViewReservation(reservation)}>
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => handleEditReservation(reservation)}>
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => handleDeleteReservation(reservation)}>
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </TabsContent>

              <TabsContent value="calendar">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold">{format(currentMonth, "MMMM yyyy")}</h3>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1))
                        }
                      >
                        Previous
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setCurrentMonth(new Date())}>
                        Today
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1))
                        }
                      >
                        Next
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-7 gap-2">
                    {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                      <div key={day} className="p-2 text-center font-medium text-sm text-muted-foreground">
                        {day}
                      </div>
                    ))}

                    {monthDays.map((day) => {
                      const dayReservations = getReservationsForDay(day)
                      return (
                        <div
                          key={day.toISOString()}
                          className="min-h-[100px] p-2 border rounded-lg cursor-pointer hover:bg-gray-50"
                          onClick={() => handleDayClick(day)}
                        >
                          <div className="text-sm font-medium mb-1">{format(day, "d")}</div>
                          <div className="space-y-1">
                            {dayReservations.slice(0, 3).map((reservation) => (
                              <div
                                key={reservation.id}
                                className="text-xs p-1 rounded bg-green-100 text-green-800 truncate"
                                title={`${reservation.guest?.name} - Room ${reservation.room?.number}`}
                              >
                                {reservation.guest?.name} - {reservation.room?.number}
                              </div>
                            ))}
                            {dayReservations.length > 3 && (
                              <div className="text-xs text-muted-foreground">+{dayReservations.length - 3} more</div>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* View Reservation Dialog */}
        <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
          <DialogContent className="sm:max-w-[600px]">
            <DialogHeader>
              <DialogTitle>Reservation Details</DialogTitle>
              <DialogDescription>Complete information about this reservation</DialogDescription>
            </DialogHeader>
            {selectedReservation && (
              <div className="grid gap-6 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <User className="h-4 w-4" />
                        Guest Information
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <div>
                        <Label className="text-xs text-muted-foreground">Name</Label>
                        <p className="font-medium">{selectedReservation.guest?.name || "N/A"}</p>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">Phone</Label>
                        <p className="flex items-center gap-1">
                          <Phone className="h-3 w-3" />
                          {selectedReservation.guest?.phone || "N/A"}
                        </p>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">Email</Label>
                        <p className="flex items-center gap-1">
                          <Mail className="h-3 w-3" />
                          {selectedReservation.guest?.email || "N/A"}
                        </p>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <CalendarIcon className="h-4 w-4" />
                        Reservation Details
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <div>
                        <Label className="text-xs text-muted-foreground">Reservation ID</Label>
                        <p className="font-medium">{selectedReservation.reservation_number}</p>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">Room</Label>
                        <p>
                          {selectedReservation.room?.number} - {selectedReservation.room?.type}
                        </p>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">Status</Label>
                        <Badge
                          variant={
                            statusConfig[selectedReservation.status as keyof typeof statusConfig]?.variant || "outline"
                          }
                        >
                          {statusConfig[selectedReservation.status as keyof typeof statusConfig]?.label ||
                            selectedReservation.status}
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <CreditCard className="h-4 w-4" />
                        Payment Information
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <div>
                        <Label className="text-xs text-muted-foreground">Total Amount</Label>
                        <p className="font-medium text-lg">₹{selectedReservation.total_amount.toLocaleString()}</p>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">Advance Paid</Label>
                        <p>₹{selectedReservation.advance_amount.toLocaleString()}</p>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">Remaining</Label>
                        <p className="font-medium">
                          ₹{(selectedReservation.total_amount - selectedReservation.advance_amount).toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">Payment Method</Label>
                        <p>{selectedReservation.payment_method}</p>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm">Stay Information</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <div>
                        <Label className="text-xs text-muted-foreground">Check-in</Label>
                        <p>{format(parseISO(selectedReservation.check_in), "PPP")}</p>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">Check-out</Label>
                        <p>{format(parseISO(selectedReservation.check_out), "PPP")}</p>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">Arrival Type</Label>
                        <p>{selectedReservation.arrival_type}</p>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">Assigned Staff</Label>
                        <p>{selectedReservation.staff?.name || "N/A"}</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {selectedReservation.special_requests && (
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm">Special Requests</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm">{selectedReservation.special_requests}</p>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Edit Reservation Dialog */}
        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className="sm:max-w-[600px]">
            <DialogHeader>
              <DialogTitle>Edit Reservation</DialogTitle>
              <DialogDescription>Update reservation information</DialogDescription>
            </DialogHeader>
            {selectedReservation && (
              <div className="grid gap-4 py-4 max-h-[60vh] overflow-y-auto">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="edit-guest-name">Guest Name</Label>
                    <Input id="edit-guest-name" defaultValue={selectedReservation.guest?.name || ""} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-phone">Phone</Label>
                    <Input id="edit-phone" defaultValue={selectedReservation.guest?.phone || ""} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-email">Email</Label>
                  <Input id="edit-email" type="email" defaultValue={selectedReservation.guest?.email || ""} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Status</Label>
                    <Select defaultValue={selectedReservation.status}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="confirmed">Confirmed</SelectItem>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="checked-in">Checked In</SelectItem>
                        <SelectItem value="cancelled">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Payment Method</Label>
                    <Select defaultValue={selectedReservation.payment_method}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="cash">Cash</SelectItem>
                        <SelectItem value="card">Card</SelectItem>
                        <SelectItem value="upi">UPI</SelectItem>
                        <SelectItem value="bank-transfer">Bank Transfer</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="edit-amount">Total Amount</Label>
                    <Input id="edit-amount" type="number" defaultValue={selectedReservation.total_amount} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-advance">Advance</Label>
                    <Input id="edit-advance" type="number" defaultValue={selectedReservation.advance_amount} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-special-requests">Special Requests</Label>
                  <Textarea id="edit-special-requests" defaultValue={selectedReservation.special_requests || ""} />
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={() => setIsEditDialogOpen(false)}>Save Changes</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Reservation</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete reservation {selectedReservation?.reservation_number}? This action
                cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={confirmDeleteReservation} className="bg-red-600 hover:bg-red-700">
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Day View Dialog */}
        <Dialog open={isDayViewDialogOpen} onOpenChange={setIsDayViewDialogOpen}>
          <DialogContent className="sm:max-w-[800px]">
            <DialogHeader>
              <DialogTitle>Reservations for {selectedDate && format(selectedDate, "PPPP")}</DialogTitle>
              <DialogDescription>
                {selectedDateReservations.length} reservation(s) found for this date
              </DialogDescription>
            </DialogHeader>
            <div className="max-h-[60vh] overflow-y-auto">
              {selectedDateReservations.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">No reservations found for this date</div>
              ) : (
                <div className="space-y-4">
                  {selectedDateReservations.map((reservation) => (
                    <Card key={reservation.id}>
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <div>
                              <h4 className="font-medium">{reservation.guest?.name}</h4>
                              <p className="text-sm text-muted-foreground">
                                Room {reservation.room?.number} • {reservation.reservation_number}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                {format(parseISO(reservation.check_in), "MMM dd")} -{" "}
                                {format(parseISO(reservation.check_out), "MMM dd")}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge
                              variant={
                                statusConfig[reservation.status as keyof typeof statusConfig]?.variant || "outline"
                              }
                            >
                              {statusConfig[reservation.status as keyof typeof statusConfig]?.label ||
                                reservation.status}
                            </Badge>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                setIsDayViewDialogOpen(false)
                                handleViewReservation(reservation)
                              }}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>

        {/* Upcoming Reservations */}
        <Card>
          <CardHeader>
            <CardTitle className="text-foreground">Upcoming Reservations</CardTitle>
            <CardDescription>Reservations arriving in the next 7 days</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {reservations
                .filter((r) => r.status === "confirmed" && parseISO(r.check_in) >= new Date())
                .slice(0, 3)
                .map((reservation) => (
                  <div key={reservation.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center gap-4">
                      <div className="text-center">
                        <div className="text-2xl font-bold text-foreground">
                          {format(parseISO(reservation.check_in), "dd")}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {format(parseISO(reservation.check_in), "MMM")}
                        </div>
                      </div>
                      <div>
                        <div className="font-medium text-foreground">{reservation.guest?.name}</div>
                        <div className="text-sm text-muted-foreground">
                          Room {reservation.room?.number} • {reservation.room?.type}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {format(parseISO(reservation.check_in), "MMM dd")} -{" "}
                          {format(parseISO(reservation.check_out), "MMM dd")}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-medium text-foreground">₹{reservation.total_amount.toLocaleString()}</div>
                      <div className="text-sm text-muted-foreground">
                        Advance: ₹{reservation.advance_amount.toLocaleString()}
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  )
}
