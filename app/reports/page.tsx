"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { DashboardLayout } from "@/components/dashboard-layout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useToast } from "@/hooks/use-toast"
import { supabase } from "@/lib/supabase"
import { format, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, subDays, subWeeks, subMonths } from "date-fns"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from "recharts"
import { Download, Calendar, TrendingUp, Users, CreditCard, Activity, RefreshCw } from "lucide-react"

// Custom Tooltip component for better contrast in light mode
interface TooltipProps {
  active?: boolean
  payload?: Array<{
    name: string
    value: number
    color?: string
  }>
  label?: string
}

const CustomTooltip = ({ active, payload, label }: TooltipProps) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg p-3 text-sm">
        <p className="font-medium text-gray-900 dark:text-gray-100 mb-2">{`Date: ${label}`}</p>
        {payload.map((entry, index) => (
          <p key={index} className="text-gray-700 dark:text-gray-300" style={{ color: entry.color }}>
            {`${entry.name}: ${entry.name === 'Revenue' ? `₹${entry.value?.toLocaleString()}` : `${entry.value?.toFixed(1)}%`}`}
          </p>
        ))}
      </div>
    )
  }
  return null
}

// Custom Pie Tooltip component
interface PieTooltipProps {
  active?: boolean
  payload?: Array<{
    name: string
    value: number
  }>
}

const CustomPieTooltip = ({ active, payload }: PieTooltipProps) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg p-3 text-sm">
        <p className="font-medium text-gray-900 dark:text-gray-100">
          {`${payload[0].name}: ${payload[0].value}`}
        </p>
      </div>
    )
  }
  return null
}

interface DaySettlementData {
  billNo: string
  roomNo: string
  guestName: string
  arrivalType: string
  paymentMethod: string
  amount: number
  staffHandler: string
  time: string
}

interface AdvanceCollectionData {
  receiptNo: string
  billNo: string
  roomNo: string
  guestName: string
  arrivalType: string
  paymentMethod: string
  amount: number
  staffHandler: string
  time: string
}

interface OccupancyAnalysisData {
  date: string
  roomAvail: number
  soldRooms: number
  roomRevenue: number
  soldRoomPercent: number
  single: number
  double: number
  triple: number
  quad: number
  childPax: number
  extraPax: number
  pax: number
  arr: number
  arp: number
  revPAR: number
}

export default function ReportsPage() {
  const [loading, setLoading] = useState(true)
  const [dateRange, setDateRange] = useState("today")
  const [customStartDate, setCustomStartDate] = useState("")
  const [customEndDate, setCustomEndDate] = useState("")
  const [daySettlementData, setDaySettlementData] = useState<DaySettlementData[]>([])
  const [advanceCollectionData, setAdvanceCollectionData] = useState<AdvanceCollectionData[]>([])
  const [occupancyAnalysisData, setOccupancyAnalysisData] = useState<OccupancyAnalysisData[]>([])
  const [stats, setStats] = useState({
    totalRevenue: 0,
    totalBookings: 0,
    averageOccupancy: 0,
    totalGuests: 0
  })

  const { toast } = useToast()

  useEffect(() => {
    fetchReportData()
  }, [dateRange, customStartDate, customEndDate])

  const getDateRange = () => {
    const now = new Date()
    
    switch (dateRange) {
      case "today":
        return {
          start: startOfDay(now),
          end: endOfDay(now)
        }
      case "yesterday":
        const yesterday = subDays(now, 1)
        return {
          start: startOfDay(yesterday),
          end: endOfDay(yesterday)
        }
      case "week":
        return {
          start: startOfWeek(now, { weekStartsOn: 1 }),
          end: endOfWeek(now, { weekStartsOn: 1 })
        }
      case "month":
        return {
          start: startOfMonth(now),
          end: endOfMonth(now)
        }
      case "custom":
        if (customStartDate && customEndDate) {
          return {
            start: new Date(customStartDate),
            end: new Date(customEndDate)
          }
        }
        return {
          start: startOfDay(now),
          end: endOfDay(now)
        }
      default:
        return {
          start: startOfDay(now),
          end: endOfDay(now)
        }
    }
  }

  const fetchReportData = async () => {
    try {
      setLoading(true)
      const { start, end } = getDateRange()
      
      // Fetch bookings for the date range
      const { data: bookings, error: bookingsError } = await supabase
        .from("bookings")
        .select(`
          *,
          guest:guests(name, email, phone),
          staff:staff_id(name),
          room:rooms(number, type, price)
        `)
        .gte("created_at", start.toISOString())
        .lte("created_at", end.toISOString())
        .order("created_at", { ascending: false })

      if (bookingsError) throw bookingsError

      // Fetch rooms for occupancy calculation
      const { data: rooms, error: roomsError } = await supabase
        .from("rooms")
        .select("id, number, type, status")

      if (roomsError) throw roomsError

      // Process day settlement data
      const settlementData: DaySettlementData[] = bookings?.map(booking => ({
        billNo: booking.booking_number,
        roomNo: booking.room?.number || "N/A",
        guestName: booking.guest?.name || "N/A",
        arrivalType: booking.arrival_type || "Walk-in",
        paymentMethod: booking.payment_method || "Cash",
        amount: booking.total_amount || 0,
        staffHandler: booking.staff?.name || "N/A",
        time: format(new Date(booking.created_at), "HH:mm")
      })) || []

      setDaySettlementData(settlementData)

      // Process advance collection data
      const advanceData: AdvanceCollectionData[] = bookings?.filter(b => b.advance_amount > 0).map(booking => ({
        receiptNo: `AC${booking.booking_number}`,
        billNo: booking.booking_number,
        roomNo: booking.room?.number || "N/A",
        guestName: booking.guest?.name || "N/A",
        arrivalType: booking.arrival_type || "Walk-in",
        paymentMethod: booking.payment_method || "Cash",
        amount: booking.advance_amount || 0,
        staffHandler: booking.staff?.name || "N/A",
        time: format(new Date(booking.created_at), "HH:mm")
      })) || []

      setAdvanceCollectionData(advanceData)

      // Calculate occupancy analysis
      const totalRooms = rooms?.length || 0
      const occupancyData: OccupancyAnalysisData[] = []

      // Generate daily occupancy data for the date range
      let currentDate = new Date(start)
      while (currentDate <= end) {
        const dayBookings = bookings?.filter(b => {
          const bookingDate = new Date(b.created_at)
          return format(bookingDate, "yyyy-MM-dd") === format(currentDate, "yyyy-MM-dd")
        }) || []

        const soldRooms = dayBookings.length
        const roomRevenue = dayBookings.reduce((sum, b) => sum + (b.total_amount || 0), 0)
        const soldRoomPercent = totalRooms > 0 ? (soldRooms / totalRooms) * 100 : 0

        // Calculate guest counts (simplified - assuming 2 guests per room)
        const pax = soldRooms * 2
        const single = Math.floor(soldRooms * 0.4)
        const double = Math.floor(soldRooms * 0.5)
        const triple = Math.floor(soldRooms * 0.08)
        const quad = Math.floor(soldRooms * 0.02)
        const childPax = Math.floor(pax * 0.1)
        const extraPax = Math.floor(pax * 0.05)

        const arr = soldRooms > 0 ? roomRevenue / soldRooms : 0
        const arp = pax > 0 ? roomRevenue / pax : 0
        const revPAR = totalRooms > 0 ? roomRevenue / totalRooms : 0

        occupancyData.push({
          date: format(currentDate, "MMM dd"),
          roomAvail: totalRooms,
          soldRooms,
          roomRevenue,
          soldRoomPercent,
          single,
          double,
          triple,
          quad,
          childPax,
          extraPax,
          pax,
          arr,
          arp,
          revPAR
        })

        currentDate.setDate(currentDate.getDate() + 1)
      }

      setOccupancyAnalysisData(occupancyData)

      // Calculate overall stats
      const totalRevenue = bookings?.reduce((sum, b) => sum + (b.total_amount || 0), 0) || 0
      const totalBookings = bookings?.length || 0
      const averageOccupancy = totalRooms > 0 ? (totalBookings / totalRooms) * 100 : 0
      const totalGuests = bookings?.reduce((sum, b) => sum + 2, 0) || 0 // Assuming 2 guests per booking

      setStats({
        totalRevenue,
        totalBookings,
        averageOccupancy,
        totalGuests
      })

    } catch (error) {
      console.error("Error fetching report data:", error)
      toast({
        title: "Error",
        description: "Failed to fetch report data",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const exportReport = (type: string) => {
    let data: any[] = []
    let filename = ""

    switch (type) {
      case "settlement":
        data = daySettlementData
        filename = `day-settlement-${format(new Date(), "yyyy-MM-dd")}.csv`
        break
      case "advance":
        data = advanceCollectionData
        filename = `advance-collection-${format(new Date(), "yyyy-MM-dd")}.csv`
        break
      case "occupancy":
        data = occupancyAnalysisData
        filename = `occupancy-analysis-${format(new Date(), "yyyy-MM-dd")}.csv`
        break
    }

    if (data.length === 0) {
      toast({
        title: "No Data",
        description: "No data available to export",
        variant: "destructive",
      })
      return
    }

    const headers = Object.keys(data[0])
    const csvContent = [
      headers.join(","),
      ...data.map(row => headers.map(header => row[header]).join(","))
    ].join("\n")

    const blob = new Blob([csvContent], { type: "text/csv" })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = filename
    a.click()
    window.URL.revokeObjectURL(url)

    toast({
      title: "Success",
      description: "Report exported successfully",
    })
  }

  const chartData = occupancyAnalysisData.map(item => ({
    date: item.date,
    occupancy: item.soldRoomPercent,
    revenue: item.roomRevenue,
    revPAR: item.revPAR
  }))

  const roomTypeData = [
    { name: "Single", value: occupancyAnalysisData.reduce((sum, item) => sum + item.single, 0), color: "#8884d8" },
    { name: "Double", value: occupancyAnalysisData.reduce((sum, item) => sum + item.double, 0), color: "#82ca9d" },
    { name: "Triple", value: occupancyAnalysisData.reduce((sum, item) => sum + item.triple, 0), color: "#ffc658" },
    { name: "Quad", value: occupancyAnalysisData.reduce((sum, item) => sum + item.quad, 0), color: "#ff7300" },
  ]

  return (
    <DashboardLayout>
      <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reports & Analytics</h1>
          <p className="text-muted-foreground">
            Comprehensive reports and analytics for your hotel operations
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchReportData} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Date Range Selector */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Date Range
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-4">
            <div className="space-y-2">
              <Label htmlFor="date-range">Report Period</Label>
              <Select value={dateRange} onValueChange={setDateRange}>
                <SelectTrigger>
                  <SelectValue placeholder="Select period" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="today">Today</SelectItem>
                  <SelectItem value="yesterday">Yesterday</SelectItem>
                  <SelectItem value="week">This Week</SelectItem>
                  <SelectItem value="month">This Month</SelectItem>
                  <SelectItem value="custom">Custom Range</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {dateRange === "custom" && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="start-date">Start Date</Label>
                  <Input
                    id="start-date"
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="end-date">End Date</Label>
                  <Input
                    id="end-date"
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                  />
                </div>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">₹{stats.totalRevenue.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">
              {dateRange === "today" ? "Today's revenue" : 
               dateRange === "week" ? "This week's revenue" :
               dateRange === "month" ? "This month's revenue" : "Revenue"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Bookings</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalBookings}</div>
            <p className="text-xs text-muted-foreground">
              {dateRange === "today" ? "Today's bookings" : 
               dateRange === "week" ? "This week's bookings" :
               dateRange === "month" ? "This month's bookings" : "Bookings"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Average Occupancy</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.averageOccupancy.toFixed(1)}%</div>
            <p className="text-xs text-muted-foreground">
              {dateRange === "today" ? "Today's occupancy" : 
               dateRange === "week" ? "This week's occupancy" :
               dateRange === "month" ? "This month's occupancy" : "Occupancy rate"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Guests</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalGuests}</div>
            <p className="text-xs text-muted-foreground">
              {dateRange === "today" ? "Today's guests" : 
               dateRange === "week" ? "This week's guests" :
               dateRange === "month" ? "This month's guests" : "Total guests"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Occupancy & Revenue Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis yAxisId="left" />
                <YAxis yAxisId="right" orientation="right" />
                <Tooltip content={<CustomTooltip />} />
                <Legend />
                <Line yAxisId="left" type="monotone" dataKey="occupancy" stroke="#8884d8" name="Occupancy %" />
                <Line yAxisId="right" type="monotone" dataKey="revenue" stroke="#82ca9d" name="Revenue" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Room Type Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={roomTypeData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {roomTypeData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<CustomPieTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Reports */}
      <Tabs defaultValue="day-settlement" className="space-y-4">
        <TabsList>
          <TabsTrigger value="day-settlement">Day Settlement</TabsTrigger>
          <TabsTrigger value="advance-collection">Advance Collection</TabsTrigger>
          <TabsTrigger value="occupancy-analysis">Occupancy Analysis</TabsTrigger>
        </TabsList>

        <TabsContent value="day-settlement">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Day Settlement Report</CardTitle>
                <Button onClick={() => exportReport("settlement")} disabled={daySettlementData.length === 0}>
                  <Download className="h-4 w-4 mr-2" />
                  Export
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : daySettlementData.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No settlement data available for the selected period
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Bill No.</TableHead>
                      <TableHead>Room No.</TableHead>
                      <TableHead>Guest Name</TableHead>
                      <TableHead>Arrival Type</TableHead>
                      <TableHead>Payment Method</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Staff Handler</TableHead>
                      <TableHead>Time</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {daySettlementData.map((item) => (
                      <TableRow key={item.billNo}>
                        <TableCell className="font-medium">{item.billNo}</TableCell>
                        <TableCell>{item.roomNo}</TableCell>
                        <TableCell>{item.guestName}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{item.arrivalType}</Badge>
                        </TableCell>
                        <TableCell>{item.paymentMethod}</TableCell>
                        <TableCell>₹{item.amount.toLocaleString()}</TableCell>
                        <TableCell>{item.staffHandler}</TableCell>
                        <TableCell>{item.time}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="advance-collection">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Advance Collection Report</CardTitle>
                <Button onClick={() => exportReport("advance")} disabled={advanceCollectionData.length === 0}>
                  <Download className="h-4 w-4 mr-2" />
                  Export
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : advanceCollectionData.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No advance collection data available for the selected period
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Receipt No.</TableHead>
                      <TableHead>Bill No.</TableHead>
                      <TableHead>Room No.</TableHead>
                      <TableHead>Guest Name</TableHead>
                      <TableHead>Arrival Type</TableHead>
                      <TableHead>Payment Method</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Staff Handler</TableHead>
                      <TableHead>Time</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {advanceCollectionData.map((item) => (
                      <TableRow key={item.receiptNo}>
                        <TableCell className="font-medium">{item.receiptNo}</TableCell>
                        <TableCell>{item.billNo}</TableCell>
                        <TableCell>{item.roomNo}</TableCell>
                        <TableCell>{item.guestName}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{item.arrivalType}</Badge>
                        </TableCell>
                        <TableCell>{item.paymentMethod}</TableCell>
                        <TableCell>₹{item.amount.toLocaleString()}</TableCell>
                        <TableCell>{item.staffHandler}</TableCell>
                        <TableCell>{item.time}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="occupancy-analysis">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Occupancy Analysis Report</CardTitle>
                <Button onClick={() => exportReport("occupancy")} disabled={occupancyAnalysisData.length === 0}>
                  <Download className="h-4 w-4 mr-2" />
                  Export
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : occupancyAnalysisData.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No occupancy data available for the selected period
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Room Avail</TableHead>
                      <TableHead>Sold Rooms</TableHead>
                      <TableHead>Room Revenue</TableHead>
                      <TableHead>Sold Room %</TableHead>
                      <TableHead>Single</TableHead>
                      <TableHead>Double</TableHead>
                      <TableHead>Triple</TableHead>
                      <TableHead>Quad</TableHead>
                      <TableHead>Child Pax</TableHead>
                      <TableHead>Extra Pax</TableHead>
                      <TableHead>Pax</TableHead>
                      <TableHead>ARR</TableHead>
                      <TableHead>ARP</TableHead>
                      <TableHead>RevPAR</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {occupancyAnalysisData.map((item) => (
                      <TableRow key={item.date}>
                        <TableCell className="font-medium">{item.date}</TableCell>
                        <TableCell>{item.roomAvail}</TableCell>
                        <TableCell>{item.soldRooms}</TableCell>
                        <TableCell>₹{item.roomRevenue.toLocaleString()}</TableCell>
                        <TableCell>{item.soldRoomPercent.toFixed(1)}%</TableCell>
                        <TableCell>{item.single}</TableCell>
                        <TableCell>{item.double}</TableCell>
                        <TableCell>{item.triple}</TableCell>
                        <TableCell>{item.quad}</TableCell>
                        <TableCell>{item.childPax}</TableCell>
                        <TableCell>{item.extraPax}</TableCell>
                        <TableCell>{item.pax}</TableCell>
                        <TableCell>₹{item.arr.toFixed(0)}</TableCell>
                        <TableCell>₹{item.arp.toFixed(0)}</TableCell>
                        <TableCell>₹{item.revPAR.toFixed(0)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      </div>
    </DashboardLayout>
  )
}
