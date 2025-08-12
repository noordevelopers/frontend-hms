"use client"

import type React from "react"

import { useState, useEffect, useRef } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { DollarSign, Bed, ClipboardCheck, UserCheck, CalendarIcon, Plus, Upload, X, CreditCard, Loader2, CheckCircle, AlertCircle } from "lucide-react"
import { DashboardLayout } from "@/components/dashboard-layout"
import { RoomStatusGrid } from "@/components/room-status-grid"
import { RecentBookings } from "@/components/recent-bookings"
import { OccupancyChart } from "@/components/occupancy-chart"
import { RevenueChart } from "@/components/revenue-chart"
import { roomService, bookingService, housekeepingService, supabase } from "@/lib/supabase"
import { format } from "date-fns"
import { cn } from "@/lib/utils"
import { useToast } from "@/hooks/use-toast"

interface DashboardStats {
  totalRevenue: number
  occupiedRooms: number
  totalRooms: number
  checkInsToday: number
  pendingHousekeeping: number
  availableRooms: number
}

export default function Dashboard() {
  const [currentDate] = useState(new Date().toLocaleDateString())
  const [stats, setStats] = useState<DashboardStats>({
    totalRevenue: 0,
    occupiedRooms: 0,
    totalRooms: 0,
    checkInsToday: 0,
    pendingHousekeeping: 0,
    availableRooms: 0,
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Dialog states
  const [isQuickCheckinOpen, setIsQuickCheckinOpen] = useState(false)
  const [isNewBookingOpen, setIsNewBookingOpen] = useState(false)
  const [isCheckInGuestOpen, setIsCheckInGuestOpen] = useState(false)
  const [isCheckOutGuestOpen, setIsCheckOutGuestOpen] = useState(false)
  const [isNewReservationOpen, setIsNewReservationOpen] = useState(false)
  const [isHousekeepingOpen, setIsHousekeepingOpen] = useState(false)

  // Form states
  const [checkInDate, setCheckInDate] = useState<Date>()
  const [checkOutDate, setCheckOutDate] = useState<Date>()
  const [idImage, setIdImage] = useState<File | null>(null)
  const [rooms, setRooms] = useState<any[]>([])
  const [staff, setStaff] = useState<any[]>([])
  const [bookings, setBookings] = useState<any[]>([])
  const [selectedBooking, setSelectedBooking] = useState<any>(null)
  
  // Quick check-in form states
  const [quickCheckInData, setQuickCheckInData] = useState({
    roomId: "",
    advanceAmount: 0,
    paymentMethod: "",
    totalAmount: 0,
    taxCalculation: null as any
  })
  
  // New booking form states
  const [newBookingData, setNewBookingData] = useState({
    roomId: "",
    advanceAmount: 0,
    paymentMethod: "",
    totalAmount: 0,
    taxCalculation: null as any
  })
  
  // Split payment states
  const [splitPaymentData, setSplitPaymentData] = useState({
    advanceMethod: "",
    remainingMethod: "",
    advanceAmount: 0,
    remainingAmount: 0,
    paymentType: "full" as "full" | "advance" | "checkout" // full, advance-only, or checkout-remaining
  })
  
  // Room availability states
  const [quickCheckInRoomAvailability, setQuickCheckInRoomAvailability] = useState<{
    available: boolean
    message: string
    checking: boolean
  } | null>(null)
  
  const [newBookingRoomAvailability, setNewBookingRoomAvailability] = useState<{
    available: boolean
    message: string
    checking: boolean
  } | null>(null)

  // Ref to track which form is being used to prevent conflicting toasts
  const activeFormRef = useRef<'quickCheckIn' | 'newBooking' | null>(null)

  const { toast } = useToast()

  // Room availability checking function
  const checkRoomAvailability = async (roomId: string, checkIn: Date, checkOut: Date, type: 'quickCheckIn' | 'newBooking') => {
    const setAvailabilityState = type === 'quickCheckIn' ? setQuickCheckInRoomAvailability : setNewBookingRoomAvailability
    
    setAvailabilityState({ available: false, message: "", checking: true })

    try {
      const availability = await bookingService.checkRoomAvailability(roomId, checkIn, checkOut)

      setAvailabilityState({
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
      setAvailabilityState({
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

  // Tax calculation function
  const calculateHotelTaxes = (roomPrice: number, nights: number) => {
    const subtotal = roomPrice * nights
    const gst = subtotal * 0.12 // 12% GST
    const cgst = subtotal * 0.06 // 6% CGST
    const sgst = subtotal * 0.06 // 6% SGST
    const luxuryTax = subtotal * 0.05 // 5% Luxury Tax
    const serviceCharge = subtotal * 0.10 // 10% Service Charge
    const totalTax = gst + luxuryTax + serviceCharge
    const grandTotal = subtotal + totalTax
    
    return {
      subtotal,
      gst,
      cgst,
      sgst,
      luxuryTax,
      serviceCharge,
      totalTax,
      grandTotal,
      nights
    }
  }

  // Handle room selection for quick check-in
  const handleQuickCheckInRoomChange = (roomId: string) => {
    activeFormRef.current = 'quickCheckIn'
    const room = rooms.find(r => r.id === roomId)
    
    setQuickCheckInData(prev => ({
      ...prev,
      roomId
    }))
    
    // If dates are already selected, calculate taxes and check availability
    if (room && checkInDate && checkOutDate) {
      const nights = Math.ceil((checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24))
      const taxCalculation = calculateHotelTaxes(room.price, nights)
      
      setQuickCheckInData(prev => ({
        ...prev,
        roomId,
        totalAmount: taxCalculation.grandTotal,
        taxCalculation
      }))
      
      // Check room availability
      checkRoomAvailability(roomId, checkInDate, checkOutDate, 'quickCheckIn')
    }
  }

  // Handle room selection for new booking
  const handleNewBookingRoomChange = (roomId: string) => {
    activeFormRef.current = 'newBooking'
    const room = rooms.find(r => r.id === roomId)
    
    setNewBookingData(prev => ({
      ...prev,
      roomId
    }))
    
    // If dates are already selected, calculate taxes and check availability
    if (room && checkInDate && checkOutDate) {
      const nights = Math.ceil((checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24))
      const taxCalculation = calculateHotelTaxes(room.price, nights)
      
      setNewBookingData(prev => ({
        ...prev,
        roomId,
        totalAmount: taxCalculation.grandTotal,
        taxCalculation
      }))
      
      // Check room availability
      checkRoomAvailability(roomId, checkInDate, checkOutDate, 'newBooking')
    }
  }

  // Handle date changes for quick check-in
  const handleQuickCheckInDateChange = (type: 'checkIn' | 'checkOut', date: Date | undefined) => {
    activeFormRef.current = 'quickCheckIn'
    if (type === 'checkIn') setCheckInDate(date)
    if (type === 'checkOut') setCheckOutDate(date)
  }

  // Handle date changes for new booking
  const handleNewBookingDateChange = (type: 'checkIn' | 'checkOut', date: Date | undefined) => {
    activeFormRef.current = 'newBooking'
    if (type === 'checkIn') setCheckInDate(date)
    if (type === 'checkOut') setCheckOutDate(date)
  }

  // Effect to handle quick check-in date changes
  useEffect(() => {
    if (checkInDate && checkOutDate) {
      // If a room is selected, update tax calculation and check availability
      if (quickCheckInData.roomId) {
        const room = rooms.find(r => r.id === quickCheckInData.roomId)
        if (room) {
          const nights = Math.ceil((checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24))
          const taxCalculation = calculateHotelTaxes(room.price, nights)
          
          setQuickCheckInData(prev => ({
            ...prev,
            totalAmount: taxCalculation.grandTotal,
            taxCalculation
          }))
          
          // Check room availability when dates change
          checkRoomAvailability(quickCheckInData.roomId, checkInDate, checkOutDate, 'quickCheckIn')
        }
      }
    }
  }, [checkInDate, checkOutDate, quickCheckInData.roomId, rooms])

  // Effect to handle new booking date changes
  useEffect(() => {
    if (checkInDate && checkOutDate) {
      // If a room is selected, update tax calculation and check availability
      if (newBookingData.roomId) {
        const room = rooms.find(r => r.id === newBookingData.roomId)
        if (room) {
          const nights = Math.ceil((checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24))
          const taxCalculation = calculateHotelTaxes(room.price, nights)
          
          setNewBookingData(prev => ({
            ...prev,
            totalAmount: taxCalculation.grandTotal,
            taxCalculation
          }))
          
          // Check room availability when dates change
          checkRoomAvailability(newBookingData.roomId, checkInDate, checkOutDate, 'newBooking')
        }
      }
    }
  }, [checkInDate, checkOutDate, newBookingData.roomId, rooms])

  // Effect to show "select room" toast based on active form
  useEffect(() => {
    if (checkInDate && checkOutDate && activeFormRef.current) {
      const isQuickCheckIn = activeFormRef.current === 'quickCheckIn'
      const hasRoom = isQuickCheckIn ? quickCheckInData.roomId : newBookingData.roomId
      
      if (!hasRoom) {
        // Only show this toast if dates are selected but no room is selected in the active form
        toast({
          title: "Dates Selected",
          description: "Please select a room to check availability for the chosen dates.",
          variant: "default",
        })
      }
    }
  }, [checkInDate, checkOutDate, quickCheckInData.roomId, newBookingData.roomId])

  useEffect(() => {
    async function fetchDashboardData() {
      try {
        setError(null)
        const [roomStats, bookingStats, taskStats, roomsData, staffData, bookingsData] = await Promise.all([
          roomService.getRoomStats(),
          bookingService.getBookingStats(),
          housekeepingService.getTaskStats(),
          roomService.getRooms(),
          supabase.from("staff").select("*"),
          bookingService.getBookings(),
        ])

        setStats({
          totalRevenue: bookingStats.totalRevenue,
          occupiedRooms: roomStats.occupied,
          totalRooms: roomStats.total,
          checkInsToday: bookingStats.checkInsToday,
          pendingHousekeeping: taskStats.pending,
          availableRooms: roomStats.available,
        })

        setRooms(roomsData)
        setStaff(staffData.data || [])
        setBookings(bookingsData)
      } catch (error) {
        console.error("Error fetching dashboard data:", error)
        setError("Failed to load dashboard data. Please try again.")
      } finally {
        setLoading(false)
      }
    }

    fetchDashboardData()
  }, [])

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      setIdImage(file)
    }
  }

  const handleQuickCheckin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)

    try {
      // Create guest first
      const guestData = {
        name: formData.get("guestName") as string,
        email: formData.get("email") as string,
        phone: formData.get("phone") as string,
        address: formData.get("address") as string,
        id_type: formData.get("idType") as string,
        id_number: formData.get("idNumber") as string,
      }

      const { data: guest, error: guestError } = await supabase.from("guests").insert(guestData).select().single()

      if (guestError) throw guestError

      // Upload ID image if provided
      let idImageUrl = null
      if (idImage) {
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from("guest-documents")
          .upload(`${guest.id}/id-${Date.now()}.${idImage.name.split(".").pop()}`, idImage)

        if (!uploadError) {
          idImageUrl = uploadData.path
        }
      }

      // Handle payment data based on payment type
      let paymentMethod = ""
      let splitPaymentDetails = null
      
      switch (splitPaymentData.paymentType) {
        case "full":
          paymentMethod = `${splitPaymentData.advanceMethod} (Full Payment)`
          splitPaymentDetails = {
            type: "full",
            amount: quickCheckInData.totalAmount,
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

      // Create booking
      const bookingData = {
        booking_number: `BK${Date.now()}`,
        hotel_id: (await supabase.from("hotels").select("id").single()).data?.id,
        guest_id: guest.id,
        room_id: formData.get("roomId") as string,
        staff_id: formData.get("staffId") as string,
        check_in: checkInDate?.toISOString().split("T")[0],
        check_out: checkOutDate?.toISOString().split("T")[0],
        status: "checked-in",
        total_amount: quickCheckInData.totalAmount,
        advance_amount: splitPaymentData.advanceAmount,
        payment_method: paymentMethod,
        arrival_type: "walk-in",
        special_requests: formData.get("specialRequests") as string,
        // Store payment details
        payment_type: splitPaymentData.paymentType,
        split_payment_details: splitPaymentDetails,
        // Store tax breakdown
        tax_breakdown: quickCheckInData.taxCalculation
      }

      const { error: bookingError } = await supabase.from("bookings").insert(bookingData)

      if (bookingError) throw bookingError

      // Create payment transactions based on payment type
      const bookingId = (await supabase.from("bookings").select("id").order("created_at", { ascending: false }).limit(1).single()).data?.id
      
      switch (splitPaymentData.paymentType) {
        case "full":
          // Full payment transaction
          await supabase.from("payment_transactions").insert({
            booking_id: bookingId,
            amount: quickCheckInData.totalAmount,
            payment_method: splitPaymentData.advanceMethod,
            transaction_type: "full",
            status: "completed",
            collected_by: formData.get("staffId") as string
          })
          break
          
        case "advance":
          // Advance payment transaction
          if (splitPaymentData.advanceAmount > 0) {
            await supabase.from("payment_transactions").insert({
              booking_id: bookingId,
              amount: splitPaymentData.advanceAmount,
              payment_method: splitPaymentData.advanceMethod,
              transaction_type: "advance",
              status: "completed",
              collected_by: formData.get("staffId") as string
            })
          }
          
          // Remaining payment transaction (pending)
          if (splitPaymentData.remainingAmount > 0) {
            await supabase.from("payment_transactions").insert({
              booking_id: bookingId,
              amount: splitPaymentData.remainingAmount,
              payment_method: splitPaymentData.remainingMethod,
              transaction_type: "remaining",
              status: "pending",
              collected_by: formData.get("staffId") as string
            })
          }
          break
          
        case "checkout":
          // Advance payment transaction
          if (splitPaymentData.advanceAmount > 0) {
            await supabase.from("payment_transactions").insert({
              booking_id: bookingId,
              amount: splitPaymentData.advanceAmount,
              payment_method: splitPaymentData.advanceMethod,
              transaction_type: "advance",
              status: "completed",
              collected_by: formData.get("staffId") as string
            })
          }
          
          // Remaining payment transaction (pending - to be collected at checkout)
          if (splitPaymentData.remainingAmount > 0) {
            await supabase.from("payment_transactions").insert({
              booking_id: bookingId,
              amount: splitPaymentData.remainingAmount,
              payment_method: "to_be_selected_at_checkout",
              transaction_type: "checkout_remaining",
              status: "pending",
              collected_by: formData.get("staffId") as string,
              notes: "Remaining balance + additional charges to be collected at checkout"
            })
          }
          break
      }

      // Update room status
      await supabase
        .from("rooms")
        .update({ status: "occupied" })
        .eq("id", formData.get("roomId") as string)

      // Generate success message based on payment type
      let successMessage = "Guest checked in successfully!"
      
      switch (splitPaymentData.paymentType) {
        case "full":
          successMessage += ` Full payment of ₹${quickCheckInData.totalAmount.toFixed(2)} collected via ${splitPaymentData.advanceMethod}.`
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

      setIsQuickCheckinOpen(false)
      // Reset form data
      setQuickCheckInData({
        roomId: "",
        advanceAmount: 0,
        paymentMethod: "",
        totalAmount: 0,
        taxCalculation: null
      })
      setSplitPaymentData({
        advanceMethod: "",
        remainingMethod: "",
        advanceAmount: 0,
        remainingAmount: 0,
        paymentType: "full"
      })
      window.location.reload()
    } catch (error) {
      console.error("Error during check-in:", error)
      toast({
        title: "Error",
        description: "Failed to check in guest. Please try again.",
        variant: "destructive",
      })
    }
  }

  const handleNewBooking = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)

    try {
      // Create guest first
      const guestData = {
        name: formData.get("guestName") as string,
        email: formData.get("email") as string,
        phone: formData.get("phone") as string,
        address: formData.get("address") as string,
        id_type: formData.get("idType") as string,
        id_number: formData.get("idNumber") as string,
      }

      const { data: guest, error: guestError } = await supabase.from("guests").insert(guestData).select().single()

      if (guestError) throw guestError

      // Upload ID image if provided
      if (idImage) {
        const { error: uploadError } = await supabase.storage
          .from("guest-documents")
          .upload(`${guest.id}/id-${Date.now()}.${idImage.name.split(".").pop()}`, idImage)

        if (uploadError) console.error("Upload error:", uploadError)
      }

      // Create booking
      const bookingData = {
        booking_number: `BK${Date.now()}`,
        hotel_id: (await supabase.from("hotels").select("id").single()).data?.id,
        guest_id: guest.id,
        room_id: formData.get("roomId") as string,
        staff_id: formData.get("staffId") as string,
        check_in: checkInDate?.toISOString().split("T")[0],
        check_out: checkOutDate?.toISOString().split("T")[0],
        status: "confirmed",
        total_amount: newBookingData.totalAmount,
        advance_amount: newBookingData.advanceAmount,
        payment_method: newBookingData.paymentMethod,
        arrival_type: formData.get("arrivalType") as string,
        special_requests: formData.get("specialRequests") as string,
        // Store tax breakdown
        tax_breakdown: newBookingData.taxCalculation
      }

      const { error: bookingError } = await supabase.from("bookings").insert(bookingData)

      if (bookingError) throw bookingError

      toast({
        title: "Success",
        description: "Booking created successfully!",
      })

      setIsNewBookingOpen(false)
      window.location.reload()
    } catch (error) {
      console.error("Error creating booking:", error)
      toast({
        title: "Error",
        description: "Failed to create booking. Please try again.",
        variant: "destructive",
      })
    }
  }

  const handleCheckOut = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)

    try {
      const bookingId = formData.get("bookingId") as string
      const finalAmount = Number.parseFloat(formData.get("finalAmount") as string)

      // Update booking status
      const { error: bookingError } = await supabase
        .from("bookings")
        .update({
          status: "checked-out",
          total_amount: finalAmount,
        })
        .eq("id", bookingId)

      if (bookingError) throw bookingError

      // Update room status
      if (selectedBooking?.room_id) {
        await supabase.from("rooms").update({ status: "unclean" }).eq("id", selectedBooking.room_id)
      }

      toast({
        title: "Success",
        description: "Guest checked out successfully!",
      })

      setIsCheckOutGuestOpen(false)
      window.location.reload()
    } catch (error) {
      console.error("Error during check-out:", error)
      toast({
        title: "Error",
        description: "Failed to check out guest. Please try again.",
        variant: "destructive",
      })
    }
  }

  const handleNewReservation = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)

    try {
      // Create guest first
      const guestData = {
        name: formData.get("guestName") as string,
        email: formData.get("email") as string,
        phone: formData.get("phone") as string,
        address: formData.get("address") as string,
        id_type: formData.get("idType") as string,
        id_number: formData.get("idNumber") as string,
      }

      const { data: guest, error: guestError } = await supabase.from("guests").insert(guestData).select().single()

      if (guestError) throw guestError

      // Create reservation
      const reservationData = {
        reservation_number: `RES${Date.now()}`,
        hotel_id: (await supabase.from("hotels").select("id").single()).data?.id,
        guest_id: guest.id,
        room_id: formData.get("roomId") as string,
        staff_id: formData.get("staffId") as string,
        check_in: checkInDate?.toISOString().split("T")[0],
        check_out: checkOutDate?.toISOString().split("T")[0],
        status: "confirmed",
        total_amount: Number.parseFloat(formData.get("totalAmount") as string),
        advance_amount: Number.parseFloat(formData.get("advanceAmount") as string),
        payment_method: formData.get("paymentMethod") as string,
        arrival_type: formData.get("arrivalType") as string,
        special_requests: formData.get("specialRequests") as string,
      }

      const { error: reservationError } = await supabase.from("reservations").insert(reservationData)

      if (reservationError) throw reservationError

      toast({
        title: "Success",
        description: "Reservation created successfully!",
      })

      setIsNewReservationOpen(false)
      window.location.reload()
    } catch (error) {
      console.error("Error creating reservation:", error)
      toast({
        title: "Error",
        description: "Failed to create reservation. Please try again.",
        variant: "destructive",
      })
    }
  }

  const handleHousekeepingTask = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)

    try {
      const taskData = {
        task_number: `HK${Date.now()}`,
        hotel_id: (await supabase.from("hotels").select("id").single()).data?.id,
        room_id: formData.get("roomId") as string,
        assigned_to: formData.get("assignedTo") as string,
        type: formData.get("taskType") as string,
        status: "pending",
        priority: formData.get("priority") as string,
        estimated_time: Number.parseInt(formData.get("estimatedTime") as string),
        notes: formData.get("notes") as string,
      }

      const { error } = await supabase.from("housekeeping_tasks").insert(taskData)

      if (error) throw error

      toast({
        title: "Success",
        description: "Housekeeping task created successfully!",
      })

      setIsHousekeepingOpen(false)
      window.location.reload()
    } catch (error) {
      console.error("Error creating housekeeping task:", error)
      toast({
        title: "Error",
        description: "Failed to create housekeeping task. Please try again.",
        variant: "destructive",
      })
    }
  }

  const dashboardStats = [
    {
      title: "Total Revenue",
      value: `₹${stats.totalRevenue.toLocaleString()}`,
      change: "+12.5%",
      icon: DollarSign,
      color: "text-green-600",
    },
    {
      title: "Occupied Rooms",
      value: `${stats.occupiedRooms}/${stats.totalRooms}`,
      change: `${stats.totalRooms > 0 ? Math.round((stats.occupiedRooms / stats.totalRooms) * 100) : 0}%`,
      icon: Bed,
      color: "text-blue-600",
    },
    {
      title: "Check-ins Today",
      value: stats.checkInsToday.toString(),
      change: "+3 from yesterday",
      icon: UserCheck,
      color: "text-purple-600",
    },
    {
      title: "Pending Housekeeping",
      value: stats.pendingHousekeeping.toString(),
      change: "2 in progress",
      icon: ClipboardCheck,
      color: "text-orange-600",
    },
  ]

  if (loading) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <div className="text-lg text-muted-foreground">Loading dashboard...</div>
        </div>
      </DashboardLayout>
    )
  }

  if (error) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <div className="text-lg text-red-600">{error}</div>
          <Button onClick={() => window.location.reload()} className="mt-4" variant="outline">
            Retry
          </Button>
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
            <h1 className="text-3xl font-bold">Hotel Dashboard</h1>
            <p className="text-muted-foreground">Welcome back! Here's what's happening today - {currentDate}</p>
          </div>
          <div className="flex gap-2">
            <Dialog open={isQuickCheckinOpen} onOpenChange={setIsQuickCheckinOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="w-4 h-4 mr-2" />
                  Quick Check-in
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Quick Check-in</DialogTitle>
                  <DialogDescription>Check in a guest immediately</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleQuickCheckin} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="guestName">Guest Name *</Label>
                      <Input id="guestName" name="guestName" required />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone *</Label>
                      <Input id="phone" name="phone" required />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input id="email" name="email" type="email" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="address">Address</Label>
                    <Textarea id="address" name="address" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="idType">ID Type *</Label>
                      <Select name="idType" required>
                        <SelectTrigger>
                          <SelectValue placeholder="Select ID type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="aadhar">Aadhar Card</SelectItem>
                          <SelectItem value="passport">Passport</SelectItem>
                          <SelectItem value="driving-license">Driving License</SelectItem>
                          <SelectItem value="voter-id">Voter ID</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="idNumber">ID Number *</Label>
                      <Input id="idNumber" name="idNumber" required />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="idImage">Upload ID Image</Label>
                    <div className="flex items-center gap-2">
                      <Input
                        id="idImage"
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => document.getElementById("idImage")?.click()}
                      >
                        <Upload className="w-4 h-4 mr-2" />
                        Upload ID
                      </Button>
                      {idImage && (
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-green-600">{idImage.name}</span>
                          <Button type="button" variant="ghost" size="sm" onClick={() => setIdImage(null)}>
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="roomId">Room *</Label>
                      <Select 
                        name="roomId" 
                        required
                        onValueChange={handleQuickCheckInRoomChange}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select room" />
                        </SelectTrigger>
                        <SelectContent>
                          {rooms
                            .filter((room) => room.status === "available")
                            .map((room) => (
                              <SelectItem key={room.id} value={room.id}>
                                {room.number} - {room.type} (₹{room.price}/night)
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                      
                      {/* Room Availability Status */}
                      {quickCheckInRoomAvailability && (
                        <div className="mt-2">
                          {quickCheckInRoomAvailability.checking ? (
                            <div className="flex items-center gap-2 text-sm text-blue-600">
                              <Loader2 className="h-3 w-3 animate-spin" />
                              Checking room availability...
                            </div>
                          ) : quickCheckInRoomAvailability.available ? (
                            <div className="flex items-center gap-2 text-sm text-green-600">
                              <CheckCircle className="h-3 w-3" />
                              Room is available for selected dates
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 text-sm text-red-600">
                              <AlertCircle className="h-3 w-3" />
                              {quickCheckInRoomAvailability.message || "Room is not available"}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="staffId">Staff *</Label>
                      <Select name="staffId" required>
                        <SelectTrigger>
                          <SelectValue placeholder="Select staff" />
                        </SelectTrigger>
                        <SelectContent>
                          {staff.map((member) => (
                            <SelectItem key={member.id} value={member.id}>
                              {member.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Check-in Date *</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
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
                          <Calendar mode="single" selected={checkInDate} onSelect={(date) => handleQuickCheckInDateChange('checkIn', date)} initialFocus />
                        </PopoverContent>
                      </Popover>
                    </div>
                    <div className="space-y-2">
                      <Label>Check-out Date *</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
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
                          <Calendar mode="single" selected={checkOutDate} onSelect={(date) => handleQuickCheckInDateChange('checkOut', date)} initialFocus />
                        </PopoverContent>
                      </Popover>
                    </div>
                  </div>

                  {/* Tax Breakdown Section */}
                  {quickCheckInData.taxCalculation && (
                    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4 space-y-3">
                      <h4 className="text-lg font-semibold text-blue-900 flex items-center gap-2">
                        <CreditCard className="h-5 w-5" />
                        Payment Breakdown
                      </h4>
                      
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">Room Charges ({quickCheckInData.taxCalculation.nights} nights):</span>
                          <span className="font-medium">₹{quickCheckInData.taxCalculation.subtotal.toFixed(2)}</span>
                        </div>
                      </div>

                      <div className="space-y-2 border-t border-blue-200 pt-3">
                        <h5 className="text-sm font-semibold text-blue-800">Taxes & Charges</h5>
                        <div className="space-y-1 text-sm">
                          <div className="flex justify-between">
                            <span className="text-gray-600">GST (12%):</span>
                            <span>₹{quickCheckInData.taxCalculation.gst.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">CGST (6%):</span>
                            <span>₹{quickCheckInData.taxCalculation.cgst.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">SGST (6%):</span>
                            <span>₹{quickCheckInData.taxCalculation.sgst.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Luxury Tax (5%):</span>
                            <span>₹{quickCheckInData.taxCalculation.luxuryTax.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Service Charge (10%):</span>
                            <span>₹{quickCheckInData.taxCalculation.serviceCharge.toFixed(2)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="border-t border-blue-200 pt-3">
                        <div className="flex justify-between text-lg font-semibold text-blue-900">
                          <span>Total Amount:</span>
                          <span>₹{quickCheckInData.taxCalculation.grandTotal.toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                  )}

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
                          Full Payment Now (₹{quickCheckInData.totalAmount.toFixed(2)})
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
                                setQuickCheckInData(prev => ({ ...prev, advanceAmount: amount }))
                                setSplitPaymentData(prev => ({ 
                                  ...prev, 
                                  advanceAmount: amount,
                                  remainingAmount: quickCheckInData.totalAmount - amount
                                }))
                              }}
                            />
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
                              advanceAmount: quickCheckInData.totalAmount,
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
                            <span>₹{quickCheckInData.totalAmount.toFixed(2)}</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="specialRequests">Special Requests</Label>
                    <Textarea id="specialRequests" name="specialRequests" />
                  </div>
                  <DialogFooter>
                    <Button type="submit">Check In Guest</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>

            <Dialog open={isNewBookingOpen} onOpenChange={setIsNewBookingOpen}>
              <DialogTrigger asChild>
                <Button variant="outline">
                  <CalendarIcon className="w-4 h-4 mr-2" />
                  New Booking
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>New Booking</DialogTitle>
                  <DialogDescription>Create a new booking</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleNewBooking} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="guestName">Guest Name *</Label>
                      <Input id="guestName" name="guestName" required />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone *</Label>
                      <Input id="phone" name="phone" required />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input id="email" name="email" type="email" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="address">Address</Label>
                    <Textarea id="address" name="address" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="idType">ID Type *</Label>
                      <Select name="idType" required>
                        <SelectTrigger>
                          <SelectValue placeholder="Select ID type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="aadhar">Aadhar Card</SelectItem>
                          <SelectItem value="passport">Passport</SelectItem>
                          <SelectItem value="driving-license">Driving License</SelectItem>
                          <SelectItem value="voter-id">Voter ID</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="idNumber">ID Number *</Label>
                      <Input id="idNumber" name="idNumber" required />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="idImage">Upload ID Image</Label>
                    <div className="flex items-center gap-2">
                      <Input
                        id="idImage"
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => document.getElementById("idImage")?.click()}
                      >
                        <Upload className="w-4 h-4 mr-2" />
                        Upload ID
                      </Button>
                      {idImage && (
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-green-600">{idImage.name}</span>
                          <Button type="button" variant="ghost" size="sm" onClick={() => setIdImage(null)}>
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="roomId">Room *</Label>
                      <Select 
                        name="roomId" 
                        required
                        onValueChange={handleNewBookingRoomChange}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select room" />
                        </SelectTrigger>
                        <SelectContent>
                          {rooms
                            .filter((room) => room.status === "available")
                            .map((room) => (
                              <SelectItem key={room.id} value={room.id}>
                                {room.number} - {room.type} (₹{room.price}/night)
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                      
                      {/* Room Availability Status for New Booking */}
                      {newBookingRoomAvailability && (
                        <div className="mt-2">
                          {newBookingRoomAvailability.checking ? (
                            <div className="flex items-center gap-2 text-sm text-blue-600">
                              <Loader2 className="h-3 w-3 animate-spin" />
                              Checking room availability...
                            </div>
                          ) : newBookingRoomAvailability.available ? (
                            <div className="flex items-center gap-2 text-sm text-green-600">
                              <CheckCircle className="h-3 w-3" />
                              Room is available for selected dates
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 text-sm text-red-600">
                              <AlertCircle className="h-3 w-3" />
                              {newBookingRoomAvailability.message || "Room is not available"}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="arrivalType">Arrival Type</Label>
                      <Select name="arrivalType">
                        <SelectTrigger>
                          <SelectValue placeholder="Select type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="walk-in">Walk-in</SelectItem>
                          <SelectItem value="online">Online</SelectItem>
                          <SelectItem value="phone">Phone</SelectItem>
                          <SelectItem value="agent">Agent</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="staffId">Staff *</Label>
                    <Select name="staffId" required>
                      <SelectTrigger>
                        <SelectValue placeholder="Select staff" />
                      </SelectTrigger>
                      <SelectContent>
                        {staff.map((member) => (
                          <SelectItem key={member.id} value={member.id}>
                            {member.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Check-in Date *</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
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
                          <Calendar mode="single" selected={checkInDate} onSelect={(date) => handleNewBookingDateChange('checkIn', date)} initialFocus />
                        </PopoverContent>
                      </Popover>
                    </div>
                    <div className="space-y-2">
                      <Label>Check-out Date *</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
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
                          <Calendar mode="single" selected={checkOutDate} onSelect={(date) => handleNewBookingDateChange('checkOut', date)} initialFocus />
                        </PopoverContent>
                      </Popover>
                    </div>
                  </div>

                  {/* Tax Breakdown Section for New Booking */}
                  {newBookingData.taxCalculation && (
                    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4 space-y-3">
                      <h4 className="text-lg font-semibold text-blue-900 flex items-center gap-2">
                        <CreditCard className="h-5 w-5" />
                        Payment Breakdown
                      </h4>
                      
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">Room Charges ({newBookingData.taxCalculation.nights} nights):</span>
                          <span className="font-medium">₹{newBookingData.taxCalculation.subtotal.toFixed(2)}</span>
                        </div>
                      </div>

                      <div className="space-y-2 border-t border-blue-200 pt-3">
                        <h5 className="text-sm font-semibold text-blue-800">Taxes & Charges</h5>
                        <div className="space-y-1 text-sm">
                          <div className="flex justify-between">
                            <span className="text-gray-600">GST (12%):</span>
                            <span>₹{newBookingData.taxCalculation.gst.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">CGST (6%):</span>
                            <span>₹{newBookingData.taxCalculation.cgst.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">SGST (6%):</span>
                            <span>₹{newBookingData.taxCalculation.sgst.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Luxury Tax (5%):</span>
                            <span>₹{newBookingData.taxCalculation.luxuryTax.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Service Charge (10%):</span>
                            <span>₹{newBookingData.taxCalculation.serviceCharge.toFixed(2)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="border-t border-blue-200 pt-3">
                        <div className="flex justify-between text-lg font-semibold text-blue-900">
                          <span>Total Amount:</span>
                          <span>₹{newBookingData.taxCalculation.grandTotal.toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Payment Section */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="advanceAmount">Advance Amount</Label>
                      <Input 
                        id="advanceAmount" 
                        name="advanceAmount" 
                        type="number" 
                        defaultValue="0"
                        onChange={(e) => {
                          const amount = Number(e.target.value) || 0
                          setNewBookingData(prev => ({ ...prev, advanceAmount: amount }))
                        }}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="paymentMethod">Payment Method</Label>
                      <Select 
                        name="paymentMethod"
                        onValueChange={(value) => setNewBookingData(prev => ({ ...prev, paymentMethod: value }))}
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
                  <div className="space-y-2">
                    <Label htmlFor="specialRequests">Special Requests</Label>
                    <Textarea id="specialRequests" name="specialRequests" />
                  </div>
                  <DialogFooter>
                    <Button type="submit">Create Booking</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {dashboardStats.map((stat, index) => (
            <Card key={index}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
                <stat.icon className={`h-4 w-4 ${stat.color}`} />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stat.value}</div>
                <p className="text-xs text-muted-foreground">{stat.change}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Main Content */}
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Room Status Overview */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Room Status Overview</CardTitle>
                <CardDescription>Real-time room availability and status</CardDescription>
              </CardHeader>
              <CardContent>
                <RoomStatusGrid />
              </CardContent>
            </Card>
          </div>

          {/* Quick Actions */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Dialog open={isCheckInGuestOpen} onOpenChange={setIsCheckInGuestOpen}>
                  <DialogTrigger asChild>
                    <Button className="w-full justify-start bg-transparent" variant="outline">
                      <UserCheck className="w-4 h-4 mr-2" />
                      Check-in Guest
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Check-in Guest</DialogTitle>
                      <DialogDescription>Select a confirmed booking to check in</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                      <Select onValueChange={(value) => setSelectedBooking(bookings.find((b) => b.id === value))}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select booking" />
                        </SelectTrigger>
                        <SelectContent>
                          {bookings
                            .filter((b) => b.status === "confirmed")
                            .map((booking) => (
                              <SelectItem key={booking.id} value={booking.id}>
                                {booking.guest?.name} - Room {booking.room?.number}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                      {selectedBooking && (
                        <div className="p-4 border rounded-lg">
                          <h4 className="font-medium">{selectedBooking.guest?.name}</h4>
                          <p className="text-sm text-muted-foreground">
                            Room {selectedBooking.room?.number} • {format(new Date(selectedBooking.check_in), "PPP")}
                          </p>
                          <p className="text-sm">Total: ₹{selectedBooking.total_amount}</p>
                          <p className="text-sm">Advance: ₹{selectedBooking.advance_amount}</p>
                        </div>
                      )}
                    </div>
                    <DialogFooter>
                      <Button
                        onClick={async () => {
                          if (selectedBooking) {
                            await supabase
                              .from("bookings")
                              .update({ status: "checked-in" })
                              .eq("id", selectedBooking.id)

                            await supabase
                              .from("rooms")
                              .update({ status: "occupied" })
                              .eq("id", selectedBooking.room_id)

                            toast({
                              title: "Success",
                              description: "Guest checked in successfully!",
                            })

                            setIsCheckInGuestOpen(false)
                            window.location.reload()
                          }
                        }}
                        disabled={!selectedBooking}
                      >
                        Check In
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>

                <Dialog open={isCheckOutGuestOpen} onOpenChange={setIsCheckOutGuestOpen}>
                  <DialogTrigger asChild>
                    <Button className="w-full justify-start bg-transparent" variant="outline">
                      <UserCheck className="w-4 h-4 mr-2" />
                      Check-out Guest
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Check-out Guest</DialogTitle>
                      <DialogDescription>Select a checked-in guest to check out</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleCheckOut} className="space-y-4">
                      <Select
                        name="bookingId"
                        onValueChange={(value) => setSelectedBooking(bookings.find((b) => b.id === value))}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select booking" />
                        </SelectTrigger>
                        <SelectContent>
                          {bookings
                            .filter((b) => b.status === "checked-in")
                            .map((booking) => (
                              <SelectItem key={booking.id} value={booking.id}>
                                {booking.guest?.name} - Room {booking.room?.number}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                      {selectedBooking && (
                        <div className="p-4 border rounded-lg space-y-2">
                          <h4 className="font-medium">{selectedBooking.guest?.name}</h4>
                          <p className="text-sm text-muted-foreground">Room {selectedBooking.room?.number}</p>
                          <p className="text-sm">Total Amount: ₹{selectedBooking.total_amount}</p>
                          <p className="text-sm">Advance Paid: ₹{selectedBooking.advance_amount}</p>
                          <p className="text-sm font-medium text-red-600">
                            Remaining: ₹{selectedBooking.total_amount - selectedBooking.advance_amount}
                          </p>
                          <div className="space-y-2">
                            <Label htmlFor="finalAmount">Final Amount</Label>
                            <Input
                              id="finalAmount"
                              name="finalAmount"
                              type="number"
                              defaultValue={selectedBooking.total_amount}
                            />
                          </div>
                        </div>
                      )}
                      <DialogFooter>
                        <Button type="submit" disabled={!selectedBooking}>
                          Check Out & Collect Payment
                        </Button>
                      </DialogFooter>
                    </form>
                  </DialogContent>
                </Dialog>

                <Dialog open={isNewReservationOpen} onOpenChange={setIsNewReservationOpen}>
                  <DialogTrigger asChild>
                    <Button className="w-full justify-start bg-transparent" variant="outline">
                      <CalendarIcon className="w-4 h-4 mr-2" />
                      New Reservation
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
                    <DialogHeader>
                      <DialogTitle>New Reservation</DialogTitle>
                      <DialogDescription>Create a new reservation</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleNewReservation} className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="guestName">Guest Name *</Label>
                          <Input id="guestName" name="guestName" required />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="phone">Phone *</Label>
                          <Input id="phone" name="phone" required />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="email">Email</Label>
                        <Input id="email" name="email" type="email" />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="address">Address</Label>
                        <Textarea id="address" name="address" />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="idType">ID Type *</Label>
                          <Select name="idType" required>
                            <SelectTrigger>
                              <SelectValue placeholder="Select ID type" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="aadhar">Aadhar Card</SelectItem>
                              <SelectItem value="passport">Passport</SelectItem>
                              <SelectItem value="driving-license">Driving License</SelectItem>
                              <SelectItem value="voter-id">Voter ID</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="idNumber">ID Number *</Label>
                          <Input id="idNumber" name="idNumber" required />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="roomId">Room *</Label>
                          <Select name="roomId" required>
                            <SelectTrigger>
                              <SelectValue placeholder="Select room" />
                            </SelectTrigger>
                            <SelectContent>
                              {rooms
                                .filter((room) => room.status === "available")
                                .map((room) => (
                                  <SelectItem key={room.id} value={room.id}>
                                    {room.number} - {room.type}
                                  </SelectItem>
                                ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="arrivalType">Arrival Type</Label>
                          <Select name="arrivalType">
                            <SelectTrigger>
                              <SelectValue placeholder="Select type" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="walk-in">Walk-in</SelectItem>
                              <SelectItem value="online">Online</SelectItem>
                              <SelectItem value="phone">Phone</SelectItem>
                              <SelectItem value="agent">Agent</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="staffId">Staff *</Label>
                        <Select name="staffId" required>
                          <SelectTrigger>
                            <SelectValue placeholder="Select staff" />
                          </SelectTrigger>
                          <SelectContent>
                            {staff.map((member) => (
                              <SelectItem key={member.id} value={member.id}>
                                {member.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Check-in Date *</Label>
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button
                                variant="outline"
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
                          <Label>Check-out Date *</Label>
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button
                                variant="outline"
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
                      <div className="grid grid-cols-3 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="totalAmount">Total Amount *</Label>
                          <Input id="totalAmount" name="totalAmount" type="number" required />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="advanceAmount">Advance Paid *</Label>
                          <Input id="advanceAmount" name="advanceAmount" type="number" required />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="paymentMethod">Payment Method</Label>
                          <Select name="paymentMethod">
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
                      <div className="space-y-2">
                        <Label htmlFor="specialRequests">Special Requests</Label>
                        <Textarea id="specialRequests" name="specialRequests" />
                      </div>
                      <DialogFooter>
                        <Button type="submit">Create Reservation</Button>
                      </DialogFooter>
                    </form>
                  </DialogContent>
                </Dialog>

                <Dialog open={isHousekeepingOpen} onOpenChange={setIsHousekeepingOpen}>
                  <DialogTrigger asChild>
                    <Button className="w-full justify-start bg-transparent" variant="outline">
                      <ClipboardCheck className="w-4 h-4 mr-2" />
                      Housekeeping Tasks
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Create Housekeeping Task</DialogTitle>
                      <DialogDescription>Assign a housekeeping task</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleHousekeepingTask} className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="roomId">Room *</Label>
                          <Select name="roomId" required>
                            <SelectTrigger>
                              <SelectValue placeholder="Select room" />
                            </SelectTrigger>
                            <SelectContent>
                              {rooms.map((room) => (
                                <SelectItem key={room.id} value={room.id}>
                                  {room.number} - {room.type}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="assignedTo">Assign To *</Label>
                          <Select name="assignedTo" required>
                            <SelectTrigger>
                              <SelectValue placeholder="Select staff" />
                            </SelectTrigger>
                            <SelectContent>
                              {staff
                                .filter((s) => s.department === "housekeeping")
                                .map((member) => (
                                  <SelectItem key={member.id} value={member.id}>
                                    {member.name}
                                  </SelectItem>
                                ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="taskType">Task Type *</Label>
                          <Select name="taskType" required>
                            <SelectTrigger>
                              <SelectValue placeholder="Select type" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="cleaning">Cleaning</SelectItem>
                              <SelectItem value="maintenance">Maintenance</SelectItem>
                              <SelectItem value="inspection">Inspection</SelectItem>
                              <SelectItem value="deep-cleaning">Deep Cleaning</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="priority">Priority *</Label>
                          <Select name="priority" required>
                            <SelectTrigger>
                              <SelectValue placeholder="Select priority" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="low">Low</SelectItem>
                              <SelectItem value="medium">Medium</SelectItem>
                              <SelectItem value="high">High</SelectItem>
                              <SelectItem value="urgent">Urgent</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="estimatedTime">Estimated Time (minutes)</Label>
                        <Input id="estimatedTime" name="estimatedTime" type="number" defaultValue="30" />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="notes">Notes</Label>
                        <Textarea id="notes" name="notes" />
                      </div>
                      <DialogFooter>
                        <Button type="submit">Create Task</Button>
                      </DialogFooter>
                    </form>
                  </DialogContent>
                </Dialog>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Today's Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-sm">Arrivals</span>
                  <Badge variant="secondary">{stats.checkInsToday}</Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm">Departures</span>
                  <Badge variant="secondary">8</Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm">Maintenance</span>
                  <Badge variant="destructive">2</Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm">Available</span>
                  <Badge variant="default">{stats.availableRooms}</Badge>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Charts and Recent Activity */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Revenue Trend</CardTitle>
              <CardDescription>Last 7 days revenue comparison</CardDescription>
            </CardHeader>
            <CardContent>
              <RevenueChart />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Occupancy Rate</CardTitle>
              <CardDescription>Room occupancy over time</CardDescription>
            </CardHeader>
            <CardContent>
              <OccupancyChart />
            </CardContent>
          </Card>
        </div>

        {/* Recent Bookings */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Bookings</CardTitle>
            <CardDescription>Latest booking activities and status updates</CardDescription>
          </CardHeader>
          <CardContent>
            <RecentBookings />
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  )
}
