import { createClient } from "@supabase/supabase-js"
import { formatDateForDatabase, validateBookingDates, doDatesOverlap } from "./date-utils"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Types for our database tables
export interface Hotel {
  id: string
  name: string
  address: string
  phone: string
  email: string
  currency: string
  timezone: string
  language: string
  created_at: string
  updated_at: string
}

export interface Room {
  id: string
  hotel_id: string
  number: string
  type: string
  floor: number
  capacity: number
  price: number
  status: string
  amenities: string
  created_at: string
  updated_at: string
}

export interface Staff {
  id: string
  hotel_id: string
  name: string
  email: string
  phone: string
  role: string
  department: string
  status: string
  join_date: string
  last_login: string
  permissions: string[]
  created_at: string
  updated_at: string
}

export interface Guest {
  id: string
  name: string
  email: string
  phone: string
  address: string
  id_type: string
  id_number: string
  title?: string
  first_name?: string
  last_name?: string
  date_of_birth?: string
  nationality?: string
  passport_number?: string
  company?: string
  designation?: string
  emergency_contact_name?: string
  emergency_contact_phone?: string
  emergency_contact_relationship?: string
  guest_category?: string
  loyalty_points?: number
  total_stays?: number
  total_spent?: number
  last_stay_date?: string
  status?: string
  notes?: string
  created_at: string
  updated_at: string
}

export interface GuestPreference {
  id: string
  guest_id: string
  preference_type: string
  preference_value: string
  created_at: string
  updated_at: string
}

export interface GuestCommunication {
  id: string
  guest_id: string
  staff_id?: string
  communication_type: string
  subject?: string
  message: string
  status: string
  scheduled_at?: string
  sent_at?: string
  created_at: string
  staff?: Staff
}

export interface GuestDocument {
  id: string
  guest_id: string
  document_type: string
  document_number?: string
  document_url?: string
  expiry_date?: string
  is_verified: boolean
  verified_by?: string
  verified_at?: string
  created_at: string
  updated_at: string
  staff?: Staff
}

export interface GuestSpecialRequest {
  id: string
  guest_id: string
  booking_id: string
  request_type: string
  request_details: string
  status: string
  assigned_to?: string
  fulfilled_at?: string
  created_at: string
  updated_at: string
  staff?: Staff
}

export interface GuestFeedback {
  id: string
  guest_id: string
  booking_id: string
  rating: number
  category?: string
  feedback_text?: string
  is_anonymous: boolean
  created_at: string
}

export interface GuestLoyalty {
  id: string
  guest_id: string
  tier: string
  points_earned: number
  points_redeemed: number
  points_expired: number
  tier_upgrade_date?: string
  last_activity_date?: string
  created_at: string
  updated_at: string
}

export interface GuestVisit {
  id: string
  guest_id: string
  booking_id: string
  check_in_date: string
  check_out_date: string
  room_type?: string
  total_amount?: number
  points_earned: number
  special_requests_count: number
  feedback_rating?: number
  created_at: string
}

export interface Booking {
  id: string
  booking_number: string
  hotel_id: string
  guest_id: string
  room_id: string
  staff_id: string
  check_in: string
  check_out: string
  status: string
  total_amount: number
  advance_amount: number
  payment_method: string
  arrival_type: string
  special_requests: string
  actual_check_in?: string
  actual_check_out?: string
  price_adjustment?: number
  final_amount?: number
  checkout_notes?: string
  check_in_notes?: string
  remaining_balance_collected?: number
  remaining_balance_collected_by?: string
  remaining_balance_payment_method?: string
  created_at: string
  updated_at: string
  guest?: Guest
  room?: Room
  staff?: Staff
}

export interface Reservation {
  id: string
  reservation_number: string
  hotel_id: string
  guest_id: string
  room_id: string
  staff_id: string
  check_in: string
  check_out: string
  status: string
  total_amount: number
  advance_amount: number
  payment_method: string
  arrival_type: string
  special_requests: string
  created_at: string
  updated_at: string
  guest?: Guest
  room?: Room
  staff?: Staff
}

export interface HousekeepingTask {
  id: string
  task_number: string
  hotel_id: string
  room_id: string
  assigned_to: string
  type: string
  status: string
  priority: string
  estimated_time: number
  notes: string
  created_at: string
  updated_at: string
  room?: Room
  staff?: Staff
}

export interface StaffLog {
  id: string
  hotel_id: string
  staff_id: string
  action: string
  details: string
  ip_address: string
  created_at: string
  staff?: Staff
}

// Database service functions
export const hotelService = {
  async getHotel() {
    const { data, error } = await supabase.from("hotels").select("*").single()

    if (error) throw error
    return data as Hotel
  },
}

export const roomService = {
  async getRooms() {
    const { data, error } = await supabase.from("rooms").select("*").order("number")

    if (error) throw error
    return data as Room[]
  },

  async getRoomById(id: string) {
    const { data, error } = await supabase.from("rooms").select("*").eq("id", id).single()

    if (error) throw error
    return data as Room
  },

  async createRoom(roomData: {
    number: string
    type: string
    floor: number
    capacity: number
    price: number
    amenities: string
    hotelId?: string
  }) {
    // Validate room number uniqueness
    const { data: existingRoom } = await supabase
      .from("rooms")
      .select("id")
      .eq("number", roomData.number)
      .single()

    if (existingRoom) {
      throw new Error(`Room number ${roomData.number} already exists`)
    }

    const { data, error } = await supabase
      .from("rooms")
      .insert({
        hotel_id: roomData.hotelId || "550e8400-e29b-41d4-a716-446655440000", // Default hotel ID
        number: roomData.number,
        type: roomData.type,
        floor: roomData.floor,
        capacity: roomData.capacity,
        price: roomData.price,
        amenities: roomData.amenities,
        status: "available",
      })
      .select()
      .single()

    if (error) throw error
    return data as Room
  },

  async updateRoom(id: string, roomData: Partial<Room>) {
    // Check if room is occupied and prevent updates if it is
    const { data: currentRoom } = await supabase
      .from("rooms")
      .select("status")
      .eq("id", id)
      .single()

    if (currentRoom?.status === "occupied") {
      throw new Error("Cannot update room while it is occupied")
    }

    // If updating room number, check for uniqueness
    if (roomData.number) {
      const { data: existingRoom } = await supabase
        .from("rooms")
        .select("id")
        .eq("number", roomData.number)
        .neq("id", id)
        .single()

      if (existingRoom) {
        throw new Error(`Room number ${roomData.number} already exists`)
      }
    }

    const { data, error } = await supabase
      .from("rooms")
      .update({
        ...roomData,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .single()

    if (error) throw error
    return data as Room
  },

  async deleteRoom(id: string) {
    // Check if room is occupied
    const { data: room } = await supabase
      .from("rooms")
      .select("status, number")
      .eq("id", id)
      .single()

    if (room?.status === "occupied") {
      throw new Error(`Cannot delete room ${room.number} while it is occupied`)
    }

    // Check if room has any bookings
    const { data: bookings } = await supabase
      .from("bookings")
      .select("id")
      .eq("room_id", id)
      .limit(1)

    if (bookings && bookings.length > 0) {
      throw new Error(`Cannot delete room ${room?.number} - it has booking history`)
    }

    const { error } = await supabase.from("rooms").delete().eq("id", id)

    if (error) throw error
    return true
  },

  async transferRoom(fromRoomId: string, toRoomId: string, bookingId: string, reason?: string) {
    // Get booking details
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select("guest_id, check_in, check_out, total_amount, status, guest:guests(name)")
      .eq("id", bookingId)
      .single()

    if (bookingError) throw bookingError

    // Validate booking status
    if (booking.status === "checked-out" || booking.status === "cancelled") {
      throw new Error("Cannot transfer a completed or cancelled booking")
    }

    // Check if target room is available
    const { data: targetRoom, error: targetError } = await supabase
      .from("rooms")
      .select("status, number, type")
      .eq("id", toRoomId)
      .single()

    if (targetError) throw targetError

    if (targetRoom.status !== "available") {
      throw new Error(`Room ${targetRoom.number} is not available for transfer`)
    }

    // Check if target room has any conflicting bookings
    const { data: conflictingBookings } = await supabase
      .from("bookings")
      .select("check_in, check_out")
      .eq("room_id", toRoomId)
      .in("status", ["confirmed", "checked-in"])

    if (conflictingBookings && conflictingBookings.length > 0) {
      for (const conflict of conflictingBookings) {
        const bookingCheckIn = new Date(booking.check_in)
        const bookingCheckOut = new Date(booking.check_out)
        const conflictCheckIn = new Date(conflict.check_in)
        const conflictCheckOut = new Date(conflict.check_out)
        
        if (doDatesOverlap(bookingCheckIn, bookingCheckOut, conflictCheckIn, conflictCheckOut)) {
          throw new Error(`Room ${targetRoom.number} has conflicting bookings for the requested dates`)
        }
      }
    }

    // Get source room details
    const { data: sourceRoom, error: sourceError } = await supabase
      .from("rooms")
      .select("number")
      .eq("id", fromRoomId)
      .single()

    if (sourceError) throw sourceError

    // Update booking with new room
    const { error: updateBookingError } = await supabase
      .from("bookings")
      .update({ 
        room_id: toRoomId,
        updated_at: new Date().toISOString()
      })
      .eq("id", bookingId)

    if (updateBookingError) throw updateBookingError

    // Update room statuses
    const { error: roomError } = await supabase
      .from("rooms")
      .update({ status: "available" })
      .eq("id", fromRoomId)

    if (roomError) throw roomError

    const { error: newRoomError } = await supabase
      .from("rooms")
      .update({ status: "occupied" })
      .eq("id", toRoomId)

    if (newRoomError) throw newRoomError

    // Log the transfer action
    try {
      await supabase
        .from("staff_logs")
        .insert({
          hotel_id: "550e8400-e29b-41d4-a716-446655440000",
          staff_id: bookingId, // Using bookingId as reference
          action: "room_transfer",
          details: `Guest transferred from Room ${sourceRoom.number} to Room ${targetRoom.number}. Reason: ${reason || "Not specified"}`,
          ip_address: "system"
        })
    } catch (logError) {
      console.warn("Failed to log room transfer:", logError)
    }

    return {
      success: true,
      message: `Successfully transferred from Room ${sourceRoom.number} to Room ${targetRoom.number}`,
      booking: booking,
      sourceRoom: sourceRoom,
      targetRoom: targetRoom
    }
  },

  async getRoomStats() {
    const { data, error } = await supabase.from("rooms").select("status")

    if (error) throw error

    const stats = {
      total: data.length,
      available: data.filter((room) => room.status === "available").length,
      occupied: data.filter((room) => room.status === "occupied").length,
      maintenance: data.filter((room) => room.status === "maintenance").length,
      unclean: data.filter((room) => room.status === "unclean").length,
      cleaning: data.filter((room) => room.status === "cleaning").length,
      blocked: data.filter((room) => room.status === "blocked").length,
    }

    return stats
  },

  async getRoomsByStatus(status: string) {
    const { data, error } = await supabase
      .from("rooms")
      .select("*")
      .eq("status", status)
      .order("number")

    if (error) throw error
    return data as Room[]
  },

  async getAvailableRooms() {
    return this.getRoomsByStatus("available")
  },

  async getAvailableRoomsForDates(checkInDate: Date, checkOutDate: Date) {
    // First get all rooms
    const { data: allRooms, error: roomsError } = await supabase
      .from("rooms")
      .select("*")
      .order("number")

    if (roomsError) throw roomsError

    // Get all bookings for the date range
    const { data: bookings, error: bookingsError } = await supabase
      .from("bookings")
      .select("room_id, check_in, check_out, status")
      .in("status", ["confirmed", "checked-in"])

    if (bookingsError) throw bookingsError

    // Filter out rooms that have conflicting bookings
    const availableRooms = allRooms.filter(room => {
      const roomBookings = bookings.filter(booking => booking.room_id === room.id)
      
      for (const booking of roomBookings) {
        const existingCheckIn = new Date(booking.check_in)
        const existingCheckOut = new Date(booking.check_out)
        
        if (doDatesOverlap(checkInDate, checkOutDate, existingCheckIn, existingCheckOut)) {
          return false // Room is not available
        }
      }
      
      return true // Room is available
    })

    return availableRooms as Room[]
  },

  async getOccupiedRooms() {
    return this.getRoomsByStatus("occupied")
  },

  async updateRoomStatus(roomId: string, status: string) {
    const { data, error } = await supabase
      .from("rooms")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", roomId)
      .select()
      .single()

    if (error) throw error
    return data as Room
  },

  async getRoomBookings(roomId: string) {
    try {
      console.log("Supabase query: fetching bookings for room", roomId)
      const { data, error } = await supabase
        .from("bookings")
        .select(`
          *,
          guest:guests(name, email, phone),
          staff:staff_id(name),
          room:rooms(number, type)
        `)
        .eq("room_id", roomId)
        .order("created_at", { ascending: false })

      console.log("Supabase response:", { data, error })

      if (error) {
        console.error("Supabase error:", error)
        throw error
      }
      
      return data || []
    } catch (error) {
      console.error("getRoomBookings error:", error)
      throw error
    }
  },

  async getRoomHistory(roomId: string) {
    const { data, error } = await supabase
      .from("bookings")
      .select(`
        *,
        guest:guests(name, email, phone),
        staff:staff_id(name),
        room:rooms(number, type)
      `)
      .eq("room_id", roomId)
      .order("created_at", { ascending: false })

    if (error) throw error
    return data
  },

  async getRoomOccupancyStats(roomId: string, startDate?: Date, endDate?: Date) {
    let query = supabase
      .from("bookings")
      .select("check_in, check_out, status, total_amount")
      .eq("room_id", roomId)

    if (startDate && endDate) {
      query = query
        .gte("check_in", startDate.toISOString().split('T')[0])
        .lte("check_out", endDate.toISOString().split('T')[0])
    }

    const { data, error } = await query

    if (error) throw error

    const stats = {
      totalBookings: data.length,
      totalRevenue: data.reduce((sum, booking) => sum + booking.total_amount, 0),
      averageStay: data.length > 0 ? 
        data.reduce((sum, booking) => {
          const checkIn = new Date(booking.check_in)
          const checkOut = new Date(booking.check_out)
          return sum + Math.ceil((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24))
        }, 0) / data.length : 0,
      occupancyRate: 0, // Would need total days calculation
      completedBookings: data.filter(b => b.status === "checked-out").length,
      cancelledBookings: data.filter(b => b.status === "cancelled").length
    }

    return stats
  },

  async checkIn(bookingId: string, actualCheckInDate?: Date) {
    const { data: booking, error: fetchError } = await supabase
      .from("bookings")
      .select("check_in, room_id")
      .eq("id", bookingId)
      .single()

    if (fetchError) throw fetchError

    const scheduledCheckIn = new Date(booking.check_in)
    const actualCheckIn = actualCheckInDate || new Date()
    
    // Check if check-in date matches or ask for confirmation
    if (scheduledCheckIn.toDateString() !== actualCheckIn.toDateString()) {
      throw new Error(`Check-in date mismatch. Scheduled: ${scheduledCheckIn.toDateString()}, Actual: ${actualCheckIn.toDateString()}`)
    }

    // Update booking status
    const { error: updateError } = await supabase
      .from("bookings")
      .update({ status: "checked-in" })
      .eq("id", bookingId)

    if (updateError) throw updateError

    // Update room status to occupied
    const { error: roomError } = await supabase
      .from("rooms")
      .update({ status: "occupied" })
      .eq("id", booking.room_id)

    if (roomError) throw roomError

    return true
  },
}

export const staffService = {
  async getStaff() {
    const { data, error } = await supabase.from("staff").select("*").order("name")

    if (error) throw error
    return data as Staff[]
  },

  async createStaff(staffData: {
    name: string
    email: string
    phone: string
    role: string
    department: string
    permissions: string[]
  }) {
    const { data, error } = await supabase
      .from("staff")
      .insert({
        hotel_id: "550e8400-e29b-41d4-a716-446655440000",
        name: staffData.name,
        email: staffData.email,
        phone: staffData.phone,
        role: staffData.role,
        department: staffData.department,
        status: "active",
        join_date: new Date().toISOString().split('T')[0],
        permissions: staffData.permissions
      })
      .select()
      .single()

    if (error) throw error
    return data as Staff
  },

  async updateStaff(id: string, staffData: Partial<Staff>) {
    const { data, error } = await supabase
      .from("staff")
      .update({
        ...staffData,
        updated_at: new Date().toISOString()
      })
      .eq("id", id)
      .select()
      .single()

    if (error) throw error
    return data as Staff
  },

  async deleteStaff(id: string) {
    // Check if staff has any active bookings
    const { data: activeBookings } = await supabase
      .from("bookings")
      .select("id, booking_number")
      .eq("staff_id", id)
      .in("status", ["confirmed", "checked-in"])
      .limit(1)

    if (activeBookings && activeBookings.length > 0) {
      throw new Error(`Cannot delete staff member - they have active bookings (e.g., ${activeBookings[0].booking_number})`)
    }

    // Check if staff has any assigned tasks
    const { data: assignedTasks } = await supabase
      .from("housekeeping_tasks")
      .select("id, task_number")
      .eq("assigned_to", id)
      .in("status", ["pending", "in-progress"])
      .limit(1)

    if (assignedTasks && assignedTasks.length > 0) {
      throw new Error(`Cannot delete staff member - they have assigned tasks (e.g., ${assignedTasks[0].task_number})`)
    }

    const { error } = await supabase
      .from("staff")
      .delete()
      .eq("id", id)

    if (error) throw error
    return true
  },

  async getStaffLogs() {
    const { data, error } = await supabase
      .from("staff_logs")
      .select(`
        *,
        staff:staff_id(name)
      `)
      .order("created_at", { ascending: false })
      .limit(100)

    if (error) throw error
    return data as StaffLog[]
  },

  async logStaffAction(staffId: string, action: string, details: string) {
    const { error } = await supabase
      .from("staff_logs")
      .insert({
        hotel_id: "550e8400-e29b-41d4-a716-446655440000",
        staff_id: staffId,
        action,
        details,
        ip_address: "192.168.1.100" // In a real app, this would come from the request
      })

    if (error) throw error
    return true
  }
}

// Tax calculation utilities
export const calculateTaxes = (baseAmount: number, taxRates: {
  gst?: number
  cgst?: number
  sgst?: number
  luxuryTax?: number
  serviceCharge?: number
}) => {
  const {
    gst = 0,
    cgst = 0,
    sgst = 0,
    luxuryTax = 0,
    serviceCharge = 0
  } = taxRates

  const gstAmount = (baseAmount * gst) / 100
  const cgstAmount = (baseAmount * cgst) / 100
  const sgstAmount = (baseAmount * sgst) / 100
  const luxuryTaxAmount = (baseAmount * luxuryTax) / 100
  const serviceChargeAmount = (baseAmount * serviceCharge) / 100

  const totalTax = gstAmount + cgstAmount + sgstAmount + luxuryTaxAmount + serviceChargeAmount
  const grandTotal = baseAmount + totalTax

  return {
    baseAmount,
    gstAmount,
    cgstAmount,
    sgstAmount,
    luxuryTaxAmount,
    serviceChargeAmount,
    totalTax,
    grandTotal,
    breakdown: {
      gst: { rate: gst, amount: gstAmount },
      cgst: { rate: cgst, amount: cgstAmount },
      sgst: { rate: sgst, amount: sgstAmount },
      luxuryTax: { rate: luxuryTax, amount: luxuryTaxAmount },
      serviceCharge: { rate: serviceCharge, amount: serviceChargeAmount }
    }
  }
}

// Default tax rates (can be configured per hotel)
export const DEFAULT_TAX_RATES = {
  gst: 12, // 12% GST
  cgst: 6, // 6% CGST
  sgst: 6, // 6% SGST
  luxuryTax: 5, // 5% Luxury Tax
  serviceCharge: 10 // 10% Service Charge
}

export const bookingService = {
  async getBookings() {
    const { data, error } = await supabase
      .from("bookings")
      .select(`
        *,
        guest:guest_id(name, email, phone),
        room:room_id(number, type),
        staff:staff_id(name)
      `)
      .order("created_at", { ascending: false })

    if (error) throw error
    return data as Booking[]
  },

  async checkRoomAvailability(roomId: string, checkInDate: Date, checkOutDate: Date, excludeBookingId?: string) {
    // Get all bookings for this room
    let query = supabase
      .from("bookings")
      .select("check_in, check_out, status")
      .eq("room_id", roomId)
      .in("status", ["confirmed", "checked-in"])
    
    // Exclude current booking if editing
    if (excludeBookingId) {
      query = query.neq("id", excludeBookingId)
    }
    
    const { data: existingBookings, error } = await query

    if (error) throw error

    // Check for date overlaps
    for (const booking of existingBookings) {
      const existingCheckIn = new Date(booking.check_in)
      const existingCheckOut = new Date(booking.check_out)
      
      if (doDatesOverlap(checkInDate, checkOutDate, existingCheckIn, existingCheckOut)) {
        return {
          available: false,
          conflictingBooking: booking,
          message: `Room is already booked from ${formatDateForDatabase(existingCheckIn)} to ${formatDateForDatabase(existingCheckOut)}`
        }
      }
    }

    return { available: true }
  },

  async createBooking(bookingData: {
    guestName: string
    guestPhone: string
    guestEmail: string
    roomId: string
    staffId: string
    checkInDate: Date
    checkOutDate: Date
    totalAmount: number
    advanceAmount: number
    paymentMethod: string
    specialRequests?: string
    taxRates?: typeof DEFAULT_TAX_RATES
  }) {
    try {
      // Calculate taxes
      const taxRates = bookingData.taxRates || DEFAULT_TAX_RATES
      const taxCalculation = calculateTaxes(bookingData.totalAmount, taxRates)
      
      // Get hotel ID from room
      const { data: roomData, error: roomError } = await supabase
        .from("rooms")
        .select("hotel_id")
        .eq("id", bookingData.roomId)
        .single()

      if (roomError || !roomData) {
        throw new Error("Room not found")
      }

      // Create or find guest
      let guestId: string
      const { data: existingGuest } = await supabase
        .from("guests")
        .select("id")
        .eq("phone", bookingData.guestPhone)
        .single()

      if (existingGuest) {
        guestId = existingGuest.id
        // Update guest information
        await supabase
          .from("guests")
          .update({
            name: bookingData.guestName,
            email: bookingData.guestEmail,
            updated_at: new Date().toISOString()
          })
          .eq("id", guestId)
      } else {
        const { data: newGuest, error: guestError } = await supabase
          .from("guests")
          .insert({
            name: bookingData.guestName,
            email: bookingData.guestEmail,
            phone: bookingData.guestPhone
          })
          .select()
          .single()

        if (guestError || !newGuest) {
          throw new Error("Failed to create guest")
        }
        guestId = newGuest.id
      }

      // Generate booking number
      const bookingNumber = `BK${Date.now()}${Math.floor(Math.random() * 1000)}`

      // Create booking with tax information
      const { data: booking, error } = await supabase
        .from("bookings")
        .insert({
          booking_number: bookingNumber,
          hotel_id: roomData.hotel_id,
          guest_id: guestId,
          room_id: bookingData.roomId,
          staff_id: bookingData.staffId,
          check_in: formatDateForDatabase(bookingData.checkInDate),
          check_out: formatDateForDatabase(bookingData.checkOutDate),
          total_amount: taxCalculation.grandTotal,
          advance_amount: bookingData.advanceAmount,
          payment_method: bookingData.paymentMethod,
          special_requests: bookingData.specialRequests || "",
          status: "confirmed"
        })
        .select(`
          *,
          guest:guests(name, email, phone),
          staff:staff_id(name),
          room:rooms(number, type, price)
        `)
        .single()

      if (error) {
        console.error("Booking creation error:", error)
        throw new Error(`Error creating booking: ${error.message}`)
      }

      // Log staff action (optional - don't fail if table doesn't exist)
      try {
        await supabase.from("staff_logs").insert({
          hotel_id: roomData.hotel_id,
          staff_id: bookingData.staffId,
          action: "CREATE_BOOKING",
          details: `Created booking ${bookingNumber} for ${bookingData.guestName} - Room ${booking.room?.number} - Amount: ₹${taxCalculation.grandTotal}`
        })
      } catch (logError) {
        console.warn("Staff log not available:", logError)
      }

      // Try to add payment transaction (optional)
      try {
        if (bookingData.advanceAmount > 0) {
          await supabase.rpc('add_payment_transaction', {
            p_booking_id: booking.id,
            p_amount: bookingData.advanceAmount,
            p_payment_method: bookingData.paymentMethod,
            p_transaction_type: 'advance',
            p_staff_id: bookingData.staffId
          })
        }
      } catch (paymentError) {
        console.warn("Payment transaction not available:", paymentError)
      }

      return booking
    } catch (error) {
      console.error("createBooking error:", error)
      throw error
    }
  },

  async updateBooking(bookingId: string, bookingData: {
    guestName?: string
    guestPhone?: string
    guestEmail?: string
    roomId?: string
    staffId?: string
    checkInDate?: Date
    checkOutDate?: Date
    totalAmount?: number
    advanceAmount?: number
    paymentMethod?: string
    specialRequests?: string
  }) {
    // First, update guest information if provided
    if (bookingData.guestName || bookingData.guestEmail || bookingData.guestPhone) {
      const { data: booking } = await supabase
        .from("bookings")
        .select("guest_id")
        .eq("id", bookingId)
        .single()

      if (booking) {
        await supabase
          .from("guests")
          .update({
            name: bookingData.guestName,
            email: bookingData.guestEmail,
            phone: bookingData.guestPhone,
            updated_at: new Date().toISOString()
          })
          .eq("id", booking.guest_id)
      }
    }

    // Validate dates if provided
    if (bookingData.checkInDate && bookingData.checkOutDate) {
      const dateValidation = validateBookingDates(bookingData.checkInDate, bookingData.checkOutDate)
      if (!dateValidation.isValid) {
        throw new Error(dateValidation.error)
      }
    }

    // Check room availability if room or dates are being changed
    if (bookingData.roomId || bookingData.checkInDate || bookingData.checkOutDate) {
      const currentBooking = await supabase
        .from("bookings")
        .select("room_id, check_in, check_out")
        .eq("id", bookingId)
        .single()

      if (currentBooking.data) {
        const roomId = bookingData.roomId || currentBooking.data.room_id
        const checkInDate = bookingData.checkInDate || new Date(currentBooking.data.check_in)
        const checkOutDate = bookingData.checkOutDate || new Date(currentBooking.data.check_out)

        const availabilityCheck = await this.checkRoomAvailability(
          roomId, 
          checkInDate, 
          checkOutDate, 
          bookingId // Exclude current booking
        )
        
        if (!availabilityCheck.available) {
          throw new Error(availabilityCheck.message)
        }
      }
    }

    // Update booking
    const updateData: any = {}
    
    if (bookingData.roomId) updateData.room_id = bookingData.roomId
    if (bookingData.staffId) updateData.staff_id = bookingData.staffId
    if (bookingData.checkInDate) updateData.check_in = formatDateForDatabase(bookingData.checkInDate)
    if (bookingData.checkOutDate) updateData.check_out = formatDateForDatabase(bookingData.checkOutDate)
    if (bookingData.totalAmount) updateData.total_amount = bookingData.totalAmount
    if (bookingData.advanceAmount) updateData.advance_amount = bookingData.advanceAmount
    if (bookingData.paymentMethod) updateData.payment_method = bookingData.paymentMethod
    if (bookingData.specialRequests !== undefined) updateData.special_requests = bookingData.specialRequests
    
    updateData.updated_at = new Date().toISOString()

    const { data: updatedBooking, error } = await supabase
      .from("bookings")
      .update(updateData)
      .eq("id", bookingId)
      .select(`
        *,
        guest:guests(name, email, phone),
        room:room_id(number, type),
        staff:staff_id(name)
      `)
      .single()

    if (error) throw error
    return updatedBooking as Booking
  },

  async deleteBooking(id: string) {
    // First get the booking to check if it exists and get room info
    const { data: booking, error: fetchError } = await supabase
      .from("bookings")
      .select("room_id, status, guest_id")
      .eq("id", id)
      .single()

    if (fetchError) throw fetchError

    // Delete the booking
    const { error: deleteError } = await supabase
      .from("bookings")
      .delete()
      .eq("id", id)

    if (deleteError) throw deleteError

    // If the booking was checked-in, update room status to available
    if (booking.status === "checked-in") {
      await supabase
        .from("rooms")
        .update({ status: "available" })
        .eq("id", booking.room_id)
    }

    // Check if this guest has any other bookings
    const { data: otherBookings } = await supabase
      .from("bookings")
      .select("id")
      .eq("guest_id", booking.guest_id)
      .limit(1)

    // If no other bookings exist for this guest, delete the guest record
    if (!otherBookings || otherBookings.length === 0) {
      await supabase
        .from("guests")
        .delete()
        .eq("id", booking.guest_id)
    }

    return true
  },

  async getBookingStats() {
    const { data, error } = await supabase.from("bookings").select("status, total_amount, check_in")

    if (error) throw error

    const today = new Date().toISOString().split("T")[0]
    const stats = {
      total: data.length,
      confirmed: data.filter((booking) => booking.status === "confirmed").length,
      checkedIn: data.filter((booking) => booking.status === "checked-in").length,
      checkedOut: data.filter((booking) => booking.status === "checked-out").length,
      checkInsToday: data.filter((booking) => booking.check_in === today).length,
      totalRevenue: data
        .filter((booking) => booking.status === "checked-out")
        .reduce((sum, booking) => sum + booking.total_amount, 0),
    }

    return stats
  },

  async checkIn(bookingId: string, actualCheckInDate?: Date) {
    const { data: booking, error: fetchError } = await supabase
      .from("bookings")
      .select("check_in, room_id")
      .eq("id", bookingId)
      .single()

    if (fetchError) throw fetchError

    const scheduledCheckIn = new Date(booking.check_in)
    const actualCheckIn = actualCheckInDate || new Date()
    
    // Check if check-in date matches or ask for confirmation
    if (scheduledCheckIn.toDateString() !== actualCheckIn.toDateString()) {
      throw new Error(`Check-in date mismatch. Scheduled: ${scheduledCheckIn.toDateString()}, Actual: ${actualCheckIn.toDateString()}`)
    }

    // Update booking status
    const { error: updateError } = await supabase
      .from("bookings")
      .update({ status: "checked-in" })
      .eq("id", bookingId)

    if (updateError) throw updateError

    // Update room status to occupied
    const { error: roomError } = await supabase
      .from("rooms")
      .update({ status: "occupied" })
      .eq("id", booking.room_id)

    if (roomError) throw roomError

    return true
  },

  async checkOut(
    bookingId: string, 
    actualCheckOutDate?: Date, 
    earlyCheckoutReason?: string,
    remainingBalanceData?: {
      amount: number
      collectedBy: string
      paymentMethod: string
    }
  ) {
    const { data: booking, error: fetchError } = await supabase
      .from("bookings")
      .select(`
        *,
        room:rooms(*),
        guest:guests(*)
      `)
      .eq("id", bookingId)
      .single()

    if (fetchError) throw fetchError
    if (!booking) throw new Error("Booking not found")

    const scheduledCheckOut = new Date(booking.check_out)
    const actualCheckOut = actualCheckOutDate || new Date()
    const checkInDate = new Date(booking.check_in)
    
    // Calculate the difference in days
    const scheduledDays = Math.ceil((scheduledCheckOut.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24))
    const actualDays = Math.ceil((actualCheckOut.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24))
    const daysDifference = scheduledDays - actualDays
    
    // Determine if this is an early checkout
    const isEarlyCheckout = actualCheckOut < scheduledCheckOut
    const isLateCheckout = actualCheckOut > scheduledCheckOut
    
    // Calculate price adjustments
    let finalAmount = booking.total_amount
    let priceAdjustment = 0
    let adjustmentReason = ""
    
    if (isEarlyCheckout && daysDifference > 0) {
      // Early checkout - calculate refund
      const dailyRate = booking.total_amount / scheduledDays
      priceAdjustment = -(dailyRate * daysDifference)
      adjustmentReason = `Early checkout: ${daysDifference} day(s) refund`
      finalAmount = booking.total_amount + priceAdjustment
    } else if (isLateCheckout && daysDifference < 0) {
      // Late checkout - calculate additional charges
      const dailyRate = booking.total_amount / scheduledDays
      priceAdjustment = Math.abs(dailyRate * Math.abs(daysDifference))
      adjustmentReason = `Late checkout: ${Math.abs(daysDifference)} day(s) additional charge`
      finalAmount = booking.total_amount + priceAdjustment
    }

    // Update booking with checkout information
    const updateData: any = {
      status: "checked-out",
      actual_check_out: actualCheckOut.toISOString(),
      price_adjustment: priceAdjustment,
      final_amount: finalAmount,
      checkout_notes: earlyCheckoutReason || adjustmentReason || "Standard checkout"
    }

    // If there's a price adjustment, update the total amount
    if (priceAdjustment !== 0) {
      updateData.total_amount = finalAmount
    }

    // If remaining balance was collected, process payment transaction
    if (remainingBalanceData && remainingBalanceData.amount > 0) {
      updateData.advance_amount = booking.advance_amount + remainingBalanceData.amount
      updateData.remaining_balance_collected = remainingBalanceData.amount
      updateData.remaining_balance_collected_by = remainingBalanceData.collectedBy
      updateData.remaining_balance_payment_method = remainingBalanceData.paymentMethod
      updateData.checkout_notes = `${updateData.checkout_notes}. Remaining balance ₹${remainingBalanceData.amount} collected by staff via ${remainingBalanceData.paymentMethod}`
      
      // Add payment transaction record (if function exists)
      try {
        await supabase
          .rpc('add_payment_transaction', {
            p_booking_id: bookingId,
            p_amount: remainingBalanceData.amount,
            p_payment_method: remainingBalanceData.paymentMethod,
            p_transaction_type: 'remaining',
            p_collected_by: remainingBalanceData.collectedBy,
            p_reference_number: null,
            p_notes: 'Remaining balance collected during checkout'
          })
      } catch (paymentError) {
        console.warn("Payment transaction creation failed (function may not exist):", paymentError)
        // Continue without payment transaction if function doesn't exist
      }
    }

    const { error: updateError } = await supabase
      .from("bookings")
      .update(updateData)
      .eq("id", bookingId)

    if (updateError) throw updateError

    // Update room status to cleaning
    const { error: roomError } = await supabase
      .from("rooms")
      .update({ status: "cleaning" })
      .eq("id", booking.room_id)

    if (roomError) throw roomError

    // Create housekeeping task
    const taskNumber = `HK${Date.now().toString().slice(-8)}`
    const { error: taskError } = await supabase
      .from("housekeeping_tasks")
      .insert({
        task_number: taskNumber,
        hotel_id: "550e8400-e29b-41d4-a716-446655440000",
        room_id: booking.room_id,
        type: "Checkout Cleaning",
        status: "pending",
        priority: "high",
        estimated_time: 45,
        notes: `Guest checked out${isEarlyCheckout ? ' early' : isLateCheckout ? ' late' : ''}. ${earlyCheckoutReason || 'Standard checkout process'}`
      })

    if (taskError) throw taskError

    // Log the checkout action
    let logMessage = `Guest ${booking.guest?.name} checked out from Room ${booking.room?.number}. ${adjustmentReason || 'Standard checkout'}`
    
    if (remainingBalanceData && remainingBalanceData.amount > 0) {
      logMessage += `. Remaining balance ₹${remainingBalanceData.amount} collected via ${remainingBalanceData.paymentMethod}`
    }
    
    await staffService.logStaffAction(
      booking.staff_id,
      "checkout",
      logMessage
    )

    // Log the remaining balance collection if applicable
    if (remainingBalanceData && remainingBalanceData.amount > 0) {
      await staffService.logStaffAction(
        remainingBalanceData.collectedBy,
        "payment_collection",
        `Collected remaining balance ₹${remainingBalanceData.amount} from ${booking.guest?.name} via ${remainingBalanceData.paymentMethod}`
      )
    }

    return {
      success: true,
      booking: {
        ...booking,
        ...updateData
      },
      priceAdjustment,
      finalAmount,
      adjustmentReason,
      isEarlyCheckout,
      isLateCheckout,
      daysDifference: Math.abs(daysDifference)
    }
  },
}

export const reservationService = {
  async getReservations() {
    const { data, error } = await supabase
      .from("reservations")
      .select(`
        *,
        guest:guest_id(name, email, phone),
        room:room_id(number, type),
        staff:staff_id(name)
      `)
      .order("created_at", { ascending: false })

    if (error) throw error
    return data as Reservation[]
  },
}

export const housekeepingService = {
  async getTasks() {
    const { data, error } = await supabase
      .from("housekeeping_tasks")
      .select(`
        *,
        room:room_id(number, type),
        staff:assigned_to(name)
      `)
      .order("created_at", { ascending: false })

    if (error) throw error
    return data as HousekeepingTask[]
  },

  async createTask(taskData: {
    roomId: string
    assignedTo: string
    type: string
    priority: string
    estimatedTime: number
    notes?: string
  }) {
    const taskNumber = `HK${Date.now().toString().slice(-8)}`
    
    const { data, error } = await supabase
      .from("housekeeping_tasks")
      .insert({
        task_number: taskNumber,
        hotel_id: "550e8400-e29b-41d4-a716-446655440000",
        room_id: taskData.roomId,
        assigned_to: taskData.assignedTo,
        type: taskData.type,
        status: "pending",
        priority: taskData.priority,
        estimated_time: taskData.estimatedTime,
        notes: taskData.notes || null
      })
      .select(`
        *,
        room:room_id(number, type),
        staff:assigned_to(name)
      `)
      .single()

    if (error) throw error
    return data as HousekeepingTask
  },

  async updateTaskStatus(taskId: string, status: string, assignedTo?: string) {
    const updateData: any = { status }
    if (assignedTo) updateData.assigned_to = assignedTo

    const { data, error } = await supabase
      .from("housekeeping_tasks")
      .update(updateData)
      .eq("id", taskId)
      .select(`
        *,
        room:room_id(number, type),
        staff:assigned_to(name)
      `)
      .single()

    if (error) throw error

    // If task is completed, update room status to available
    if (status === "completed") {
      const { error: roomError } = await supabase
        .from("rooms")
        .update({ status: "available" })
        .eq("id", data.room_id)

      if (roomError) throw roomError
    }

    return data as HousekeepingTask
  },

  async assignTask(taskId: string, staffId: string) {
    const { data, error } = await supabase
      .from("housekeeping_tasks")
      .update({ 
        assigned_to: staffId,
        status: "in-progress"
      })
      .eq("id", taskId)
      .select(`
        *,
        room:room_id(number, type),
        staff:assigned_to(name)
      `)
      .single()

    if (error) throw error
    return data as HousekeepingTask
  },

  async updateTask(taskId: string, taskData: {
    roomId?: string
    assignedTo?: string
    type?: string
    priority?: string
    estimatedTime?: number
    notes?: string
  }) {
    const updateData: any = {}
    if (taskData.roomId) updateData.room_id = taskData.roomId
    if (taskData.assignedTo) updateData.assigned_to = taskData.assignedTo
    if (taskData.type) updateData.type = taskData.type
    if (taskData.priority) updateData.priority = taskData.priority
    if (taskData.estimatedTime) updateData.estimated_time = taskData.estimatedTime
    if (taskData.notes !== undefined) updateData.notes = taskData.notes

    const { data, error } = await supabase
      .from("housekeeping_tasks")
      .update(updateData)
      .eq("id", taskId)
      .select(`
        *,
        room:room_id(number, type),
        staff:assigned_to(name)
      `)
      .single()

    if (error) throw error
    return data as HousekeepingTask
  },

  async deleteTask(taskId: string) {
    const { error } = await supabase
      .from("housekeeping_tasks")
      .delete()
      .eq("id", taskId)

    if (error) throw error
    return true
  },

  async getTaskStats() {
    const { data, error } = await supabase.from("housekeeping_tasks").select("status")

    if (error) throw error

    const stats = {
      total: data.length,
      pending: data.filter((task) => task.status === "pending").length,
      inProgress: data.filter((task) => task.status === "in-progress").length,
      completed: data.filter((task) => task.status === "completed").length,
    }

    return stats
  },
}

export const staffLogService = {
  async getLogs() {
    const { data, error } = await supabase
      .from("staff_logs")
      .select(`
        *,
        staff:staff_id(name)
      `)
      .order("created_at", { ascending: false })
      .limit(50)

    if (error) throw error
    return data as StaffLog[]
  },
}

export const guestService = {
  // Get all guests with enhanced information
  async getGuests() {
    const { data, error } = await supabase
      .from("guests")
      .select("*")
      .order("created_at", { ascending: false })

    if (error) throw error
    return data as Guest[]
  },

  // Get guest by ID with all related data
  async getGuestById(id: string) {
    const { data, error } = await supabase
      .from("guests")
      .select("*")
      .eq("id", id)
      .single()

    if (error) throw error
    return data as Guest
  },

  // Create new guest profile
  async createGuest(guestData: {
    name: string
    email?: string
    phone?: string
    address?: string
    id_type?: string
    id_number?: string
    title?: string
    first_name?: string
    last_name?: string
    date_of_birth?: string
    nationality?: string
    passport_number?: string
    company?: string
    designation?: string
    emergency_contact_name?: string
    emergency_contact_phone?: string
    emergency_contact_relationship?: string
    guest_category?: string
    notes?: string
  }) {
    const { data, error } = await supabase
      .from("guests")
      .insert({
        ...guestData,
        status: "active",
        guest_category: guestData.guest_category || "regular",
        loyalty_points: 0,
        total_stays: 0,
        total_spent: 0
      })
      .select()
      .single()

    if (error) throw error

    // Create loyalty record for new guest
    await supabase
      .from("guest_loyalty")
      .insert({
        guest_id: data.id,
        tier: "bronze",
        points_earned: 0,
        points_redeemed: 0,
        points_expired: 0
      })

    return data as Guest
  },

  // Update guest profile
  async updateGuest(id: string, guestData: Partial<Guest>) {
    const { data, error } = await supabase
      .from("guests")
      .update(guestData)
      .eq("id", id)
      .select()
      .single()

    if (error) throw error
    return data as Guest
  },

  // Delete guest (soft delete by setting status to inactive)
  async deleteGuest(id: string) {
    const { error } = await supabase
      .from("guests")
      .update({ status: "inactive" })
      .eq("id", id)

    if (error) throw error
  },

  // Search guests by name, email, or phone
  async searchGuests(query: string) {
    const { data, error } = await supabase
      .from("guests")
      .select("*")
      .or(`name.ilike.%${query}%,email.ilike.%${query}%,phone.ilike.%${query}%`)
      .eq("status", "active")
      .order("name")

    if (error) throw error
    return data as Guest[]
  },

  // Get guest preferences
  async getGuestPreferences(guestId: string) {
    const { data, error } = await supabase
      .from("guest_preferences")
      .select("*")
      .eq("guest_id", guestId)
      .order("preference_type")

    if (error) throw error
    return data as GuestPreference[]
  },

  // Add or update guest preference
  async setGuestPreference(guestId: string, preferenceType: string, preferenceValue: string) {
    const { data, error } = await supabase
      .from("guest_preferences")
      .upsert({
        guest_id: guestId,
        preference_type: preferenceType,
        preference_value: preferenceValue
      })
      .select()
      .single()

    if (error) throw error
    return data as GuestPreference
  },

  // Get guest communication history
  async getGuestCommunications(guestId: string) {
    const { data, error } = await supabase
      .from("guest_communications")
      .select(`
        *,
        staff:staff_id(name, email)
      `)
      .eq("guest_id", guestId)
      .order("created_at", { ascending: false })

    if (error) throw error
    return data as GuestCommunication[]
  },

  // Add communication record
  async addCommunication(communicationData: {
    guest_id: string
    staff_id?: string
    communication_type: string
    subject?: string
    message: string
    status?: string
    scheduled_at?: string
  }) {
    const { data, error } = await supabase
      .from("guest_communications")
      .insert({
        ...communicationData,
        status: communicationData.status || "sent",
        sent_at: communicationData.status === "sent" ? new Date().toISOString() : null
      })
      .select(`
        *,
        staff:staff_id(name, email)
      `)
      .single()

    if (error) throw error
    return data as GuestCommunication
  },

  // Get guest documents
  async getGuestDocuments(guestId: string) {
    const { data, error } = await supabase
      .from("guest_documents")
      .select(`
        *,
        staff:verified_by(name)
      `)
      .eq("guest_id", guestId)
      .order("created_at", { ascending: false })

    if (error) throw error
    return data as GuestDocument[]
  },

  // Add guest document
  async addGuestDocument(documentData: {
    guest_id: string
    document_type: string
    document_number?: string
    document_url?: string
    expiry_date?: string
  }) {
    const { data, error } = await supabase
      .from("guest_documents")
      .insert(documentData)
      .select()
      .single()

    if (error) throw error
    return data as GuestDocument
  },

  // Verify guest document
  async verifyDocument(documentId: string, verifiedBy: string) {
    const { data, error } = await supabase
      .from("guest_documents")
      .update({
        is_verified: true,
        verified_by: verifiedBy,
        verified_at: new Date().toISOString()
      })
      .eq("id", documentId)
      .select()
      .single()

    if (error) throw error
    return data as GuestDocument
  },

  // Get guest special requests
  async getGuestSpecialRequests(guestId: string) {
    const { data, error } = await supabase
      .from("guest_special_requests")
      .select(`
        *,
        staff:assigned_to(name),
        booking:booking_id(booking_number, check_in, check_out)
      `)
      .eq("guest_id", guestId)
      .order("created_at", { ascending: false })

    if (error) throw error
    return data as GuestSpecialRequest[]
  },

  // Add special request
  async addSpecialRequest(requestData: {
    guest_id: string
    booking_id: string
    request_type: string
    request_details: string
    assigned_to?: string
  }) {
    const { data, error } = await supabase
      .from("guest_special_requests")
      .insert({
        ...requestData,
        status: "pending"
      })
      .select()
      .single()

    if (error) throw error
    return data as GuestSpecialRequest
  },

  // Update special request status
  async updateSpecialRequestStatus(requestId: string, status: string, assignedTo?: string) {
    const updateData: any = { status }
    if (assignedTo) updateData.assigned_to = assignedTo
    if (status === "fulfilled") updateData.fulfilled_at = new Date().toISOString()

    const { data, error } = await supabase
      .from("guest_special_requests")
      .update(updateData)
      .eq("id", requestId)
      .select()
      .single()

    if (error) throw error
    return data as GuestSpecialRequest
  },

  // Get guest feedback
  async getGuestFeedback(guestId: string) {
    const { data, error } = await supabase
      .from("guest_feedback")
      .select(`
        *,
        booking:booking_id(booking_number, check_in, check_out)
      `)
      .eq("guest_id", guestId)
      .order("created_at", { ascending: false })

    if (error) throw error
    return data as GuestFeedback[]
  },

  // Add guest feedback
  async addFeedback(feedbackData: {
    guest_id: string
    booking_id: string
    rating: number
    category?: string
    feedback_text?: string
    is_anonymous?: boolean
  }) {
    const { data, error } = await supabase
      .from("guest_feedback")
      .insert({
        ...feedbackData,
        is_anonymous: feedbackData.is_anonymous || false
      })
      .select()
      .single()

    if (error) throw error
    return data as GuestFeedback
  },

  // Get guest loyalty information
  async getGuestLoyalty(guestId: string) {
    const { data, error } = await supabase
      .from("guest_loyalty")
      .select("*")
      .eq("guest_id", guestId)
      .single()

    if (error) throw error
    return data as GuestLoyalty
  },

  // Add loyalty points
  async addLoyaltyPoints(guestId: string, points: number) {
    // First get current points
    const { data: currentLoyalty, error: fetchError } = await supabase
      .from("guest_loyalty")
      .select("points_earned")
      .eq("guest_id", guestId)
      .single()

    if (fetchError) throw fetchError

    const { data, error } = await supabase
      .from("guest_loyalty")
      .update({
        points_earned: (currentLoyalty.points_earned || 0) + points,
        last_activity_date: new Date().toISOString()
      })
      .eq("guest_id", guestId)
      .select()
      .single()

    if (error) throw error

    // Update loyalty tier
    await supabase.rpc('update_loyalty_tier', { guest_uuid: guestId })

    return data as GuestLoyalty
  },

  // Get guest visit history
  async getGuestVisits(guestId: string) {
    const { data, error } = await supabase
      .from("guest_visits")
      .select(`
        *,
        booking:booking_id(booking_number, room_id),
        room:booking(room:room_id(number, type))
      `)
      .eq("guest_id", guestId)
      .order("check_in_date", { ascending: false })

    if (error) throw error
    return data as GuestVisit[]
  },

  // Get guest statistics
  async getGuestStats(guestId: string) {
    const guest = await this.getGuestById(guestId)
    const loyalty = await this.getGuestLoyalty(guestId)
    const visits = await this.getGuestVisits(guestId)
    const feedback = await this.getGuestFeedback(guestId)

    return {
      guest,
      loyalty,
      totalVisits: visits.length,
      averageRating: feedback.length > 0 
        ? feedback.reduce((sum, f) => sum + f.rating, 0) / feedback.length 
        : 0,
      lastVisit: visits[0]?.check_out_date || null,
      totalSpent: guest.total_spent || 0,
      loyaltyPoints: loyalty.points_earned - loyalty.points_redeemed - loyalty.points_expired
    }
  },

  // Get repeat guests (guests with multiple stays)
  async getRepeatGuests() {
    const { data, error } = await supabase
      .from("guests")
      .select("*")
      .gte("total_stays", 2)
      .eq("status", "active")
      .order("total_stays", { ascending: false })

    if (error) throw error
    return data as Guest[]
  },

  // Get VIP guests (high spenders or high loyalty tier)
  async getVIPGuests() {
    const { data, error } = await supabase
      .from("guests")
      .select("*")
      .or("total_spent.gte.10000,guest_category.eq.vip")
      .eq("status", "active")
      .order("total_spent", { ascending: false })

    if (error) throw error
    return data as Guest[]
  }
}
