"use client"

import { useState, useEffect } from "react"
import { DashboardLayout } from "@/components/dashboard-layout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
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
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { 
  Plus, 
  Edit, 
  Trash2, 
  Eye, 
  Bed, 
  Users, 
  DollarSign, 
  Wifi, 
  Tv, 
  Car, 
  Coffee,
  ArrowRight,
  AlertTriangle,
  CheckCircle,
  Clock,
  Settings,
  RefreshCw
} from "lucide-react"
import { roomService, supabase, type Room, type Booking } from "@/lib/supabase"
import { useToast } from "@/hooks/use-toast"
import { format } from "date-fns"

interface RoomFormData {
  number: string
  type: string
  floor: number
  capacity: number
  price: number
  amenities: string
}

interface TransferFormData {
  fromRoomId: string
  toRoomId: string
  bookingId: string
  reason: string
}

const statusConfig = {
  available: { variant: "default" as const, label: "Available", color: "bg-green-500", icon: CheckCircle },
  occupied: { variant: "destructive" as const, label: "Occupied", color: "bg-red-500", icon: Users },
  unclean: { variant: "secondary" as const, label: "Unclean", color: "bg-yellow-500", icon: AlertTriangle },
  maintenance: { variant: "outline" as const, label: "Maintenance", color: "bg-orange-500", icon: Settings },
  cleaning: { variant: "secondary" as const, label: "Cleaning", color: "bg-blue-500", icon: RefreshCw },
  blocked: { variant: "destructive" as const, label: "Blocked", color: "bg-gray-500", icon: AlertTriangle },
}

const roomTypes = [
  { value: "single", label: "Single Room" },
  { value: "double", label: "Double Room" },
  { value: "twin", label: "Twin Room" },
  { value: "triple", label: "Triple Room" },
  { value: "suite", label: "Suite" },
  { value: "deluxe", label: "Deluxe Room" },
  { value: "presidential", label: "Presidential Suite" },
]

const commonAmenities = [
  "AC", "WiFi", "TV", "Mini Bar", "Balcony", "Ocean View", "Mountain View", 
  "Room Service", "Coffee Maker", "Safe", "Iron", "Hair Dryer", "Bathtub",
  "Shower", "King Bed", "Queen Bed", "Twin Beds", "Sofa Bed", "Kitchen"
]

export default function RoomsPage() {
  const [rooms, setRooms] = useState<Room[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [filterStatus, setFilterStatus] = useState("all")
  const [filterFloor, setFilterFloor] = useState("all")
  const [filterType, setFilterType] = useState("all")
  
  // Dialog states
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isTransferDialogOpen, setIsTransferDialogOpen] = useState(false)
  
  // Form states
  const [formData, setFormData] = useState<RoomFormData>({
    number: "",
    type: "",
    floor: 1,
    capacity: 1,
    price: 0,
    amenities: "",
  })
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([])
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null)
  const [roomBookings, setRoomBookings] = useState<Booking[]>([])
  const [availableRooms, setAvailableRooms] = useState<Room[]>([])
  const [transferData, setTransferData] = useState<TransferFormData>({
    fromRoomId: "",
    toRoomId: "",
    bookingId: "",
    reason: "",
  })
  
  const { toast } = useToast()

  useEffect(() => {
    fetchRooms()
    // Test Supabase connection
    testSupabaseConnection()
  }, [])

  const testSupabaseConnection = async () => {
    try {
      console.log("Testing Supabase connection...")
      const { data, error } = await supabase.from("rooms").select("count").limit(1)
      console.log("Supabase connection test:", { data, error })
    } catch (error) {
      console.error("Supabase connection test failed:", error)
    }
  }

  const fetchRooms = async () => {
    try {
      setLoading(true)
      const data = await roomService.getRooms()
      setRooms(data)
    } catch (error) {
      console.error("Error fetching rooms:", error)
      toast({
        title: "Error",
        description: "Failed to load rooms",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const fetchRoomBookings = async (roomId: string) => {
    if (!roomId) {
      console.error("No room ID provided")
      return
    }
    
    try {
      console.log("Fetching bookings for room:", roomId)
      const data = await roomService.getRoomBookings(roomId)
      console.log("Room bookings data:", data)
      setRoomBookings(data || [])
    } catch (error: any) {
      console.error("Error fetching room bookings:", error)
      console.error("Error details:", {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint
      })
      toast({
        title: "Error",
        description: error.message || "Failed to fetch room booking history",
        variant: "destructive",
      })
    }
  }

  const handleViewRoom = async (room: Room) => {
    setSelectedRoom(room)
    await fetchRoomBookings(room.id)
    setIsViewDialogOpen(true)
  }

  const handleEditRoom = (room: Room) => {
    setSelectedRoom(room)
    setFormData({
      number: room.number,
      type: room.type,
      floor: room.floor,
      capacity: room.capacity,
      price: room.price,
      amenities: room.amenities || "",
    })
    setSelectedAmenities(room.amenities ? room.amenities.split(",").map(a => a.trim()) : [])
    setIsEditDialogOpen(true)
  }

  const handleDeleteRoomClick = (room: Room) => {
    setSelectedRoom(room)
    setIsDeleteDialogOpen(true)
  }

  const handleDeleteRoom = async () => {
    if (!selectedRoom) return

    try {
      setSubmitting(true)
      await roomService.deleteRoom(selectedRoom.id)
      setRooms(rooms.filter(room => room.id !== selectedRoom.id))
      toast({
        title: "Success",
        description: `Room ${selectedRoom.number} deleted successfully`,
      })
      setIsDeleteDialogOpen(false)
      setSelectedRoom(null)
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to delete room",
        variant: "destructive",
      })
    } finally {
      setSubmitting(false)
    }
  }

  const fetchAvailableRooms = async () => {
    try {
      const data = await roomService.getAvailableRooms()
      setAvailableRooms(data)
    } catch (error) {
      console.error("Error fetching available rooms:", error)
    }
  }

  const handleTransferRoomClick = async (room: Room) => {
    setTransferData(prev => ({ ...prev, fromRoomId: room.id }))
    await fetchAvailableRooms()
    await fetchRoomBookings(room.id)
    setIsTransferDialogOpen(true)
  }

  const handleTransferRoom = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!transferData.fromRoomId || !transferData.toRoomId || !transferData.bookingId) return

    try {
      setSubmitting(true)
      const result = await roomService.transferRoom(
        transferData.fromRoomId,
        transferData.toRoomId,
        transferData.bookingId,
        transferData.reason
      )
      toast({
        title: "Success",
        description: result.message,
      })
      setIsTransferDialogOpen(false)
      setTransferData({ fromRoomId: "", toRoomId: "", bookingId: "", reason: "" })
      fetchRooms() // Refresh rooms to update status
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to transfer room",
        variant: "destructive",
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleUpdateRoom = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedRoom) return

    try {
      setSubmitting(true)
      const amenities = selectedAmenities.join(", ")
      const updatedRoom = await roomService.updateRoom(selectedRoom.id, {
        ...formData,
        amenities,
      })
      setRooms(rooms.map(room => room.id === selectedRoom.id ? updatedRoom : room))
      toast({
        title: "Success",
        description: `Room ${updatedRoom.number} updated successfully`,
      })
      setIsEditDialogOpen(false)
      setSelectedRoom(null)
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to update room",
        variant: "destructive",
      })
    } finally {
      setSubmitting(false)
    }
  }

  const getAmenityIcon = (amenity: string) => {
    const lower = amenity.toLowerCase()
    if (lower.includes("wifi") || lower.includes("internet")) return <Wifi className="h-3 w-3" />
    if (lower.includes("tv") || lower.includes("television")) return <Tv className="h-3 w-3" />
    if (lower.includes("parking") || lower.includes("car")) return <Car className="h-3 w-3" />
    if (lower.includes("coffee") || lower.includes("tea")) return <Coffee className="h-3 w-3" />
    return null
  }

  const toggleAmenity = (amenity: string) => {
    setSelectedAmenities(prev => 
      prev.includes(amenity) 
        ? prev.filter(a => a !== amenity)
        : [...prev, amenity]
    )
  }

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.number || !formData.type) return

    try {
      setSubmitting(true)
      const amenities = selectedAmenities.join(", ")
      const newRoom = await roomService.createRoom({
        ...formData,
        amenities,
      })
      setRooms([...rooms, newRoom])
      toast({
        title: "Success",
        description: `Room ${newRoom.number} created successfully`,
      })
      setFormData({
        number: "",
        type: "",
        floor: 1,
        capacity: 1,
        price: 0,
        amenities: "",
      })
      setSelectedAmenities([])
      setIsAddDialogOpen(false)
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to create room",
        variant: "destructive",
      })
    } finally {
      setSubmitting(false)
    }
  }

  const filteredRooms = rooms.filter((room) => {
    const matchesSearch =
      room.number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      room.type.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus = filterStatus === "all" || room.status === filterStatus
    const matchesFloor = filterFloor === "all" || room.floor.toString() === filterFloor
    const matchesType = filterType === "all" || room.type === filterType
    return matchesSearch && matchesStatus && matchesFloor && matchesType
  })

  if (loading) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <div className="text-lg text-muted-foreground">Loading rooms...</div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Room Management</h1>
            <p className="text-muted-foreground">Manage hotel rooms, availability, and maintenance</p>
          </div>
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="w-4 h-4 mr-2" />
                Add New Room
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[600px]">
              <DialogHeader>
                <DialogTitle>Add New Room</DialogTitle>
                <DialogDescription>Create a new room in the hotel.</DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreateRoom}>
                <div className="grid gap-4 py-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="room-number">Room Number *</Label>
                      <Input 
                        id="room-number" 
                        placeholder="101" 
                        value={formData.number}
                        onChange={(e) => setFormData(prev => ({ ...prev, number: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="room-type">Room Type *</Label>
                      <Select value={formData.type} onValueChange={(value) => setFormData(prev => ({ ...prev, type: value }))}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select type" />
                        </SelectTrigger>
                        <SelectContent>
                          {roomTypes.map(type => (
                            <SelectItem key={type.value} value={type.value}>
                              {type.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="floor">Floor *</Label>
                      <Input 
                        id="floor" 
                        type="number" 
                        placeholder="1" 
                        value={formData.floor}
                        onChange={(e) => setFormData(prev => ({ ...prev, floor: parseInt(e.target.value) || 1 }))}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="capacity">Capacity *</Label>
                      <Input 
                        id="capacity" 
                        type="number" 
                        placeholder="2" 
                        value={formData.capacity}
                        onChange={(e) => setFormData(prev => ({ ...prev, capacity: parseInt(e.target.value) || 1 }))}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="price">Price per Night *</Label>
                      <Input 
                        id="price" 
                        type="number" 
                        placeholder="2500" 
                        value={formData.price}
                        onChange={(e) => setFormData(prev => ({ ...prev, price: parseFloat(e.target.value) || 0 }))}
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Amenities</Label>
                    <div className="grid grid-cols-3 gap-2 max-h-32 overflow-y-auto">
                      {commonAmenities.map((amenity) => (
                        <div key={amenity} className="flex items-center space-x-2">
                          <input
                            type="checkbox"
                            id={`amenity-${amenity}`}
                            checked={selectedAmenities.includes(amenity)}
                            onChange={() => toggleAmenity(amenity)}
                            className="rounded"
                          />
                          <Label htmlFor={`amenity-${amenity}`} className="text-sm">
                            {amenity}
                          </Label>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? "Creating..." : "Create Room"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <Input
              placeholder="Search rooms..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="max-w-sm"
            />
          </div>
          <div className="flex gap-2">
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="available">Available</SelectItem>
                <SelectItem value="occupied">Occupied</SelectItem>
                <SelectItem value="unclean">Unclean</SelectItem>
                <SelectItem value="maintenance">Maintenance</SelectItem>
                <SelectItem value="cleaning">Cleaning</SelectItem>
                <SelectItem value="blocked">Blocked</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterFloor} onValueChange={setFilterFloor}>
              <SelectTrigger className="w-24">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Floors</SelectItem>
                <SelectItem value="1">Floor 1</SelectItem>
                <SelectItem value="2">Floor 2</SelectItem>
                <SelectItem value="3">Floor 3</SelectItem>
                <SelectItem value="4">Floor 4</SelectItem>
                <SelectItem value="5">Floor 5</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {roomTypes.map(type => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredRooms.map((room) => (
            <Card key={room.id} className="relative">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">Room {room.number}</CardTitle>
                  <Badge variant={statusConfig[room.status as keyof typeof statusConfig]?.variant || "outline"}>
                    {statusConfig[room.status as keyof typeof statusConfig]?.label || room.status}
                  </Badge>
                </div>
                <CardDescription>
                  {room.type} • Floor {room.floor} • {room.capacity} guests
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-2xl font-bold">₹{room.price.toLocaleString()}</span>
                  <span className="text-sm text-muted-foreground">per night</span>
                </div>
                
                {room.amenities && (
                  <div className="flex flex-wrap gap-1">
                    {room.amenities.split(",").slice(0, 3).map((amenity, index) => (
                      <div key={index} className="flex items-center gap-1 px-2 py-1 bg-gray-100 rounded-md text-xs">
                        {getAmenityIcon(amenity)}
                        {amenity.trim()}
                      </div>
                    ))}
                    {room.amenities.split(",").length > 3 && (
                      <div className="text-xs text-muted-foreground">
                        +{room.amenities.split(",").length - 3} more
                      </div>
                    )}
                  </div>
                )}
                
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    onClick={() => handleViewRoom(room)}
                  >
                    <Eye className="h-4 w-4 mr-1" />
                    View
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleEditRoom(room)}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDeleteRoomClick(room)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                
                {(room.status === "occupied" || room.status === "confirmed") && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleTransferRoomClick(room)}
                    className="w-full"
                  >
                    <ArrowRight className="h-4 w-4 mr-1" />
                    Transfer Guest
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        {/* View Room Dialog */}
        <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
          <DialogContent className="sm:max-w-[800px] max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Room Details</DialogTitle>
              <DialogDescription>View detailed information about this room.</DialogDescription>
            </DialogHeader>
            {selectedRoom && (
              <Tabs defaultValue="details" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="details">Details</TabsTrigger>
                  <TabsTrigger value="bookings">Booking History</TabsTrigger>
                </TabsList>

                <TabsContent value="details" className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-sm">Basic Information</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Room Number</span>
                          <p className="font-medium text-lg">{selectedRoom.number}</p>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Type</span>
                          <p className="font-medium">{selectedRoom.type}</p>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Floor</span>
                          <p>{selectedRoom.floor}</p>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Status</span>
                          <Badge 
                            variant={statusConfig[selectedRoom.status as keyof typeof statusConfig]?.variant || "outline"}
                          >
                            {statusConfig[selectedRoom.status as keyof typeof statusConfig]?.label || selectedRoom.status}
                          </Badge>
                        </div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-sm">Pricing & Capacity</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Capacity</span>
                          <p className="font-medium">{selectedRoom.capacity} guests</p>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Price per Night</span>
                          <p className="font-medium text-lg">₹{selectedRoom.price.toLocaleString()}</p>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm">Amenities</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="flex flex-wrap gap-2">
                        {selectedRoom.amenities ? selectedRoom.amenities.split(",").map((amenity, index) => (
                          <div key={index} className="flex items-center gap-1 px-2 py-1 bg-gray-100 rounded-md text-sm">
                            {getAmenityIcon(amenity)}
                            {amenity.trim()}
                          </div>
                        )) : (
                          <p className="text-muted-foreground text-sm">No amenities listed</p>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="bookings" className="space-y-4">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-semibold">Booking History</h3>
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => selectedRoom && fetchRoomBookings(selectedRoom.id)}
                    >
                      Refresh
                    </Button>
                  </div>
                  {!roomBookings || roomBookings.length === 0 ? (
                    <p className="text-muted-foreground">No booking history found for this room.</p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {roomBookings.map((booking) => (
                        <Card key={booking.id}>
                          <CardContent className="p-4">
                            <div className="flex justify-between items-start">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-2">
                                  <p className="font-medium">{booking.guest?.name || "N/A"}</p>
                                  <Badge variant={booking.status === "checked-out" ? "default" : "secondary"}>
                                    {booking.status}
                                  </Badge>
                                </div>
                                <div className="grid grid-cols-2 gap-4 text-sm">
                                  <div>
                                    <p className="text-muted-foreground">Booking #</p>
                                    <p className="font-mono">{booking.booking_number}</p>
                                  </div>
                                  <div>
                                    <p className="text-muted-foreground">Guest Contact</p>
                                    <p>{booking.guest?.phone || "N/A"}</p>
                                  </div>
                                  <div>
                                    <p className="text-muted-foreground">Check-in</p>
                                    <p>{booking.check_in ? format(new Date(booking.check_in), "MMM dd, yyyy") : "N/A"}</p>
                                  </div>
                                  <div>
                                    <p className="text-muted-foreground">Check-out</p>
                                    <p>{booking.check_out ? format(new Date(booking.check_out), "MMM dd, yyyy") : "N/A"}</p>
                                  </div>
                                  <div>
                                    <p className="text-muted-foreground">Amount</p>
                                    <p className="font-medium">₹{booking.total_amount}</p>
                                  </div>
                                  <div>
                                    <p className="text-muted-foreground">Staff</p>
                                    <p>{booking.staff?.name || "N/A"}</p>
                                  </div>
                                </div>
                                {booking.special_requests && (
                                  <div className="mt-2">
                                    <p className="text-muted-foreground text-sm">Special Requests</p>
                                    <p className="text-sm">{booking.special_requests}</p>
                                  </div>
                                )}
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </TabsContent>
              </Tabs>
            )}
          </DialogContent>
        </Dialog>

        {/* Edit Room Dialog */}
        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className="sm:max-w-[600px]">
            <DialogHeader>
              <DialogTitle>Edit Room</DialogTitle>
              <DialogDescription>Update room information</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleUpdateRoom}>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="edit-room-number">Room Number *</Label>
                    <Input 
                      id="edit-room-number" 
                      value={formData.number}
                      onChange={(e) => setFormData(prev => ({ ...prev, number: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-room-type">Room Type *</Label>
                    <Select value={formData.type} onValueChange={(value) => setFormData(prev => ({ ...prev, type: value }))}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {roomTypes.map(type => (
                          <SelectItem key={type.value} value={type.value}>
                            {type.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="edit-floor">Floor *</Label>
                    <Input 
                      id="edit-floor" 
                      type="number" 
                      value={formData.floor}
                      onChange={(e) => setFormData(prev => ({ ...prev, floor: parseInt(e.target.value) || 1 }))}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-capacity">Capacity *</Label>
                    <Input 
                      id="edit-capacity" 
                      type="number" 
                      value={formData.capacity}
                      onChange={(e) => setFormData(prev => ({ ...prev, capacity: parseInt(e.target.value) || 1 }))}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-price">Price per Night *</Label>
                    <Input 
                      id="edit-price" 
                      type="number" 
                      value={formData.price}
                      onChange={(e) => setFormData(prev => ({ ...prev, price: parseFloat(e.target.value) || 0 }))}
                      required
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Amenities</Label>
                  <div className="grid grid-cols-3 gap-2 max-h-32 overflow-y-auto">
                    {commonAmenities.map((amenity) => (
                      <div key={amenity} className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          id={`edit-amenity-${amenity}`}
                          checked={selectedAmenities.includes(amenity)}
                          onChange={() => toggleAmenity(amenity)}
                          className="rounded"
                        />
                        <Label htmlFor={`edit-amenity-${amenity}`} className="text-sm">
                          {amenity}
                        </Label>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Saving..." : "Save Changes"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Room</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete room {selectedRoom?.number}? This action cannot be undone.
                {selectedRoom?.status === "occupied" && (
                  <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded">
                    <AlertTriangle className="h-4 w-4 text-red-600 inline mr-1" />
                    <span className="text-red-600 text-sm">Cannot delete occupied room</span>
                  </div>
                )}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction 
                onClick={handleDeleteRoom} 
                className="bg-red-600 hover:bg-red-700"
                disabled={selectedRoom?.status === "occupied" || submitting}
              >
                {submitting ? "Deleting..." : "Delete"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Transfer Room Dialog */}
        <Dialog open={isTransferDialogOpen} onOpenChange={setIsTransferDialogOpen}>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Transfer Guest to Another Room</DialogTitle>
              <DialogDescription>Move the guest from the current room to an available room.</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleTransferRoom}>
              <div className="grid gap-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="transfer-booking">Select Booking to Transfer *</Label>
                  <Select 
                    value={transferData.bookingId} 
                    onValueChange={(value) => setTransferData(prev => ({ ...prev, bookingId: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select booking to transfer" />
                    </SelectTrigger>
                    <SelectContent>
                      {roomBookings
                        .filter(booking => booking.status === "confirmed" || booking.status === "checked-in")
                        .map(booking => (
                          <SelectItem key={booking.id} value={booking.id}>
                            {booking.guest?.name || "Guest"} - {booking.booking_number} ({booking.status})
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="transfer-to-room">Transfer to Room *</Label>
                  <Select 
                    value={transferData.toRoomId} 
                    onValueChange={(value) => setTransferData(prev => ({ ...prev, toRoomId: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select available room" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableRooms.map(room => (
                        <SelectItem key={room.id} value={room.id}>
                          {room.number} - {room.type} (₹{room.price.toLocaleString()})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="transfer-reason">Reason for Transfer</Label>
                  <Textarea 
                    id="transfer-reason" 
                    placeholder="e.g., Maintenance, Guest request, etc."
                    value={transferData.reason}
                    onChange={(e) => setTransferData(prev => ({ ...prev, reason: e.target.value }))}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsTransferDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting || !transferData.toRoomId || !transferData.bookingId}>
                  {submitting ? "Transferring..." : "Transfer Guest"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  )
} 