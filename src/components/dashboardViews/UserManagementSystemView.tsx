//user management


import { useState, useEffect, type MutableRefObject } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserDetailsModal } from "@/components/UserDetailsModal";
import { DocumentDetailsModal } from "@/components/DocumentDetailsModal";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { AdminResetPasswordModal } from "@/components/AdminResetPasswordModal";
import { getNumericCountryCode } from "@/lib/countryCodes";
import {
  Search,
  MoreVertical,
  Lock,
  Power,
  PowerOff,
  Trash2,
  RefreshCw,
  Eye,
  Filter,
  Mail,
  Phone,
  Users,
  UserCheck,
  ShieldAlert,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { format } from "date-fns";
import { suspendUser, unsuspendUser, deleteUser, resetUserPassword } from "@/lib/api";

interface User {
  id: number;
  fullName: string;
  email: string;
  mobileNumber: string;
  countryCode: string;
  role: string;
  signupDate: string;
  isSuspended: boolean;
  gender?: string;
  dateOfBirth?: string;
  nationality?: string;
  maritalStatus?: string;
  anniversary?: string;
  state?: string;
  district?: string;
  passportNumber?: string;
  passportExpiryDate?: string;
  passportIssuingCountry?: string;
  panCardNumber?: string;
  aadhaarCardNo?: string;
  documents?: string | null;
}

interface UserManagementSystemViewProps {
  users: User[];
  onDataChange: () => void;
  exportRef?: MutableRefObject<(() => void) | null>;
}

export function UserManagementSystemView({ users, onDataChange, exportRef }: UserManagementSystemViewProps) {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [filteredUsers, setFilteredUsers] = useState(users.filter(u => u.role !== "admin"));
  const [loading, setLoading] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [suspendConfirmId, setSuspendConfirmId] = useState<number | null>(null);
  const [resetPasswordUser, setResetPasswordUser] = useState<User | null>(null);
  const [refreshLoading, setRefreshLoading] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [selectedUserForDocuments, setSelectedUserForDocuments] = useState<User | null>(null);
  const [isDocumentModalOpen, setIsDocumentModalOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    const filtered = users
      .filter(u => u.role !== "admin") // Exclude admins
      .filter(
        (user) =>
          user.fullName.toLowerCase().includes(query.toLowerCase()) ||
          user.email.toLowerCase().includes(query.toLowerCase()) ||
          user.mobileNumber.includes(query)
      );
    setFilteredUsers(filtered);
    setCurrentPage(1);
  };

  const handleViewDetails = (user: User) => {
    setSelectedUser(user);
    setIsDetailsModalOpen(true);
  };

  const handleViewDocuments = (user: User) => {
    setSelectedUserForDocuments(user);
    setIsDocumentModalOpen(true);
  };

  // Update filteredUsers when users list changes
  useEffect(() => {
    if (searchQuery) {
      handleSearch(searchQuery);
    } else {
      setFilteredUsers(users.filter(u => u.role !== "admin"));
    }
  }, [users]);

  const handleRefresh = async () => {
    setRefreshLoading(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 500));
      onDataChange();
      toast({ title: "Success", description: "Data refreshed successfully" });
    } finally {
      setRefreshLoading(false);
    }
  };

  const handleDeleteUser = async (userId: number) => {
    setLoading(true);
    try {
      await deleteUser(userId);
      toast({ title: "Success", description: "User deleted successfully" });
      onDataChange();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete user",
      });
    } finally {
      setLoading(false);
      setDeleteConfirmId(null);
    }
  };

  const handleToggleSuspend = async (userId: number, isSuspended: boolean) => {
    setLoading(true);
    try {
      if (isSuspended) {
        await unsuspendUser(userId);
        toast({ title: "Success", description: "User unsuspended" });
      } else {
        await suspendUser(userId);
        toast({ title: "Success", description: "User suspended" });
      }
      onDataChange();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update user",
      });
    } finally {
      setLoading(false);
      setSuspendConfirmId(null);
    }
  };

  const handleResetPassword = async (newPassword: string, confirmPassword: string) => {
    if (!resetPasswordUser) return;
    try {
      await resetUserPassword(resetPasswordUser.id, newPassword);
      toast({ title: "Success", description: "Password reset successfully" });
      setResetPasswordUser(null);
    } catch (error) {
      throw error;
    }
  };

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
  const paginatedUsers = filteredUsers.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const getInitials = (name: string) => {
    const parts = name.split(" ");
    if (parts.length === 1) {
      // Single name: take first 2 letters
      return name.substring(0, 2).toUpperCase();
    }
    // Multiple names: take first letter of each
    return parts
      .map((n) => n[0])
      .join("")
      .toUpperCase();
  };

  const getAvatarColor = (id: number) => {
    const colors = [
      "bg-blue-500",
      "bg-green-500",
      "bg-purple-500",
      "bg-pink-500",
      "bg-yellow-500",
      "bg-red-500",
      "bg-indigo-500",
      "bg-cyan-500",
    ];
    return colors[id % colors.length];
  };

  const isValidMobileNumber = (number: string) => {
    // Check if mobileNumber exists and doesn't start with GOOGLE_
    return number && !number.startsWith("GOOGLE_");
  };

  const calculateAge = (dateOfBirth?: string) => {
    if (!dateOfBirth) return null;
    const today = new Date();
    const birthDate = new Date(dateOfBirth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();

    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }

    return age > 0 ? age : null;
  };

  const handleExportList = () => {
    const csvContent = [
      ["Name", "Email", "Phone", "Role", "Status", "Joined Date"],
      ...filteredUsers.map((user) => {
        const date = new Date(user.signupDate);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const formattedDate = `${day}/${month}/${year}`; // DD/MM/YYYY format: 09/02/2026

        return [
          user.fullName,
          user.email,
          isValidMobileNumber(user.mobileNumber) ? `+${getNumericCountryCode(user.countryCode)} ${user.mobileNumber}` : "",
          user.role === "admin" ? "Admin" : "Customer",
          user.isSuspended ? "Suspended" : "Active",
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
    a.download = `users_${format(new Date(), "yyyy-MM-dd")}.csv`;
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
                <div className="text-2xl font-bold text-gray-900">{users.filter(u => u.role !== "admin").length}</div>
                <div className="text-sm text-gray-600">Total Users</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-md border-0 bg-white">
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-green-500 rounded-lg flex items-center justify-center text-white shrink-0">
                <UserCheck className="w-6 h-6" />
              </div>
              <div>
                <div className="text-2xl font-bold text-gray-900">{users.filter(u => u.role !== "admin" && !u.isSuspended).length}</div>
                <div className="text-sm text-gray-600">Active Users</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-md border-0 bg-white">
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-orange-500 rounded-lg flex items-center justify-center text-white shrink-0">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <div className="text-2xl font-bold text-gray-900">{users.filter(u => u.role !== "admin" && u.isSuspended).length}</div>
                <div className="text-sm text-gray-600">Suspended</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search and Filter */}
      <Card className="border border-gray-200 shadow-lg rounded-2xl bg-white">
        <CardContent className="p-6">
          <div className="flex items-center gap-3">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search by name, email, phone..."
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                className="pl-10 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:border-transparent transition-all"
              />
            </div>
            <Button variant="outline" className="flex items-center gap-2">
              <Filter className="w-4 h-4" />
              Filter
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Users List - Table Format */}
      <Card className="border-0 shadow-md rounded-2xl overflow-hidden">
        <CardHeader>
          <CardTitle>Users List</CardTitle>
          <CardDescription>Complete list of registered users</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {filteredUsers.length > 0 ? (
            <>
            <div className="overflow-x-auto scrollbar-hide">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50">
                    <th className="px-6 py-4 text-left font-semibold text-gray-900">User</th>
                    <th className="px-6 py-4 text-left font-semibold text-gray-900">Role</th>
                    <th className="px-6 py-4 text-left font-semibold text-gray-900">Status</th>
                    <th className="px-6 py-4 text-left font-semibold text-gray-900">Gender</th>
                    <th className="px-6 py-4 text-left font-semibold text-gray-900">Date of Birth</th>
                    <th className="px-6 py-4 text-left font-semibold text-gray-900">Age</th>
                    <th className="px-6 py-4 text-left font-semibold text-gray-900">Nationality</th>
                    <th className="px-6 py-4 text-left font-semibold text-gray-900">Marital Status</th>
                    <th className="px-6 py-4 text-left font-semibold text-gray-900">Anniversary</th>
                    <th className="px-6 py-4 text-left font-semibold text-gray-900">State</th>
                    <th className="px-6 py-4 text-left font-semibold text-gray-900">District</th>
                    <th className="px-6 py-4 text-left font-semibold text-gray-900">Document</th>
                    <th className="px-6 py-4 text-left font-semibold text-gray-900">Joined</th>
                    <th className="sticky right-0 z-10 bg-gray-50 px-6 py-4 text-right font-semibold text-gray-900 shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.08)]">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedUsers.map((user) => (
                    <tr
                      key={user.id}
                      className="group border-b border-gray-200 hover:bg-gray-50 transition-colors"
                    >
                      {/* User Column */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm uppercase ${getAvatarColor(user.id)}`}
                          >
                            {getInitials(user.fullName)}
                          </div>
                          <div>
                            <p className="font-medium text-gray-900">{user.fullName}</p>
                            <p className="text-xs text-gray-600">{user.email}</p>
                            {isValidMobileNumber(user.mobileNumber) ? (
                              <p className="text-xs text-gray-600">+{getNumericCountryCode(user.countryCode)} {user.mobileNumber}</p>
                            ) : (
                              <p className="text-xs text-gray-400">—</p>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Role Column */}
                      <td className="px-6 py-4">
                        <span className="text-sm font-medium text-gray-700">
                          {user.role === "admin" ? "Admin" : "Customer"}
                        </span>
                      </td>

                      {/* Status Column */}
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${
                            user.isSuspended
                              ? "bg-red-100 text-red-800"
                              : "bg-green-100 text-green-800"
                          }`}
                        >
                          {user.isSuspended ? "Suspended" : "Active"}
                        </span>
                      </td>

                      {/* Gender Column */}
                      <td className="px-6 py-4">
                        <span className="text-sm text-gray-700">
                          {user.gender || "-"}
                        </span>
                      </td>

                      {/* Date of Birth Column */}
                      <td className="px-6 py-4">
                        <span className="text-sm text-gray-700">
                          {user.dateOfBirth ? format(new Date(user.dateOfBirth), "dd/MM/yyyy") : "-"}
                        </span>
                      </td>

                      {/* Age Column */}
                      <td className="px-6 py-4">
                        <span className="text-sm text-gray-700">
                          {calculateAge(user.dateOfBirth) || "-"}
                        </span>
                      </td>

                      {/* Nationality Column */}
                      <td className="px-6 py-4">
                        <span className="text-sm text-gray-700">
                          {user.nationality || "-"}
                        </span>
                      </td>

                      {/* Marital Status Column */}
                      <td className="px-6 py-4">
                        <span className="text-sm text-gray-700">
                          {user.maritalStatus || "-"}
                        </span>
                      </td>

                      {/* Anniversary Column */}
                      <td className="px-6 py-4">
                        <span className="text-sm text-gray-700">
                          {user.anniversary ? format(new Date(user.anniversary), "dd/MM/yyyy") : "-"}
                        </span>
                      </td>

                      {/* State Column */}
                      <td className="px-6 py-4">
                        <span className="text-sm text-gray-700">
                          {user.state || "-"}
                        </span>
                      </td>

                      {/* District Column */}
                      <td className="px-6 py-4">
                        <span className="text-sm text-gray-700">
                          {user.district || "-"}
                        </span>
                      </td>

                      {/* Document Column */}
                      <td className="px-6 py-4">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0"
                          onClick={() => handleViewDocuments(user)}
                        >
                          <Eye className="w-4 h-4 text-blue-600" />
                        </Button>
                      </td>

                      {/* Joined Column */}
                      <td className="px-6 py-4">
                        <div className="text-sm text-gray-700">
                          <p className="font-medium">{format(new Date(user.signupDate), "dd/MM/yyyy")}</p>
                          <p className="text-xs text-gray-600">{format(new Date(user.signupDate), "h:mm a")}</p>
                        </div>
                      </td>

                      {/* Actions Column */}
                      <td className="sticky right-0 z-10 bg-white group-hover:bg-gray-50 px-6 py-4 text-right transition-colors shadow-[-4px_0_8px_-4px_rgba(0,0,0,0.08)]">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                              <MoreVertical className="w-4 h-4 text-gray-600" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleViewDetails(user)}>
                              <Eye className="w-4 h-4 mr-2" />
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setResetPasswordUser(user)}>
                              <Lock className="w-4 h-4 mr-2" />
                              Reset Password
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setSuspendConfirmId(user.id)}>
                              {user.isSuspended ? (
                                <>
                                  <PowerOff className="w-4 h-4 mr-2" />
                                  Reactivate User
                                </>
                              ) : (
                                <>
                                  <Power className="w-4 h-4 mr-2" />
                                  Suspend User
                                </>
                              )}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => setDeleteConfirmId(user.id)}
                              className="text-red-600"
                            >
                              <Trash2 className="w-4 h-4 mr-2" />
                              Delete User
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-6 py-4 min-h-[68px] flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-gray-600">
                Showing {startIndex + 1}–{Math.min(startIndex + ITEMS_PER_PAGE, filteredUsers.length)} of {filteredUsers.length} users
              </p>
              <div className="flex items-center gap-5 text-sm font-medium">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage === 1}
                  className="inline-flex items-center gap-1 text-gray-700 hover:text-gray-950 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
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
          </>
          ) : (
            <div className="text-center py-12 text-gray-600">
              <p>No users found matching your search</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteConfirmId !== null} onOpenChange={() => setDeleteConfirmId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete User</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. The user account will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => deleteConfirmId && handleDeleteUser(deleteConfirmId)}
            className="bg-red-600 hover:bg-red-700"
            disabled={loading}
          >
            {loading ? "Deleting..." : "Delete"}
          </AlertDialogAction>
        </AlertDialogContent>
      </AlertDialog>

      {/* Suspend Confirmation */}
      <AlertDialog open={suspendConfirmId !== null} onOpenChange={() => setSuspendConfirmId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {users.find((u) => u.id === suspendConfirmId)?.isSuspended
                ? "Reactivate User"
                : "Suspend User"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {users.find((u) => u.id === suspendConfirmId)?.isSuspended
                ? "The user will be able to login again."
                : "The user will not be able to login. They will see: 'Your account has been suspended.'"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              const user = users.find((u) => u.id === suspendConfirmId);
              if (user && suspendConfirmId) {
                handleToggleSuspend(suspendConfirmId, user.isSuspended);
              }
            }}
            disabled={loading}
          >
            {loading ? "Updating..." : "Confirm"}
          </AlertDialogAction>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reset Password Modal */}
      {resetPasswordUser && (
        <AdminResetPasswordModal
          isOpen={!!resetPasswordUser}
          onClose={() => setResetPasswordUser(null)}
          userName={resetPasswordUser.fullName}
          onSubmit={handleResetPassword}
        />
      )}

      {/* User Details Modal */}
      <UserDetailsModal
        isOpen={isDetailsModalOpen}
        user={selectedUser}
        onClose={() => setIsDetailsModalOpen(false)}
        onDataChange={onDataChange}
      />

      {/* Document Details Modal */}
      <DocumentDetailsModal
        isOpen={isDocumentModalOpen}
        user={selectedUserForDocuments}
        onClose={() => setIsDocumentModalOpen(false)}
      />
    </div>
  );
}