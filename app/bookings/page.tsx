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
import { Plus, Edit, Trash2, Eye, CalendarIcon, Grid, Phone, Mail, User, CreditCard, AlertCircle, LogOut, Loader2, Upload, CheckCircle } from "lucide-react"
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, parseISO, differenceInDays } from "date-fns"
import { cn } from "@/lib/utils"
import { bookingService, roomService, staffService, type Booking, type Room, type Staff } from "@/lib/supabase"
import { useToast } from "@/hooks/use-toast"
import { EnhancedCheckoutDialog } from "@/components/enhanced-checkout-dialog"

interface BookingFormData {
  guestName: string
  guestPhone: string
  guestEmail: string
  roomId: string
  staffId: string
  checkInDate: Date | undefined
  checkOutDate: Date | undefined
  totalAmount: number
  advanceAmount: number
  paymentMethod: string
  specialRequests: string
}

interface TaxBreakdown {
  subtotal: number
  gst: number
  cgst: number
  sgst: number
  luxuryTax: number
  serviceCharge: number
  totalTax: number
  grandTotal: number
  nights: number
}

export default function BookingsPage() {
  const [searchTerm, setSearchTerm] = useState("")
  const [filterStatus, setFilterStatus] = useState("all")
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isDayViewDialogOpen, setIsDayViewDialogOpen] = useState(false)
  const [isEnhancedCheckoutDialogOpen, setIsEnhancedCheckoutDialogOpen] = useState(false)
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null)
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [selectedDateBookings, setSelectedDateBookings] = useState<Booking[]>([])
  const [checkInDate, setCheckInDate] = useState<Date>()
  const [checkOutDate, setCheckOutDate] = useState<Date>()
  const [bookings, setBookings] = useState<Booking[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [availableRooms, setAvailableRooms] = useState<Room[]>([])
  const [staff, setStaff] = useState<Staff[]>([])
  const [loading, setLoading] = useState(true)
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [formData, setFormData] = useState<BookingFormData>({
    guestName: "",
    guestPhone: "",
    guestEmail: "",
    roomId: "",
    staffId: "",
    checkInDate: undefined,
    checkOutDate: undefined,
    totalAmount: 0,
    advanceAmount: 0,
    paymentMethod: "",
    specialRequests: "",
  })
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null)
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})
  const [isCreatingBooking, setIsCreatingBooking] = useState(false)
  const [taxCalculation, setTaxCalculation] = useState<any>(null)
  const [roomAvailabilityStatus, setRoomAvailabilityStatus] = useState<{
    available: boolean
    message: string
    checking: boolean
  } | null>(null)
  
  // Split payment states
  const [splitPaymentData, setSplitPaymentData] = useState({
    advanceMethod: "",
    remainingMethod: "",
    advanceAmount: 0,
    remainingAmount: 0,
    paymentType: "full" as "full" | "advance" | "checkout" // full, advance-only, or checkout-remaining
  })

  const { toast } = useToast()

  // ID upload handler (placeholder for future OCR implementation)
  const handleIdUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // For now, just show a success message
    // In the future, this can be connected to an OCR service
    toast({
      title: "ID Uploaded",
      description: "ID card uploaded successfully. OCR processing will be available soon.",
    });
  };

  useEffect(() => {
    async function fetchData() {
      try {
        console.log("Fetching data...")
        const [bookingsData, roomsData, staffData] = await Promise.all([
          bookingService.getBookings(),
          roomService.getRooms(),
          staffService.getStaff()
        ])
        
        console.log("Data fetched successfully:", { bookings: bookingsData.length, rooms: roomsData.length, staff: staffData.length })
        
        setBookings(bookingsData)
        setRooms(roomsData)
        setStaff(staffData)
      } catch (error) {
        console.error("Failed to fetch data:", error)
        toast({
          title: "Error",
          description: "Failed to load data. Please check your connection and try again.",
          variant: "destructive",
        })
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [toast])

  const fetchAvailableRooms = async (checkIn: Date, checkOut: Date) => {
    try {
      const available = await roomService.getAvailableRoomsForDates(checkIn, checkOut)
      setAvailableRooms(available)
    } catch (error) {
      console.error("Failed to fetch available rooms:", error)
      setAvailableRooms([])
    }
  }

  useEffect(() => {
    if (formData.checkInDate && formData.checkOutDate) {
      // Check room availability for selected room and dates
      if (formData.roomId) {
        checkRoomAvailability(formData.roomId, formData.checkInDate, formData.checkOutDate)
      }
      
      // Calculate comprehensive hotel taxes if room is selected
      if (formData.roomId) {
        const room = rooms.find(r => r.id === formData.roomId)
        if (room) {
          const nights = differenceInDays(formData.checkOutDate, formData.checkInDate)
          const subtotal = room.price * nights
          
          // Comprehensive hotel tax calculations
          const gst = subtotal * 0.12 // 12% GST
          const cgst = subtotal * 0.06 // 6% CGST
          const sgst = subtotal * 0.06 // 6% SGST
          const luxuryTax = subtotal * 0.05 // 5% Luxury Tax
          const serviceCharge = subtotal * 0.10 // 10% Service Charge
          const totalTax = gst + luxuryTax + serviceCharge
          const grandTotal = subtotal + totalTax
          
          setFormData(prev => ({ ...prev, totalAmount: grandTotal }))
          setTaxCalculation({
            subtotal,
            gst,
            cgst,
            sgst,
            luxuryTax,
            serviceCharge,
            totalTax,
            grandTotal,
            nights
          })
        }
      }
    }
  }, [formData.checkInDate, formData.checkOutDate, formData.roomId, rooms])

  // Handle room selection
  const handleRoomChange = (roomId: string) => {
    setFormData(prev => ({ ...prev, roomId }))
    
    // If dates are already selected, check availability
    if (roomId && formData.checkInDate && formData.checkOutDate) {
      checkRoomAvailability(roomId, formData.checkInDate, formData.checkOutDate)
    }
  }

  // Separate effect to show "select room" toast only when dates are selected but no room is chosen
  useEffect(() => {
    if (formData.checkInDate && formData.checkOutDate && !formData.roomId) {
      // Only show this toast if both dates are selected but no room is selected
      toast({
        title: "Dates Selected",
        description: "Please select a room to check availability for the chosen dates.",
        variant: "default",
      })
    }
  }, [formData.checkInDate, formData.checkOutDate, formData.roomId])



  const checkRoomAvailability = async (roomId: string, checkIn: Date, checkOut: Date) => {
    setRoomAvailabilityStatus({ available: false, message: "", checking: true })
    
    try {
      const availability = await bookingService.checkRoomAvailability(roomId, checkIn, checkOut)
      
      setRoomAvailabilityStatus({
        available: availability.available,
        message: availability.message || "",
        checking: false
      })
      
      if (availability.available) {
        toast({
          title: "Room Available",
          description: "The selected room is available for the chosen dates.",
          variant: "default",
        })
      } else {
        toast({
          title: "Room Not Available",
          description: availability.message || "The selected room is not available for the chosen dates.",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error checking room availability:", error)
      setRoomAvailabilityStatus({
        available: false,
        message: "Unable to check room availability",
        checking: false
      })
      toast({
        title: "Error",
        description: "Unable to check room availability. Please try again.",
        variant: "destructive",
      })
    }
  }

  const resetForm = () => {
    setFormData({
      guestName: "",
      guestPhone: "",
      guestEmail: "",
      roomId: "",
      staffId: "",
      checkInDate: undefined,
      checkOutDate: undefined,
      totalAmount: 0,
      advanceAmount: 0,
      paymentMethod: "",
      specialRequests: "",
    })
    setSelectedRoom(null)
    setFormErrors({})
    setTaxCalculation(null)
    setRoomAvailabilityStatus(null)
    setSplitPaymentData({
      advanceMethod: "",
      remainingMethod: "",
      advanceAmount: 0,
      remainingAmount: 0,
      paymentType: "full"
    })
  }

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {}

    if (!formData.guestName.trim()) errors.guestName = "Guest name is required"
    if (!formData.guestPhone.trim()) errors.guestPhone = "Phone number is required"
    if (!formData.roomId) errors.roomId = "Room selection is required"
    if (!formData.staffId) errors.staffId = "Staff assignment is required"
    if (!formData.checkInDate) errors.checkInDate = "Check-in date is required"
    if (!formData.checkOutDate) errors.checkOutDate = "Check-out date is required"
    if (!formData.paymentMethod) errors.paymentMethod = "Payment method is required"
    if (formData.advanceAmount <= 0) errors.advanceAmount = "Advance amount must be greater than 0"
    if (formData.totalAmount <= 0) errors.totalAmount = "Total amount must be greater than 0"

    if (formData.checkInDate && formData.checkOutDate) {
      if (formData.checkInDate >= formData.checkOutDate) {
        errors.checkOutDate = "Check-out date must be after check-in date"
      }
    }

    // Check if room availability has been verified
    if (formData.roomId && formData.checkInDate && formData.checkOutDate) {
      if (roomAvailabilityStatus && !roomAvailabilityStatus.available && !roomAvailabilityStatus.checking) {
        errors.roomId = "Selected room is not available for the chosen dates"
      }
    }

    console.log("Form validation errors:", errors)
    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleCreateBooking = async () => {
    if (!validateForm()) return

    setIsCreatingBooking(true)
    try {
      console.log("Creating booking with data:", formData)
      
      // Validate that room exists and has a price
      const selectedRoom = rooms.find(r => r.id === formData.roomId)
      if (!selectedRoom) {
        throw new Error("Selected room not found")
      }
      
      if (!selectedRoom.price || selectedRoom.price <= 0) {
        throw new Error("Selected room has invalid price")
      }
      
      // Handle payment data based on payment type
      let paymentMethod = ""
      let splitPaymentDetails = null
      
      switch (splitPaymentData.paymentType) {
        case "full":
          paymentMethod = `${splitPaymentData.advanceMethod} (Full Payment)`
          splitPaymentDetails = {
            type: "full",
            amount: formData.totalAmount,
            method: splitPaymentData.advanceMethod
          }
          break
          
        case "advance":
          paymentMethod = `${splitPaymentData.advanceMethod} (Advance) + ${splitPaymentData.remainingMethod} (Remaining)`
          splitPaymentDetails = {
            type: "advance",
            advance: {
              amount: splitPaymentData.advanceAmount,
              method: splitPaymentData.advanceMethod
            },
            remaining: {
              amount: splitPaymentData.remainingAmount,
              method: splitPaymentData.remainingMethod
            }
          }
          break
          
        case "checkout":
          paymentMethod = `${splitPaymentData.advanceMethod} (Advance) + Check-out (Remaining + Additional Charges)`
          splitPaymentDetails = {
            type: "checkout",
            advance: {
              amount: splitPaymentData.advanceAmount,
              method: splitPaymentData.advanceMethod
            },
            remaining: {
              amount: splitPaymentData.remainingAmount,
              method: "to_be_selected_at_checkout"
            }
          }
          break
      }

      const bookingData = {
        guestName: formData.guestName,
        guestPhone: formData.guestPhone,
        guestEmail: formData.guestEmail,
        roomId: formData.roomId,
        staffId: formData.staffId,
        checkInDate: formData.checkInDate!,
        checkOutDate: formData.checkOutDate!,
        totalAmount: formData.totalAmount,
        advanceAmount: splitPaymentData.advanceAmount,
        paymentMethod: paymentMethod,
        specialRequests: formData.specialRequests,
        // Store payment details
        paymentType: splitPaymentData.paymentType,
        splitPaymentDetails: splitPaymentDetails,
        // Store tax breakdown
        taxBreakdown: taxCalculation
      }

      console.log("Processed booking data:", bookingData)
      
      const result = await bookingService.createBooking(bookingData)
      console.log("Booking created successfully:", result)
      
      // Generate success message based on payment type
      let successMessage = "Booking created successfully!"
      
      switch (splitPaymentData.paymentType) {
        case "full":
          successMessage += ` Full payment of ₹${formData.totalAmount.toFixed(2)} collected via ${splitPaymentData.advanceMethod}.`
          break
          
        case "advance":
          successMessage += ` Advance of ₹${splitPaymentData.advanceAmount.toFixed(2)} collected via ${splitPaymentData.advanceMethod}. Remaining ₹${splitPaymentData.remainingAmount.toFixed(2)} pending via ${splitPaymentData.remainingMethod}.`
          break
          
        case "checkout":
          successMessage += ` Advance of ₹${splitPaymentData.advanceAmount.toFixed(2)} collected via ${splitPaymentData.advanceMethod}. Remaining ₹${splitPaymentData.remainingAmount.toFixed(2)} + additional charges will be collected at checkout.`
          break
      }

      toast({
        title: "Success",
        description: successMessage,
      })

      // Refresh bookings
      const updatedBookings = await bookingService.getBookings()
      setBookings(updatedBookings)

      setIsAddDialogOpen(false)
      resetForm()
    } catch (error) {
      console.error("Booking creation error:", error)
      toast({
        title: "Error",
        description: `Error creating booking: ${error instanceof Error ? error.message : String(error)}`,
        variant: "destructive",
      })
    } finally {
      setIsCreatingBooking(false)
    }
  }

  const handleUpdateBooking = async () => {
    if (!selectedBooking || !validateForm()) return

    try {
      const updatedData = {
        ...formData,
        checkInDate: formData.checkInDate!,
        checkOutDate: formData.checkOutDate!,
      }

      await bookingService.updateBooking(selectedBooking.id, updatedData)
      
      toast({
        title: "Success",
        description: "Booking updated successfully",
      })

      // Refresh bookings
      const updatedBookings = await bookingService.getBookings()
      setBookings(updatedBookings)

      setIsEditDialogOpen(false)
      setSelectedBooking(null)
      resetForm()
    } catch (error) {
      console.error("Update error:", error)
      toast({
        title: "Error",
        description: "Failed to update booking",
        variant: "destructive",
      })
    }
  }

  const handleDeleteBooking = async () => {
    if (!selectedBooking) return

    try {
      await bookingService.deleteBooking(selectedBooking.id)
      
      toast({
        title: "Success",
        description: "Booking deleted successfully",
      })

      // Refresh bookings
      const updatedBookings = await bookingService.getBookings()
      setBookings(updatedBookings)

      setIsDeleteDialogOpen(false)
      setSelectedBooking(null)
    } catch (error) {
      console.error("Delete error:", error)
      toast({
        title: "Error",
        description: "Failed to delete booking",
        variant: "destructive",
      })
    }
  }

  const openEditDialog = (booking: Booking) => {
    setSelectedBooking(booking)
    setFormData({
      guestName: booking.guest?.name || "",
      guestPhone: booking.guest?.phone || "",
      guestEmail: booking.guest?.email || "",
      roomId: booking.room_id,
      staffId: booking.staff_id || "",
      checkInDate: new Date(booking.check_in),
      checkOutDate: new Date(booking.check_out),
      totalAmount: booking.total_amount || 0,
      advanceAmount: booking.advance_amount || 0,
      paymentMethod: booking.payment_method || "",
      specialRequests: booking.special_requests || "",
    })
    setIsEditDialogOpen(true)
  }

  const openViewDialog = (booking: Booking) => {
    setSelectedBooking(booking)
    setIsViewDialogOpen(true)
  }

  const openDeleteDialog = (booking: Booking) => {
    setSelectedBooking(booking)
    setIsDeleteDialogOpen(true)
  }

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      confirmed: { color: "bg-blue-100 text-blue-800", label: "Confirmed" },
      checked_in: { color: "bg-green-100 text-green-800", label: "Checked In" },
      checked_out: { color: "bg-gray-100 text-gray-800", label: "Checked Out" },
      cancelled: { color: "bg-red-100 text-red-800", label: "Cancelled" },
    }
    
    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.confirmed
    return <Badge className={config.color}>{config.label}</Badge>
  }

  const filteredBookings = bookings.filter(booking => {
    const matchesSearch = 
      booking.booking_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      booking.guest?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      booking.room?.number?.toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchesStatus = filterStatus === "all" || booking.status === filterStatus
    
    return matchesSearch && matchesStatus
  })

  // Calendar logic
  const monthStart = startOfMonth(currentMonth)
  const monthEnd = endOfMonth(currentMonth)
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd })

  const getBookingsForDay = (date: Date) => {
    return bookings.filter(booking => {
      const checkIn = parseISO(booking.check_in)
      const checkOut = parseISO(booking.check_out)
      return date >= checkIn && date <= checkOut
    })
  }

  const openDayViewDialog = (date: Date) => {
    const dayBookings = getBookingsForDay(date)
    setSelectedDate(date)
    setSelectedDateBookings(dayBookings)
    setIsDayViewDialogOpen(true)
  }

  const nextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1))
  }

  const prevMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1))
  }

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Bookings</h2>
          <p className="text-muted-foreground">Manage hotel bookings, check-ins, and check-outs</p>
        </div>

        <Tabs defaultValue="list" className="space-y-4">
          <TabsList>
            <TabsTrigger value="list">List View</TabsTrigger>
            <TabsTrigger value="calendar">Calendar View</TabsTrigger>
          </TabsList>

          <TabsContent value="list" className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Input
                  placeholder="Search bookings..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-64"
                />
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="confirmed">Confirmed</SelectItem>
                    <SelectItem value="checked_in">Checked In</SelectItem>
                    <SelectItem value="checked_out">Checked Out</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Dialog open={isAddDialogOpen} onOpenChange={(open) => {
                setIsAddDialogOpen(open)
                if (!open) resetForm()
              }}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="w-4 h-4 mr-2" />
                    New Booking
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Create New Booking</DialogTitle>
                    <DialogDescription>Add a new booking to the system with complete payment details.</DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-6 py-4">
                    {/* Guest Information */}
                    <div className="space-y-4">
                      <h3 className="text-lg font-semibold flex items-center gap-2">
                        <User className="h-5 w-5" />
                        Guest Information
                      </h3>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="guest-name">Guest Name *</Label>
                          <Input 
                            id="guest-name" 
                            placeholder="John Doe"
                            value={formData.guestName}
                            onChange={(e) => setFormData(prev => ({ ...prev, guestName: e.target.value }))}
                            className={formErrors.guestName ? "border-red-500" : ""}
                          />
                          {formErrors.guestName && (
                            <p className="text-sm text-red-500 flex items-center gap-1">
                              <AlertCircle className="h-3 w-3" />
                              {formErrors.guestName}
                            </p>
                          )}
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="phone">Phone *</Label>
                          <Input 
                            id="phone" 
                            placeholder="+91 9876543210"
                            value={formData.guestPhone}
                            onChange={(e) => setFormData(prev => ({ ...prev, guestPhone: e.target.value }))}
                            className={formErrors.guestPhone ? "border-red-500" : ""}
                          />
                          {formErrors.guestPhone && (
                            <p className="text-sm text-red-500 flex items-center gap-1">
                              <AlertCircle className="h-3 w-3" />
                              {formErrors.guestPhone}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="email">Email</Label>
                        <Input 
                          id="email" 
                          type="email" 
                          placeholder="john@example.com"
                          value={formData.guestEmail}
                          onChange={(e) => setFormData(prev => ({ ...prev, guestEmail: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Upload ID Image</Label>
                        <div className="flex items-center gap-2">
                          <Input
                            type="file"
                            accept="image/*"
                            onChange={handleIdUpload}
                            className="hidden"
                            id="id-upload"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => document.getElementById("id-upload")?.click()}
                          >
                            <Upload className="w-4 h-4 mr-2" />
                            Upload ID
                          </Button>
                        </div>
                      </div>
                    </div>

                    {/* Room and Staff Selection */}
                    <div className="space-y-4">
                      <h3 className="text-lg font-semibold flex items-center gap-2">
                        <Grid className="h-5 w-5" />
                        Room & Staff Assignment
                      </h3>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="room">Room *</Label>
                          <Select 
                            value={formData.roomId} 
                            onValueChange={handleRoomChange}
                          >
                            <SelectTrigger className={formErrors.roomId ? "border-red-500" : ""}>
                              <SelectValue placeholder="Select room" />
                            </SelectTrigger>
                            <SelectContent>
                              {rooms.length === 0 ? (
                                <SelectItem value="no-rooms" disabled>
                                  No rooms found
                                </SelectItem>
                              ) : (
                                rooms
                                  .filter((r) => r.status === "available")
                                  .map((room) => (
                                    <SelectItem key={room.id} value={room.id}>
                                      {room.number} - {room.type} (₹{room.price}/night)
                                    </SelectItem>
                                  ))
                              )}
                            </SelectContent>
                          </Select>
                          {formErrors.roomId && (
                            <p className="text-sm text-red-500 flex items-center gap-1">
                              <AlertCircle className="h-3 w-3" />
                              {formErrors.roomId}
                            </p>
                          )}
                          <p className="text-xs text-muted-foreground">
                            Select a room and dates to check availability
                          </p>
                          {roomAvailabilityStatus && (
                            <div className="mt-2">
                              {roomAvailabilityStatus.checking ? (
                                <div className="flex items-center gap-2 text-sm text-blue-600">
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                  Checking room availability...
                                </div>
                              ) : roomAvailabilityStatus.available ? (
                                <div className="flex items-center gap-2 text-sm text-green-600">
                                  <CheckCircle className="h-3 w-3" />
                                  Room is available for selected dates
                                </div>
                              ) : (
                                <div className="flex items-center gap-2 text-sm text-red-600">
                                  <AlertCircle className="h-3 w-3" />
                                  {roomAvailabilityStatus.message || "Room is not available"}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="staff">Assigned Staff *</Label>
                          <Select 
                            value={formData.staffId} 
                            onValueChange={(value) => setFormData(prev => ({ ...prev, staffId: value }))}
                          >
                            <SelectTrigger className={formErrors.staffId ? "border-red-500" : ""}>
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
                          {formErrors.staffId && (
                            <p className="text-sm text-red-500 flex items-center gap-1">
                              <AlertCircle className="h-3 w-3" />
                              {formErrors.staffId}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Stay Dates */}
                    <div className="space-y-4">
                      <h3 className="text-lg font-semibold flex items-center gap-2">
                        <CalendarIcon className="h-5 w-5" />
                        Stay Dates
                      </h3>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Check-in Date *</Label>
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button variant={"outline"} className={cn("w-full justify-start text-left font-normal", !formData.checkInDate && "text-muted-foreground", formErrors.checkInDate && "border-red-500")}>
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {formData.checkInDate ? format(formData.checkInDate, "PPP") : <span>Pick a date</span>}
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0">
                              <Calendar 
                                mode="single" 
                                selected={formData.checkInDate} 
                                onSelect={(date) => setFormData(prev => ({ ...prev, checkInDate: date }))} 
                                initialFocus 
                              />
                            </PopoverContent>
                          </Popover>
                          {formErrors.checkInDate && (
                            <p className="text-sm text-red-500 flex items-center gap-1">
                              <AlertCircle className="h-3 w-3" />
                              {formErrors.checkInDate}
                            </p>
                          )}
                        </div>
                        <div className="space-y-2">
                          <Label>Check-out Date *</Label>
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button variant={"outline"} className={cn("w-full justify-start text-left font-normal", !formData.checkOutDate && "text-muted-foreground", formErrors.checkOutDate && "border-red-500")}>
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {formData.checkOutDate ? format(formData.checkOutDate, "PPP") : <span>Pick a date</span>}
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0">
                              <Calendar 
                                mode="single" 
                                selected={formData.checkOutDate} 
                                onSelect={(date) => setFormData(prev => ({ ...prev, checkOutDate: date }))} 
                                initialFocus 
                              />
                            </PopoverContent>
                          </Popover>
                          {formErrors.checkOutDate && (
                            <p className="text-sm text-red-500 flex items-center gap-1">
                              <AlertCircle className="h-3 w-3" />
                              {formErrors.checkOutDate}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Payment Information */}
                    <div className="space-y-4">
                      <h3 className="text-lg font-semibold flex items-center gap-2">
                        <CreditCard className="h-5 w-5" />
                        Payment Information
                      </h3>

                      {/* Payment Type Selection */}
                      <div className="space-y-4">
                        <h4 className="text-lg font-semibold text-gray-900">Payment Arrangement</h4>
                        
                        <div className="space-y-3">
                          <div className="flex items-center space-x-2">
                            <input
                              type="radio"
                              id="fullPayment"
                              name="paymentType"
                              value="full"
                              checked={splitPaymentData.paymentType === "full"}
                              onChange={(e) => setSplitPaymentData(prev => ({ 
                                ...prev, 
                                paymentType: "full",
                                advanceAmount: 0,
                                remainingAmount: 0
                              }))}
                            />
                            <Label htmlFor="fullPayment" className="text-sm font-medium">
                              Full Payment Now (₹{taxCalculation ? taxCalculation.grandTotal.toFixed(2) : "0.00"})
                            </Label>
                          </div>
                          
                          <div className="flex items-center space-x-2">
                            <input
                              type="radio"
                              id="advancePayment"
                              name="paymentType"
                              value="advance"
                              checked={splitPaymentData.paymentType === "advance"}
                              onChange={(e) => setSplitPaymentData(prev => ({ 
                                ...prev, 
                                paymentType: "advance"
                              }))}
                            />
                            <Label htmlFor="advancePayment" className="text-sm font-medium">
                              Advance Payment + Remaining at Check-in
                            </Label>
                          </div>
                          
                          <div className="flex items-center space-x-2">
                            <input
                              type="radio"
                              id="checkoutPayment"
                              name="paymentType"
                              value="checkout"
                              checked={splitPaymentData.paymentType === "checkout"}
                              onChange={(e) => setSplitPaymentData(prev => ({ 
                                ...prev, 
                                paymentType: "checkout",
                                advanceAmount: 0,
                                remainingAmount: 0
                              }))}
                            />
                            <Label htmlFor="checkoutPayment" className="text-sm font-medium">
                              Advance Payment + Remaining at Check-out (including additional charges)
                            </Label>
                          </div>
                        </div>

                        {/* Advance Payment Section */}
                        {(splitPaymentData.paymentType === "advance" || splitPaymentData.paymentType === "checkout") && (
                          <div className="bg-blue-50 p-4 rounded-lg space-y-4">
                            <h5 className="font-semibold text-blue-900">Advance Payment Details</h5>
                            
                            <div className="grid grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <Label htmlFor="advanceAmount">Advance Amount *</Label>
                                <Input 
                                  id="advanceAmount" 
                                  name="advanceAmount" 
                                  type="number" 
                                  placeholder="0"
                                  value={splitPaymentData.advanceAmount}
                                  onChange={(e) => {
                                    const amount = Number(e.target.value) || 0
                                    setFormData(prev => ({ ...prev, advanceAmount: amount }))
                                    setSplitPaymentData(prev => ({ 
                                      ...prev, 
                                      advanceAmount: amount,
                                      remainingAmount: taxCalculation ? taxCalculation.grandTotal - amount : 0
                                    }))
                                  }}
                                  className={formErrors.advanceAmount ? "border-red-500" : ""}
                                />
                                {formErrors.advanceAmount && (
                                  <p className="text-sm text-red-500 flex items-center gap-1">
                                    <AlertCircle className="h-3 w-3" />
                                    {formErrors.advanceAmount}
                                  </p>
                                )}
                              </div>
                              <div className="space-y-2">
                                <Label htmlFor="advanceMethod">Payment Method *</Label>
                                <Select 
                                  value={splitPaymentData.advanceMethod}
                                  onValueChange={(value) => setSplitPaymentData(prev => ({ ...prev, advanceMethod: value }))}
                                >
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select method" />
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

                            {splitPaymentData.advanceAmount > 0 && (
                              <div className="bg-white p-3 rounded border space-y-2">
                                <div className="flex justify-between text-sm">
                                  <span className="text-gray-600">Advance Paid:</span>
                                  <span className="font-medium text-blue-700">₹{splitPaymentData.advanceAmount.toFixed(2)} ({splitPaymentData.advanceMethod})</span>
                                </div>
                                <div className="flex justify-between text-lg font-semibold text-blue-800">
                                  <span>Remaining Balance:</span>
                                  <span>₹{splitPaymentData.remainingAmount.toFixed(2)}</span>
                                </div>
                                
                                {splitPaymentData.paymentType === "advance" && (
                                  <div className="space-y-2">
                                    <Label htmlFor="remainingMethod">Remaining Payment Method</Label>
                                    <Select 
                                      value={splitPaymentData.remainingMethod}
                                      onValueChange={(value) => setSplitPaymentData(prev => ({ ...prev, remainingMethod: value }))}
                                    >
                                      <SelectTrigger>
                                        <SelectValue placeholder="Select method" />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="cash">Cash</SelectItem>
                                        <SelectItem value="card">Card</SelectItem>
                                        <SelectItem value="upi">UPI</SelectItem>
                                        <SelectItem value="bank-transfer">Bank Transfer</SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </div>
                                )}
                                
                                {splitPaymentData.paymentType === "checkout" && (
                                  <div className="bg-yellow-50 p-2 rounded border-l-4 border-yellow-400">
                                    <p className="text-sm text-yellow-800">
                                      <strong>Note:</strong> Remaining balance (₹{splitPaymentData.remainingAmount.toFixed(2)}) + any additional charges 
                                      will be collected at check-out. Payment method will be selected during check-out process.
                                    </p>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Full Payment Section */}
                        {splitPaymentData.paymentType === "full" && (
                          <div className="bg-green-50 p-4 rounded-lg space-y-4">
                            <h5 className="font-semibold text-green-900">Full Payment Details</h5>
                            
                            <div className="space-y-2">
                              <Label htmlFor="fullPaymentMethod">Payment Method *</Label>
                              <Select 
                                value={splitPaymentData.advanceMethod}
                                onValueChange={(value) => setSplitPaymentData(prev => ({ 
                                  ...prev, 
                                  advanceMethod: value,
                                  advanceAmount: taxCalculation ? taxCalculation.grandTotal : 0,
                                  remainingAmount: 0
                                }))}
                              >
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

                            <div className="bg-white p-3 rounded border">
                              <div className="flex justify-between text-lg font-semibold text-green-800">
                                <span>Total Amount:</span>
                                <span>₹{taxCalculation ? taxCalculation.grandTotal.toFixed(2) : "0.00"}</span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Beautiful Single Total Section */}
                      {taxCalculation && (
                        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-6 space-y-4">
                          <h4 className="text-lg font-semibold text-blue-900 flex items-center gap-2">
                            <CreditCard className="h-5 w-5" />
                            Complete Payment Breakdown
                          </h4>
                          
                          {/* Room Charges */}
                          <div className="space-y-2">
                            <div className="flex justify-between text-sm">
                              <span className="text-gray-600">Room Charges ({taxCalculation.nights} nights):</span>
                              <span className="font-medium">₹{taxCalculation.subtotal.toFixed(2)}</span>
                            </div>
                          </div>

                          {/* Tax Breakdown */}
                          <div className="space-y-2 border-t border-blue-200 pt-3">
                            <h5 className="text-sm font-semibold text-blue-800">Taxes & Charges</h5>
                            <div className="space-y-1 text-sm">
                              <div className="flex justify-between">
                                <span className="text-gray-600">GST (12%):</span>
                                <span>₹{taxCalculation.gst.toFixed(2)}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-gray-600">CGST (6%):</span>
                                <span>₹{taxCalculation.cgst.toFixed(2)}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-gray-600">SGST (6%):</span>
                                <span>₹{taxCalculation.sgst.toFixed(2)}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-gray-600">Luxury Tax (5%):</span>
                                <span>₹{taxCalculation.luxuryTax.toFixed(2)}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-gray-600">Service Charge (10%):</span>
                                <span>₹{taxCalculation.serviceCharge.toFixed(2)}</span>
                              </div>
                            </div>
                          </div>

                          {/* Total Amount */}
                          <div className="border-t border-blue-200 pt-3">
                            <div className="flex justify-between text-lg font-semibold text-blue-900">
                              <span>Total Amount:</span>
                              <span>₹{taxCalculation.grandTotal.toFixed(2)}</span>
                            </div>
                          </div>

                          {/* Advance and Balance */}
                          {formData.advanceAmount > 0 && (
                            <div className="border-t border-blue-200 pt-3 space-y-2">
                              <div className="flex justify-between text-sm">
                                <span className="text-gray-600">Advance Paid:</span>
                                <span className="font-medium text-green-700">₹{formData.advanceAmount.toFixed(2)}</span>
                              </div>
                              <div className="flex justify-between text-lg font-semibold text-green-800">
                                <span>Remaining Balance:</span>
                                <span>₹{(taxCalculation.grandTotal - formData.advanceAmount).toFixed(2)}</span>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      <div className="space-y-2">
                        <Label htmlFor="special-requests">Special Requests</Label>
                        <Textarea 
                          id="special-requests" 
                          placeholder="Any special requests or notes..."
                          value={formData.specialRequests}
                          onChange={(e) => setFormData(prev => ({ ...prev, specialRequests: e.target.value }))}
                        />
                      </div>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleCreateBooking} disabled={isCreatingBooking}>
                      {isCreatingBooking ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Creating...
                        </>
                      ) : (
                        "Create Booking"
                      )}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>All Bookings</CardTitle>
                <CardDescription>
                  Showing {filteredBookings.length} of {bookings.length} bookings
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Booking ID</TableHead>
                      <TableHead>Guest</TableHead>
                      <TableHead>Room</TableHead>
                      <TableHead>Check-in</TableHead>
                      <TableHead>Check-out</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredBookings.map((booking) => (
                      <TableRow key={booking.id}>
                        <TableCell className="font-medium">{booking.booking_number}</TableCell>
                        <TableCell>
                          <div>
                            <div className="font-medium">{booking.guest?.name}</div>
                            <div className="text-sm text-gray-500 flex items-center gap-1">
                              <Phone className="h-3 w-3" />
                              {booking.guest?.phone}
                            </div>
                            {booking.guest?.email && (
                              <div className="text-sm text-gray-500 flex items-center gap-1">
                                <Mail className="h-3 w-3" />
                                {booking.guest?.email}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div>
                            <div className="font-medium">Room {booking.room?.number}</div>
                            <div className="text-sm text-gray-500">{booking.room?.type}</div>
                          </div>
                        </TableCell>
                        <TableCell>{format(new Date(booking.check_in), "MMM dd, yyyy")}</TableCell>
                        <TableCell>{format(new Date(booking.check_out), "MMM dd, yyyy")}</TableCell>
                        <TableCell>{getStatusBadge(booking.status)}</TableCell>
                        <TableCell>₹{booking.total_amount?.toFixed(2)}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Button variant="ghost" size="sm" onClick={() => openViewDialog(booking)}>
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => openEditDialog(booking)}>
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => openDeleteDialog(booking)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                            {booking.status === "checked_in" && (
                              <Button 
                                variant="outline" 
                                size="sm"
                                onClick={() => {
                                  setSelectedBooking(booking)
                                  setIsEnhancedCheckoutDialogOpen(true)
                                }}
                              >
                                <LogOut className="h-4 w-4 mr-1" />
                                Checkout
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="calendar" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Calendar View</span>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={prevMonth}>
                      ‹ Previous
                    </Button>
                    <span className="text-lg font-semibold">
                      {format(currentMonth, "MMMM yyyy")}
                    </span>
                    <Button variant="outline" size="sm" onClick={nextMonth}>
                      Next ›
                    </Button>
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-7 gap-1 text-center text-sm font-medium mb-2">
                  <div className="p-2">Sun</div>
                  <div className="p-2">Mon</div>
                  <div className="p-2">Tue</div>
                  <div className="p-2">Wed</div>
                  <div className="p-2">Thu</div>
                  <div className="p-2">Fri</div>
                  <div className="p-2">Sat</div>
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {days.map((day) => {
                    const dayBookings = getBookingsForDay(day)
                    const isToday = isSameDay(day, new Date())
                    
                    return (
                      <div
                        key={day.toISOString()}
                        className={cn(
                          "p-2 h-24 border rounded cursor-pointer hover:bg-gray-50",
                          isToday && "bg-blue-50 border-blue-200"
                        )}
                        onClick={() => openDayViewDialog(day)}
                      >
                        <div className={cn("text-sm font-medium", isToday && "text-blue-600")}>
                          {format(day, "d")}
                        </div>
                        <div className="space-y-1 mt-1">
                          {dayBookings.slice(0, 2).map((booking) => (
                            <div
                              key={booking.id}
                              className="text-xs bg-blue-100 text-blue-800 px-1 py-0.5 rounded truncate"
                            >
                              {booking.guest?.name} - {booking.room?.number}
                            </div>
                          ))}
                          {dayBookings.length > 2 && (
                            <div className="text-xs text-gray-500">
                              +{dayBookings.length - 2} more
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* View Booking Dialog */}
        <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
          <DialogContent className="sm:max-w-[600px]">
            <DialogHeader>
              <DialogTitle>Booking Details</DialogTitle>
              <DialogDescription>View complete booking information</DialogDescription>
            </DialogHeader>
            {selectedBooking && (
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-sm font-medium">Booking Number</Label>
                    <p className="text-sm">{selectedBooking.booking_number}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Status</Label>
                    <p className="text-sm">{getStatusBadge(selectedBooking.status)}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-sm font-medium">Guest Name</Label>
                    <p className="text-sm">{selectedBooking.guest?.name}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Phone</Label>
                    <p className="text-sm">{selectedBooking.guest?.phone}</p>
                  </div>
                </div>
                {selectedBooking.guest?.email && (
                  <div>
                    <Label className="text-sm font-medium">Email</Label>
                    <p className="text-sm">{selectedBooking.guest?.email}</p>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-sm font-medium">Room</Label>
                    <p className="text-sm">Room {selectedBooking.room?.number} - {selectedBooking.room?.type}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Staff</Label>
                    <p className="text-sm">{selectedBooking.staff?.name}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-sm font-medium">Check-in</Label>
                    <p className="text-sm">{format(new Date(selectedBooking.check_in), "PPP")}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Check-out</Label>
                    <p className="text-sm">{format(new Date(selectedBooking.check_out), "PPP")}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-sm font-medium">Total Amount</Label>
                    <p className="text-sm">₹{selectedBooking.total_amount?.toFixed(2)}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Advance Paid</Label>
                    <p className="text-sm">₹{selectedBooking.advance_amount?.toFixed(2)}</p>
                  </div>
                </div>
                <div>
                  <Label className="text-sm font-medium">Payment Method</Label>
                  <p className="text-sm">{selectedBooking.payment_method}</p>
                </div>
                {selectedBooking.special_requests && (
                  <div>
                    <Label className="text-sm font-medium">Special Requests</Label>
                    <p className="text-sm">{selectedBooking.special_requests}</p>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Edit Booking Dialog */}
        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Booking</DialogTitle>
              <DialogDescription>Update booking information</DialogDescription>
            </DialogHeader>
            {selectedBooking && (
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Guest Name</Label>
                    <Input 
                      value={formData.guestName}
                      onChange={(e) => setFormData(prev => ({ ...prev, guestName: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Phone</Label>
                    <Input 
                      value={formData.guestPhone}
                      onChange={(e) => setFormData(prev => ({ ...prev, guestPhone: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input 
                    type="email"
                    value={formData.guestEmail}
                    onChange={(e) => setFormData(prev => ({ ...prev, guestEmail: e.target.value }))}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Room</Label>
                    <Select 
                      value={formData.roomId} 
                      onValueChange={handleRoomChange}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {rooms.map((room) => (
                          <SelectItem key={room.id} value={room.id}>
                            {room.number} - {room.type} (₹{room.price}/night)
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Assigned Staff</Label>
                    <Select 
                      value={formData.staffId} 
                      onValueChange={(value) => setFormData(prev => ({ ...prev, staffId: value }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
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
                        <Button variant={"outline"} className="w-full justify-start text-left font-normal">
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {formData.checkInDate ? format(formData.checkInDate, "PPP") : <span>Pick a date</span>}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <Calendar 
                          mode="single" 
                          selected={formData.checkInDate} 
                          onSelect={(date) => setFormData(prev => ({ ...prev, checkInDate: date }))} 
                          initialFocus 
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                  <div className="space-y-2">
                    <Label>Check-out Date</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant={"outline"} className="w-full justify-start text-left font-normal">
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {formData.checkOutDate ? format(formData.checkOutDate, "PPP") : <span>Pick a date</span>}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <Calendar 
                          mode="single" 
                          selected={formData.checkOutDate} 
                          onSelect={(date) => setFormData(prev => ({ ...prev, checkOutDate: date }))} 
                          initialFocus 
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Total Amount</Label>
                    <Input 
                      type="number" 
                      value={formData.totalAmount}
                      onChange={(e) => setFormData(prev => ({ ...prev, totalAmount: Number(e.target.value) || 0 }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Advance Amount</Label>
                    <Input 
                      type="number" 
                      value={formData.advanceAmount}
                      onChange={(e) => setFormData(prev => ({ ...prev, advanceAmount: Number(e.target.value) || 0 }))}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Payment Method</Label>
                  <Select 
                    value={formData.paymentMethod}
                    onValueChange={(value) => setFormData(prev => ({ ...prev, paymentMethod: value }))}
                  >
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
                <div className="space-y-2">
                  <Label htmlFor="edit-special-requests">Special Requests</Label>
                  <Textarea 
                    id="edit-special-requests" 
                    value={formData.specialRequests}
                    onChange={(e) => setFormData(prev => ({ ...prev, specialRequests: e.target.value }))}
                  />
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleUpdateBooking}>Save Changes</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
              <AlertDialogDescription>
                This action cannot be undone. This will permanently delete the booking
                {selectedBooking && ` for ${selectedBooking.guest?.name}`}.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleDeleteBooking}>Delete</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Day View Dialog */}
        <Dialog open={isDayViewDialogOpen} onOpenChange={setIsDayViewDialogOpen}>
          <DialogContent className="sm:max-w-[600px]">
            <DialogHeader>
              <DialogTitle>
                Bookings for {selectedDate && format(selectedDate, "MMMM dd, yyyy")}
              </DialogTitle>
              <DialogDescription>
                {selectedDateBookings.length} booking(s) on this date
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              {selectedDateBookings.length === 0 ? (
                <p className="text-center text-gray-500 py-4">No bookings on this date</p>
              ) : (
                selectedDateBookings.map((booking) => (
                  <div key={booking.id} className="border rounded-lg p-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-semibold">{booking.guest?.name}</h4>
                        <p className="text-sm text-gray-600">Room {booking.room?.number} - {booking.room?.type}</p>
                        <p className="text-sm text-gray-600">
                          {format(new Date(booking.check_in), "MMM dd")} - {format(new Date(booking.check_out), "MMM dd")}
                        </p>
                      </div>
                      <div className="text-right">
                        {getStatusBadge(booking.status)}
                        <p className="text-sm text-gray-600 mt-1">₹{booking.total_amount?.toFixed(2)}</p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </DialogContent>
        </Dialog>

        {/* Enhanced Checkout Dialog */}
        {selectedBooking && (
          <EnhancedCheckoutDialog
            booking={selectedBooking}
            isOpen={isEnhancedCheckoutDialogOpen}
            onClose={() => {
              setIsEnhancedCheckoutDialogOpen(false)
              setSelectedBooking(null)
            }}
            onCheckout={async (checkoutData) => {
              try {
                await bookingService.checkOut(selectedBooking.id, checkoutData.actualCheckOutDate, checkoutData.earlyCheckoutReason, {
                  amount: checkoutData.remainingBalance || 0,
                  collectedBy: checkoutData.remainingBalanceCollectedBy || '',
                  paymentMethod: checkoutData.remainingBalancePaymentMethod || ''
                })
                
                // Refresh bookings after checkout
                const updatedBookings = await bookingService.getBookings()
                setBookings(updatedBookings)
                
                setIsEnhancedCheckoutDialogOpen(false)
                setSelectedBooking(null)
              } catch (error) {
                console.error('Checkout error:', error)
              }
            }}
          />
        )}
      </div>
    </DashboardLayout>
  )
}