//customer management



import { useState, useEffect, type MutableRefObject } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Eye, Filter, Search, Mail, Phone, RotateCcw, Users, User as UserIcon, UserCheck, HelpCircle, Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { format } from "date-fns";
import { UserDetailsModal } from "@/components/UserDetailsModal";
import { getNumericCountryCode } from "@/lib/countryCodes";

interface User {
  id: number;
  fullName: string;
  email: string;
  mobileNumber: string | null;
  countryCode: string;
  signupDate: string;
  isSuspended: boolean;
  gender?: string;
  role?: string;
}

interface CustomerManagementViewProps {
  users: User[];
  onDataChange: () => void;
  exportRef?: MutableRefObject<(() => void) | null>;
}

export function CustomerManagementView({ users, onDataChange, exportRef }: CustomerManagementViewProps) {
  // Filter out admins - only show customers
  const customersOnly = users.filter((u) => u.role !== "admin");

  const [searchQuery, setSearchQuery] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [genderFilter, setGenderFilter] = useState("all");
  const [periodFilter, setPeriodFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [filteredUsers, setFilteredUsers] = useState(customersOnly);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  // Active filter count
  const activeFiltersCount =
    (genderFilter !== "all" ? 1 : 0) +
    (periodFilter !== "all" ? 1 : 0) +
    (statusFilter !== "all" ? 1 : 0);

  // Real-time filtering
  const applyFilters = (
    query = searchQuery,
    gender = genderFilter,
    period = periodFilter,
    status = statusFilter
  ) => {
    let list = customersOnly;

    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter(
        (user) =>
          (user.fullName && user.fullName.toLowerCase().includes(q)) ||
          (user.email && user.email.toLowerCase().includes(q)) ||
          (user.mobileNumber && user.mobileNumber.includes(q))
      );
    }

    if (gender !== "all") {
      if (gender === "Not Specified") {
        list = list.filter((u) => !u.gender || u.gender === "");
      } else {
        list = list.filter(
          (u) => u.gender && u.gender.toLowerCase() === gender.toLowerCase()
        );
      }
    }

    if (period !== "all") {
      const now = new Date();
      list = list.filter((u) => {
        const signup = new Date(u.signupDate);
        if (isNaN(signup.getTime())) return true;
        const diffDays = Math.ceil(
          Math.abs(now.getTime() - signup.getTime()) / (1000 * 60 * 60 * 24)
        );
        switch (period) {
          case "7days":
            return diffDays <= 7;
          case "30days":
            return diffDays <= 30;
          case "90days":
            return diffDays <= 90;
          case "thisMonth":
            return (
              signup.getMonth() === now.getMonth() &&
              signup.getFullYear() === now.getFullYear()
            );
          default:
            return true;
        }
      });
    }

    if (status !== "all") {
      if (status === "active") {
        list = list.filter((u) => !u.isSuspended);
      } else if (status === "suspended") {
        list = list.filter((u) => u.isSuspended);
      }
    }

    setFilteredUsers(list);
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setGenderFilter("all");
    setPeriodFilter("all");
    setStatusFilter("all");
    applyFilters(searchQuery, "all", "all", "all");
  };

  // Update filteredUsers when users list changes
  useEffect(() => {
    applyFilters(searchQuery, genderFilter, periodFilter, statusFilter);
  }, [users]);

  // Calculate metrics based on real customer data
  const totalCustomers = customersOnly.length;
  const maleCustomers = customersOnly.filter((u) => u.gender?.toLowerCase() === "male").length;
  const femaleCustomers = customersOnly.filter((u) => u.gender?.toLowerCase() === "female").length;
  const othersCustomers = customersOnly.filter((u) => u.gender?.toLowerCase() === "other").length;
  const notSpecifiedCustomers = customersOnly.filter((u) => !u.gender || u.gender === "").length;
  const thisMonth = customersOnly.filter(
    (u) => {
      const d = new Date(u.signupDate);
      return !isNaN(d.getTime()) && d.getMonth() === new Date().getMonth();
    }
  ).length;

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
  const paginatedUsers = filteredUsers.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const getInitials = (name: string) => {
    const parts = name.trim().split(" ");
    if (parts.length === 1) {
      return name.substring(0, 2).toUpperCase();
    }
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const getAvatarColor = (id: number) => {
    const colors = [
      "bg-blue-500",
      "bg-green-500",
      "bg-purple-500",
      "bg-pink-500",
      "bg-amber-500",
      "bg-red-500",
      "bg-indigo-500",
      "bg-cyan-500",
    ];
    return colors[id % colors.length];
  };

  const isValidMobileNumber = (mobileNumber: string | null) => {
    if (!mobileNumber) return false;
    const cleaned = mobileNumber.replace(/\D/g, "");
    return cleaned.length >= 10 && cleaned !== "0000000000";
  };

  const handleExportList = () => {
    const headers = ["Full Name", "Email", "Phone", "Registration Date"];
    const csvContent = [
      headers.join(","),
      ...filteredUsers.map((user) => {
        const dateObj = new Date(user.signupDate);
        const day = String(dateObj.getDate()).padStart(2, "0");
        const month = String(dateObj.getMonth() + 1).padStart(2, "0");
        const year = dateObj.getFullYear();
        const formattedDate = `${day}/${month}/${year}`;

        return [
          user.fullName,
          user.email,
          isValidMobileNumber(user.mobileNumber)
            ? `+${getNumericCountryCode(user.countryCode)} ${user.mobileNumber}`
            : "",
          formattedDate,
        ];
      }),
    ]
      .map((row) => row.map((cell) => `"${cell}"`).join(","))
      .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `customers_${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
  };

  if (exportRef) {
    exportRef.current = handleExportList;
  }

  return (
    <div className="space-y-6">
      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        <Card className="rounded-2xl shadow-md border-0 bg-white">
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-blue-500 rounded-lg flex items-center justify-center text-white shrink-0">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <div className="text-2xl font-bold text-gray-900">{totalCustomers}</div>
                <div className="text-sm text-gray-600">Total Customer</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-md border-0 bg-white">
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-sky-500 rounded-lg flex items-center justify-center text-white shrink-0">
                <UserIcon className="w-6 h-6" />
              </div>
              <div>
                <div className="text-2xl font-bold text-gray-900">{maleCustomers}</div>
                <div className="text-sm text-gray-600">Male Customer</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-md border-0 bg-white">
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-pink-500 rounded-lg flex items-center justify-center text-white shrink-0">
                <UserCheck className="w-6 h-6" />
              </div>
              <div>
                <div className="text-2xl font-bold text-gray-900">{femaleCustomers}</div>
                <div className="text-sm text-gray-600">Female Customer</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-md border-0 bg-white">
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-purple-500 rounded-lg flex items-center justify-center text-white shrink-0">
                <UserIcon className="w-6 h-6" />
              </div>
              <div>
                <div className="text-2xl font-bold text-gray-900">{othersCustomers}</div>
                <div className="text-sm text-gray-600">Others Customers</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-md border-0 bg-white">
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-gray-500 rounded-lg flex items-center justify-center text-white shrink-0">
                <HelpCircle className="w-6 h-6" />
              </div>
              <div>
                <div className="text-2xl font-bold text-gray-900">{notSpecifiedCustomers}</div>
                <div className="text-sm text-gray-600">Not Specified</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-md border-0 bg-white">
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-orange-500 rounded-lg flex items-center justify-center text-white shrink-0">
                <Calendar className="w-6 h-6" />
              </div>
              <div>
                <div className="text-2xl font-bold text-gray-900">{thisMonth}</div>
                <div className="text-sm text-gray-600">This Month</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search and Filter (CRM Popover Filter UI) */}
      <Card className="border border-gray-200 shadow-md rounded-2xl bg-white">
        <CardContent className="p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search by name, email, phone, or blood group..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  applyFilters(e.target.value, genderFilter, periodFilter, statusFilter);
                }}
                className="pl-10 h-10 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:border-transparent transition-all"
              />
            </div>

            {/* CRM Style Filter Popover */}
            <Popover open={filterOpen} onOpenChange={setFilterOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" className="flex items-center gap-2 h-10 border-gray-300">
                  <Filter className="w-4 h-4 text-gray-500" />
                  <span>Filter</span>
                  {activeFiltersCount > 0 && (
                    <span className="px-1.5 py-0.5 text-xs bg-blue-600 text-white font-semibold rounded-full">
                      {activeFiltersCount}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80 p-5 space-y-4 shadow-xl border-gray-200 bg-white z-50" align="end">
                <div className="flex items-center justify-between border-b pb-2">
                  <h4 className="font-semibold text-gray-900 text-sm">Filter Customers</h4>
                  {activeFiltersCount > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-xs text-blue-600 hover:text-blue-700 h-auto p-0 flex items-center gap-1"
                      onClick={handleResetFilters}
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset All
                    </Button>
                  )}
                </div>

                <div>
                  <Label className="text-xs font-medium text-gray-700">Gender</Label>
                  <Select
                    value={genderFilter}
                    onValueChange={(val) => {
                      setGenderFilter(val);
                      applyFilters(searchQuery, val, periodFilter, statusFilter);
                    }}
                  >
                    <SelectTrigger className="mt-1 h-9 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:border-transparent transition-all">
                      <SelectValue placeholder="All Genders" />
                    </SelectTrigger>
                    <SelectContent className="bg-white z-50">
                      <SelectItem value="all">All Genders</SelectItem>
                      <SelectItem value="Male">Male</SelectItem>
                      <SelectItem value="Female">Female</SelectItem>
                      <SelectItem value="Other">Other</SelectItem>
                      <SelectItem value="Not Specified">Not Specified</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-xs font-medium text-gray-700">Registration Period</Label>
                  <Select
                    value={periodFilter}
                    onValueChange={(val) => {
                      setPeriodFilter(val);
                      applyFilters(searchQuery, genderFilter, val, statusFilter);
                    }}
                  >
                    <SelectTrigger className="mt-1 h-9 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:border-transparent transition-all">
                      <SelectValue placeholder="All Time" />
                    </SelectTrigger>
                    <SelectContent className="bg-white z-50">
                      <SelectItem value="all">All Time</SelectItem>
                      <SelectItem value="7days">Last 7 Days</SelectItem>
                      <SelectItem value="30days">Last 30 Days</SelectItem>
                      <SelectItem value="90days">Last 90 Days</SelectItem>
                      <SelectItem value="thisMonth">This Month</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-xs font-medium text-gray-700">Account Status</Label>
                  <Select
                    value={statusFilter}
                    onValueChange={(val) => {
                      setStatusFilter(val);
                      applyFilters(searchQuery, genderFilter, periodFilter, val);
                    }}
                  >
                    <SelectTrigger className="mt-1 h-9 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:border-transparent transition-all">
                      <SelectValue placeholder="All Accounts" />
                    </SelectTrigger>
                    <SelectContent className="bg-white z-50">
                      <SelectItem value="all">All Accounts</SelectItem>
                      <SelectItem value="active">Active Only</SelectItem>
                      <SelectItem value="suspended">Suspended Only</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="pt-2 flex justify-end gap-2 border-t">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      handleResetFilters();
                      setFilterOpen(false);
                    }}
                  >
                    Clear
                  </Button>
                  <Button
                    size="sm"
                    className="bg-blue-600 hover:bg-blue-700 text-white"
                    onClick={() => setFilterOpen(false)}
                  >
                    Done
                  </Button>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </CardContent>
      </Card>

      {/* Customers List */}
      <Card className="border-0 shadow-md rounded-2xl">
        <CardHeader>
          <CardTitle>Customers List</CardTitle>
          <CardDescription>Complete list of registered customers</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {filteredUsers.length > 0 ? (
              paginatedUsers.map((user) => (
                <div
                  key={user.id}
                  className="flex flex-col gap-4 p-4 border border-gray-200 rounded-lg hover:shadow-md transition-shadow sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-4 flex-1 min-w-0">
                    <div
                      className={`w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-sm uppercase ${getAvatarColor(
                        user.id
                      )}`}
                    >
                      {getInitials(user.fullName)}
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-gray-900">{user.fullName}</h4>
                      <div className="flex flex-col gap-1 text-sm text-gray-600 mt-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                        <span className="flex items-center gap-1">
                          <Mail className="w-4 h-4" /> {user.email}
                        </span>
                        {isValidMobileNumber(user.mobileNumber) ? (
                          <span className="flex items-center gap-1">
                            <Phone className="w-4 h-4" /> +{getNumericCountryCode(user.countryCode)}{" "}
                            {user.mobileNumber}
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-gray-400">
                            <Phone className="w-4 h-4" />
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-sm text-gray-600">
                      Joined: {format(new Date(user.signupDate), "dd/MM/yyyy")}
                    </p>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="mt-2"
                      aria-label="View customer"
                      onClick={() => {
                        setSelectedUser(user);
                        setIsModalOpen(true);
                      }}
                    >
                      <Eye className="w-4 h-4 text-gray-600" />
                    </Button>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-12">
                <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500 font-medium">No customers found</p>
                <p className="text-xs text-gray-400 mt-1">
                  {activeFiltersCount > 0
                    ? "No customers match your current filters"
                    : "Customer accounts will appear here"}
                </p>
                {activeFiltersCount > 0 && (
                  <Button
                    variant="link"
                    size="sm"
                    className="mt-2 text-blue-600"
                    onClick={handleResetFilters}
                  >
                    Reset all filters
                  </Button>
                )}
              </div>
            )}
          </div>
          {filteredUsers.length > 0 && (
            <div className="mt-4 pt-4 border-t border-gray-200 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between min-h-[52px]">
              <p className="text-sm text-gray-600">
                Showing {startIndex + 1}–{Math.min(startIndex + ITEMS_PER_PAGE, filteredUsers.length)} of {filteredUsers.length} customers
              </p>
              <div className="flex items-center gap-5 text-sm font-medium">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage === 1}
                  className="inline-flex items-center gap-1 text-gray-500 hover:text-gray-900 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Previous</span>
                </button>
                <span className="text-sm font-medium text-gray-600">
                  Page {safePage} of {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage === totalPages}
                  className="inline-flex items-center gap-1 text-gray-700 hover:text-gray-950 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* User Details Modal */}
      {selectedUser && (
        <UserDetailsModal
          user={selectedUser}
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedUser(null);
          }}
          onDataChange={onDataChange}
          showActions={false}
        />
      )}
    </div>
  );
}
